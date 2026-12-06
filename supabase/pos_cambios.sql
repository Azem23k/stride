-- Stride · cancelaciones por vendedor, cambios y solicitudes especiales (devoluciones con aprobación).
-- Se corre en Supabase → SQL Editor después de pos.sql y pos_carrito.sql. Se puede volver a correr.
--
--  · Un vendedor puede cancelar SUS ventas del mismo día (no pasó la tarjeta, no llegó la transferencia…).
--    El administrador puede cancelar cualquiera. Los pares regresan al inventario.
--  · Cambio: el par devuelto regresa al inventario y el nuevo se descuenta. Se registra como una venta "cambio"
--    con el precio del par nuevo y el crédito del par devuelto; en el corte cuenta solo la diferencia.
--  · Solicitud especial (artículo fuera de inventario, reembolso por daño, otro): queda pendiente hasta que el
--    administrador la apruebe; al aprobarla el par regresa al inventario y el reembolso se resta del corte de ese día.

-- ---------- columnas nuevas en ventas ----------
alter table public.sales add column if not exists kind text not null default 'venta';      -- 'venta' | 'cambio'
alter table public.sales add column if not exists credit integer not null default 0;       -- crédito del par devuelto (cambios)
alter table public.sales add column if not exists exchange_of bigint references public.sales(id);
alter table public.sales add column if not exists cancel_reason text;
alter table public.sales add column if not exists canceled_by_name text;
alter table public.sales add column if not exists returned_at timestamptz;                -- el par regresó (cambio o devolución aprobada)
alter table public.sales add column if not exists return_kind text;                       -- 'cambio' | 'articulo' | 'reembolso' | 'otro'

-- ---------- solicitudes especiales ----------
create table if not exists public.return_requests (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  seller_id   uuid references auth.users(id) on delete set null,
  seller_name text,
  sale_id     bigint not null references public.sales(id),
  kind        text not null check (kind in ('articulo', 'reembolso', 'otro')),
  reason      text not null,
  amount      integer not null default 0 check (amount >= 0),   -- dinero que se le devuelve al cliente
  status      text not null default 'pendiente' check (status in ('pendiente', 'aprobada', 'rechazada')),
  resolved_at timestamptz,
  resolved_by uuid,
  admin_note  text
);
create index if not exists return_requests_status_idx on public.return_requests(status, created_at desc);
alter table public.return_requests enable row level security;
drop policy if exists "ver solicitudes" on public.return_requests;
create policy "ver solicitudes" on public.return_requests for select using (public.is_admin() or seller_id = auth.uid());
grant select on public.return_requests to authenticated;
revoke insert, update, delete on public.return_requests from anon, authenticated;

-- ---------- helpers ----------
create or replace function public.my_seller_name() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select name from public.sellers where user_id = auth.uid()), 'Administrador');
$$;

