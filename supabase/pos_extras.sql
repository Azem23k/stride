-- Stride · artículos que no están en el inventario dentro de una venta (se escriben a mano: nombre y precio).
-- Se corre en Supabase → SQL Editor después de pos_carrito.sql. Reemplaza record_cart; se puede volver a correr.
--
-- p_items acepta dos tipos de renglón:
--   {"product":"<uuid>","size":"7"}            → par/gorra del inventario (precio del catálogo, baja 1 de existencia)
--   {"name":"Calcetas","price":150}            → artículo fuera del inventario (precio que escribe el vendedor, no toca existencias)
-- Los artículos extra se guardan con kind = 'extra', sin producto y con talla '—'.

create or replace function public.record_cart(p_items jsonb, p_payment text)
returns setof public.sales
language plpgsql security definer set search_path = public as $$
declare
  v_ticket uuid := gen_random_uuid(); it jsonb; v_qty int; v_price int; v_name text; v_brand text; v_seller text; v_row public.sales;
begin
  if not public.is_seller() then raise exception 'Tu cuenta no tiene permiso para vender.'; end if;
  if p_payment not in ('efectivo', 'tarjeta', 'transferencia') then raise exception 'Forma de pago no válida.'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'La venta no tiene artículos.'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Demasiados artículos en una sola venta.'; end if;
  select coalesce((select name from public.sellers where user_id = auth.uid()), 'Administrador') into v_seller;

  for it in select * from jsonb_array_elements(p_items) loop
    if it ? 'product' then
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
    else
      v_name := left(trim(coalesce(it->>'name', '')), 80);
      if v_name = '' then raise exception 'Escribe qué artículo es.'; end if;
      begin v_price := (it->>'price')::int; exception when others then v_price := null; end;
      if v_price is null or v_price < 1 or v_price > 100000 then raise exception 'Precio no válido para "%".', v_name; end if;
      insert into public.sales (seller_id, seller_name, product_id, product_name, brand, size, price, payment, ticket, kind)
      values (auth.uid(), v_seller, null, v_name, 'Artículo extra', '—', v_price, p_payment, v_ticket, 'extra')
      returning * into v_row;
    end if;
    return next v_row;
  end loop;
end $$;

revoke execute on function public.record_cart(jsonb, text) from public, anon;
grant execute on function public.record_cart(jsonb, text) to authenticated;
