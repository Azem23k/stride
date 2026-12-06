-- Stride · ventas con varios pares (ticket) y reconocimiento por foto.
-- Se corre en Supabase → SQL Editor después de pos.sql. Se puede volver a correr.

-- ---------- ticket: los pares de una misma venta comparten el mismo ticket ----------
alter table public.sales add column if not exists ticket uuid;
create index if not exists sales_ticket_idx on public.sales(ticket);

-- Registra todos los pares de una venta juntos (todo o nada) con una sola forma de pago.
-- p_items: [{"product":"<uuid>","size":"7"}, ...]
create or replace function public.record_cart(p_items jsonb, p_payment text)
returns setof public.sales
language plpgsql security definer set search_path = public as $$
declare
  v_ticket uuid := gen_random_uuid(); it jsonb; v_qty int; v_price int; v_name text; v_brand text; v_seller text; v_row public.sales;
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso para vender.'; end if;
  if p_payment not in ('efectivo', 'tarjeta', 'transferencia') then raise exception 'Forma de pago no válida.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'La venta no tiene pares.'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Demasiados pares en una sola venta.'; end if;
  select coalesce((select name from public.sellers where user_id = auth.uid()), 'Administrador') into v_seller;

  for it in select * from jsonb_array_elements(p_items) loop
    select ps.qty, coalesce(ps.price, p.price, 0), p.name, p.brand
      into v_qty, v_price, v_name, v_brand
      from public.product_sizes ps join public.products p on p.id = ps.product_id
     where ps.product_id = (it->>'product')::uuid and ps.size = it->>'size'
     for update of ps;
    if not found then raise exception 'Un par de la venta ya no existe en el catálogo.'; end if;
    if v_qty < 1 then raise exception 'Ya no quedan pares de % talla %.', v_name, it->>'size'; end if;
    update public.product_sizes set qty = qty - 1 where product_id = (it->>'product')::uuid and size = it->>'size';
    insert into public.sales (seller_id, seller_name, product_id, product_name, brand, size, price, payment, ticket)
    values (auth.uid(), v_seller, (it->>'product')::uuid, v_name, v_brand, it->>'size', v_price, p_payment, v_ticket)
    returning * into v_row;
    return next v_row;
  end loop;
end $$;

revoke execute on function public.record_cart(jsonb, text) from public, anon;
grant execute on function public.record_cart(jsonb, text) to authenticated;

-- ---------- huella de la foto de cada producto (para reconocer por cámara) ----------
-- vec: 512 números que describen la foto de portada (modelo CLIP, calculado en el navegador).
create table if not exists public.product_vectors (
  product_id uuid primary key references public.products(id) on delete cascade,
  photo      text not null,
  vec        real[] not null,
  updated_at timestamptz not null default now()
);
alter table public.product_vectors enable row level security;
drop policy if exists "ver huellas" on public.product_vectors;
create policy "ver huellas" on public.product_vectors for select using (public.is_seller());
drop policy if exists "admin huellas" on public.product_vectors;
create policy "admin huellas" on public.product_vectors for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.product_vectors to authenticated;