-- devuelve 1 par al inventario (si el producto aún existe)
create or replace function public.restock(p_product uuid, p_size text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_product is not null and exists (select 1 from public.products where id = p_product) then
    insert into public.product_sizes (product_id, size, qty) values (p_product, p_size, 1)
    on conflict (product_id, size) do update set qty = public.product_sizes.qty + 1;
  end if;
end $$;
revoke execute on function public.restock(uuid, text) from public, anon, authenticated;

-- ---------- cancelar (vendedor: sus ventas de hoy; admin: cualquiera) ----------
create or replace function public.cancel_sale_line(p_id bigint, p_reason text)
returns public.sales
language plpgsql security definer set search_path = public as $$
declare v public.sales;
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso.'; end if;
  select * into v from public.sales where id = p_id for update;
  if not found then raise exception 'No encontré esa venta.'; end if;
  if v.canceled_at is not null then raise exception 'Esa venta ya estaba cancelada.'; end if;
  if v.returned_at is not null then raise exception 'Ese par ya se devolvió o cambió; no se puede cancelar.'; end if;
  if not public.is_admin() then
    if v.seller_id is distinct from auth.uid() then raise exception 'Solo puedes cancelar tus propias ventas.'; end if;
    if (v.created_at at time zone 'America/Matamoros')::date <> (now() at time zone 'America/Matamoros')::date then
      raise exception 'Solo puedes cancelar ventas de hoy. Para una venta anterior usa Cambios o pídeselo a Stride.'; end if;
  end if;
  update public.sales set canceled_at = now(), canceled_by = auth.uid(), canceled_by_name = public.my_seller_name(),
         cancel_reason = nullif(trim(coalesce(p_reason, '')), '') where id = p_id returning * into v;
  perform public.restock(v.product_id, v.size);
  if v.kind = 'cambio' and v.exchange_of is not null then        -- cancelar un cambio deja la venta original como estaba
    update public.sales set returned_at = null, return_kind = null where id = v.exchange_of;
    update public.product_sizes ps set qty = ps.qty - 1 from public.sales o
     where o.id = v.exchange_of and ps.product_id = o.product_id and ps.size = o.size and ps.qty > 0;
  end if;
  return v;
end $$;

-- cancela todos los pares de una venta (ticket); para ventas viejas sin ticket se usa el id
create or replace function public.cancel_ticket(p_ticket uuid, p_reason text)
returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.sales where ticket = p_ticket and canceled_at is null and returned_at is null order by id loop
    perform public.cancel_sale_line(r.id, p_reason); n := n + 1;
  end loop;
  if n = 0 then raise exception 'No hay pares por cancelar en esa venta.'; end if;
  return n;
end $$;

-- la cancelación vieja (solo admin) ahora usa la misma lógica
create or replace function public.cancel_sale(p_id bigint)
returns public.sales
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede cancelar ventas.'; end if;
  return public.cancel_sale_line(p_id, null);
end $$;

-- ---------- buscar una venta para cambio/devolución (cualquier vendedor, últimos 60 días) ----------
create or replace function public.find_sales(p_q text)
returns table (id bigint, created_at timestamptz, seller_name text, product_id uuid, product_name text, brand text, size text,
               price integer, credit integer, kind text, payment text, ticket uuid, canceled_at timestamptz, returned_at timestamptz,
               return_kind text, pending_request boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso.'; end if;
  return query
    select s.id, s.created_at, s.seller_name, s.product_id, s.product_name, s.brand, s.size, s.price, s.credit, s.kind, s.payment,
           s.ticket, s.canceled_at, s.returned_at, s.return_kind,
           exists (select 1 from public.return_requests q where q.sale_id = s.id and q.status = 'pendiente')
      from public.sales s
     where s.created_at > now() - interval '60 days'
       and (coalesce(trim(p_q), '') = '' or s.product_name ilike '%' || trim(p_q) || '%' or s.brand ilike '%' || trim(p_q) || '%'
            or s.size = trim(p_q) or s.seller_name ilike '%' || trim(p_q) || '%')
     order by s.created_at desc
     limit 60;
end $$;

-- ---------- cambio por otro par del inventario (vendedor, inmediato) ----------
create or replace function public.exchange_sale(p_sale bigint, p_product uuid, p_size text, p_payment text)
returns public.sales
language plpgsql security definer set search_path = public as $$
declare o public.sales; v_qty int; v_price int; v_name text; v_brand text; v public.sales;
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso.'; end if;
  if p_payment not in ('efectivo', 'tarjeta', 'transferencia') then raise exception 'Forma de pago no válida.'; end if;
  select * into o from public.sales where id = p_sale for update;
  if not found then raise exception 'No encontré la venta original.'; end if;
  if o.canceled_at is not null then raise exception 'Esa venta está cancelada.'; end if;
  if o.returned_at is not null then raise exception 'Ese par ya se devolvió o cambió antes.'; end if;
  if exists (select 1 from public.return_requests where sale_id = p_sale and status = 'pendiente') then
    raise exception 'Esa venta tiene una solicitud pendiente de aprobación.'; end if;

  select ps.qty, coalesce(ps.price, p.price, 0), p.name, p.brand into v_qty, v_price, v_name, v_brand
    from public.product_sizes ps join public.products p on p.id = ps.product_id
   where ps.product_id = p_product and ps.size = p_size for update of ps;
  if not found then raise exception 'El par nuevo ya no existe en el catálogo.'; end if;
  if v_qty < 1 then raise exception 'Ya no quedan pares de % talla %.', v_name, p_size; end if;

  update public.product_sizes set qty = qty - 1 where product_id = p_product and size = p_size;   -- sale el par nuevo
  perform public.restock(o.product_id, o.size);                                                   -- regresa el par devuelto
  update public.sales set returned_at = now(), return_kind = 'cambio' where id = o.id;
  insert into public.sales (seller_id, seller_name, product_id, product_name, brand, size, price, payment, ticket, kind, credit, exchange_of)
  values (auth.uid(), public.my_seller_name(), p_product, v_name, v_brand, p_size, v_price, p_payment, gen_random_uuid(),
          'cambio', o.price, o.id)
  returning * into v;
  return v;
end $$;

-- ---------- solicitud especial (vendedor) ----------
create or replace function public.request_return(p_sale bigint, p_kind text, p_reason text, p_amount integer)
returns public.return_requests
language plpgsql security definer set search_path = public as $$
declare o public.sales; r public.return_requests;
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso.'; end if;
  if p_kind not in ('articulo', 'reembolso', 'otro') then raise exception 'Tipo de solicitud no válido.'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Escribe el motivo.'; end if;
  select * into o from public.sales where id = p_sale;
  if not found then raise exception 'No encontré la venta.'; end if;
  if o.canceled_at is not null then raise exception 'Esa venta está cancelada.'; end if;
  if o.returned_at is not null then raise exception 'Ese par ya se devolvió o cambió antes.'; end if;
  if exists (select 1 from public.return_requests where sale_id = p_sale and status = 'pendiente') then
    raise exception 'Ya hay una solicitud pendiente para esa venta.'; end if;
  if coalesce(p_amount, 0) < 0 or coalesce(p_amount, 0) > o.price then raise exception 'El monto no puede ser mayor a lo que pagó ($%).', o.price; end if;
  insert into public.return_requests (seller_id, seller_name, sale_id, kind, reason, amount)
  values (auth.uid(), public.my_seller_name(), p_sale, p_kind, trim(p_reason), coalesce(p_amount, 0))
  returning * into r;
  return r;
end $$;

-- ---------- aprobar / rechazar (solo administrador) ----------
create or replace function public.resolve_return(p_id bigint, p_approve boolean, p_note text)
returns public.return_requests
language plpgsql security definer set search_path = public as $$
declare r public.return_requests; o public.sales;
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede aprobar solicitudes.'; end if;
  select * into r from public.return_requests where id = p_id for update;
  if not found then raise exception 'No encontré la solicitud.'; end if;
  if r.status <> 'pendiente' then raise exception 'Esa solicitud ya se resolvió.'; end if;
  if p_approve then
    select * into o from public.sales where id = r.sale_id for update;
    if o.canceled_at is not null or o.returned_at is not null then raise exception 'Esa venta ya fue cancelada o devuelta.'; end if;
    update public.sales set returned_at = now(), return_kind = r.kind where id = o.id;
    perform public.restock(o.product_id, o.size);
  end if;
  update public.return_requests set status = case when p_approve then 'aprobada' else 'rechazada' end,
         resolved_at = now(), resolved_by = auth.uid(), admin_note = nullif(trim(coalesce(p_note, '')), '')
   where id = p_id returning * into r;
  return r;
end $$;

-- ---------- permisos ----------
revoke execute on function public.cancel_sale_line(bigint, text) from public, anon;
revoke execute on function public.cancel_ticket(uuid, text) from public, anon;
revoke execute on function public.find_sales(text) from public, anon;
revoke execute on function public.exchange_sale(bigint, uuid, text, text) from public, anon;
revoke execute on function public.request_return(bigint, text, text, integer) from public, anon;
revoke execute on function public.resolve_return(bigint, boolean, text) from public, anon;
revoke execute on function public.my_seller_name() from public, anon;
grant execute on function public.cancel_sale_line(bigint, text) to authenticated;
grant execute on function public.cancel_ticket(uuid, text) to authenticated;
grant execute on function public.find_sales(text) to authenticated;
grant execute on function public.exchange_sale(bigint, uuid, text, text) to authenticated;
grant execute on function public.request_return(bigint, text, text, integer) to authenticated;
grant execute on function public.resolve_return(bigint, boolean, text) to authenticated;
grant execute on function public.my_seller_name() to authenticated;
