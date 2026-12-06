-- Stride · punto de venta (vendedores y ventas)
-- Se corre una vez en Supabase → SQL Editor, después de schema.sql. Se puede volver a correr sin problema.
--
-- Cómo funciona:
--  · Un trabajador crea su cuenta en /venta/ y queda como vendedor "pendiente".
--  · El administrador lo aprueba desde el panel (Ventas → Vendedores).
--  · Un vendedor aprobado solo puede REGISTRAR ventas con record_sale(): la venta baja 1 par de esa talla
--    y guarda el precio del catálogo. No puede editar productos, precios ni existencias.
--  · Solo el administrador ve todas las ventas y puede cancelar una (cancel_sale devuelve el par).

-- ---------- tablas ----------
create table if not exists public.sellers (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null,
  email      text,
  active     boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.sales (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  seller_id    uuid references auth.users(id) on delete set null,
  seller_name  text,
  product_id   uuid references public.products(id) on delete set null,
  product_name text not null,
  brand        text,
  size         text not null,
  price        integer not null default 0,
  payment      text not null check (payment in ('efectivo', 'tarjeta', 'transferencia')),
  canceled_at  timestamptz,
  canceled_by  uuid
);
create index if not exists sales_created_idx on public.sales(created_at desc);
create index if not exists sales_seller_idx on public.sales(seller_id, created_at desc);

-- ---------- helpers ----------
create or replace function public.is_seller() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.sellers where user_id = auth.uid() and active);
$$;

-- Registra una venta y baja 1 par. El precio sale del catálogo (precio de la talla, o el del producto).
create or replace function public.record_sale(p_product uuid, p_size text, p_payment text)
returns public.sales
language plpgsql security definer set search_path = public as $$
declare
  v_qty int; v_price int; v_name text; v_brand text; v_seller text; v_row public.sales;
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso para vender.'; end if;
  if p_payment not in ('efectivo', 'tarjeta', 'transferencia') then raise exception 'Forma de pago no válida.'; end if;

  select ps.qty, coalesce(ps.price, p.price, 0), p.name, p.brand
    into v_qty, v_price, v_name, v_brand
    from public.product_sizes ps join public.products p on p.id = ps.product_id
   where ps.product_id = p_product and ps.size = p_size
   for update of ps;
  if not found then raise exception 'Ese par ya no existe en el catálogo.'; end if;
  if v_qty < 1 then raise exception 'Ya no quedan pares de esa talla.'; end if;

  update public.product_sizes set qty = qty - 1 where product_id = p_product and size = p_size;

  select coalesce((select name from public.sellers where user_id = auth.uid()), 'Administrador') into v_seller;
  insert into public.sales (seller_id, seller_name, product_id, product_name, brand, size, price, payment)
  values (auth.uid(), v_seller, p_product, v_name, v_brand, p_size, v_price, p_payment)
  returning * into v_row;
  return v_row;
end $$;

-- Cancela una venta (solo administrador) y regresa el par al inventario.
create or replace function public.cancel_sale(p_id bigint)
returns public.sales
language plpgsql security definer set search_path = public as $$
declare v_row public.sales;
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede cancelar ventas.'; end if;
  select * into v_row from public.sales where id = p_id for update;
  if not found then raise exception 'No encontré esa venta.'; end if;
  if v_row.canceled_at is not null then raise exception 'Esa venta ya estaba cancelada.'; end if;

  update public.sales set canceled_at = now(), canceled_by = auth.uid() where id = p_id returning * into v_row;
  if v_row.product_id is not null and exists (select 1 from public.products where id = v_row.product_id) then
    insert into public.product_sizes (product_id, size, qty) values (v_row.product_id, v_row.size, 1)
    on conflict (product_id, size) do update set qty = public.product_sizes.qty + 1;
  end if;
  return v_row;
end $$;

-- ---------- seguridad (RLS) ----------
alter table public.sellers enable row level security;
alter table public.sales   enable row level security;

drop policy if exists "ver vendedores" on public.sellers;
create policy "ver vendedores" on public.sellers for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "pedir ser vendedor" on public.sellers;
create policy "pedir ser vendedor" on public.sellers for insert to authenticated
  with check (user_id = auth.uid() and active = false);
drop policy if exists "admin vendedores" on public.sellers;
create policy "admin vendedores" on public.sellers for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin borra vendedores" on public.sellers;
create policy "admin borra vendedores" on public.sellers for delete using (public.is_admin());

-- Ventas: el admin ve todas; cada vendedor solo las suyas. Nadie las escribe directo (solo con las funciones).
drop policy if exists "ver ventas" on public.sales;
create policy "ver ventas" on public.sales for select using (public.is_admin() or seller_id = auth.uid());

grant select, insert, update, delete on public.sellers to authenticated;
grant select on public.sales to authenticated;
revoke insert, update, delete on public.sales from anon, authenticated;
-- las funciones nacen ejecutables por todos (public): solo usuarios con sesión
revoke execute on function public.record_sale(uuid, text, text) from public, anon;
revoke execute on function public.cancel_sale(bigint) from public, anon;
grant execute on function public.is_seller() to authenticated;
grant execute on function public.record_sale(uuid, text, text) to authenticated;
grant execute on function public.cancel_sale(bigint) to authenticated;
