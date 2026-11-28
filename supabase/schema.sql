-- Stride · base de datos del catálogo (Supabase / Postgres)
-- Cualquiera puede LEER el catálogo publicado; solo los administradores pueden EDITAR.

-- ---------- tablas ----------
create table if not exists public.size_chart (
  key   text primary key,          -- '2', '2.5', … '9.5', 'Kids', 'Unitalla'
  us    text,                      -- equivalencia US (o medida para Kids)
  sort  numeric not null default 0
);

create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  brand         text not null default 'Otros',
  category      text not null default 'sneaker' check (category in ('sneaker', 'gorra', 'otro')),
  price         integer check (price is null or price >= 0),          -- precio de venta MXN
  compare_price integer check (compare_price is null or compare_price >= 0), -- precio anterior (tachado)
  photos        text[] not null default '{}',   -- rutas en el bucket "fotos" (sin extensión) o URLs
  published     boolean not null default true,
  sort          integer not null default 0,
  source_ref    text,                           -- referencia de QuickSell (importación)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.product_sizes (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  size          text not null references public.size_chart(key) on update cascade,
  qty           integer not null default 1 check (qty >= 0),
  price         integer check (price is null or price >= 0),          -- opcional: precio distinto en esta talla
  compare_price integer check (compare_price is null or compare_price >= 0),
  photo         text,                                                  -- opcional: foto propia de esta talla
  unique (product_id, size)
);
create index if not exists product_sizes_product_idx on public.product_sizes(product_id);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- ---------- seguridad (RLS) ----------
alter table public.size_chart    enable row level security;
alter table public.products      enable row level security;
alter table public.product_sizes enable row level security;
alter table public.admins        enable row level security;

drop policy if exists "leer tallas" on public.size_chart;
create policy "leer tallas" on public.size_chart for select using (true);
drop policy if exists "admin tallas" on public.size_chart;
create policy "admin tallas" on public.size_chart for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "leer publicados" on public.products;
create policy "leer publicados" on public.products for select using (published or public.is_admin());
drop policy if exists "admin productos" on public.products;
create policy "admin productos" on public.products for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "leer existencias" on public.product_sizes;
create policy "leer existencias" on public.product_sizes for select using (
  exists (select 1 from public.products p where p.id = product_id and (p.published or public.is_admin())));
drop policy if exists "admin existencias" on public.product_sizes;
create policy "admin existencias" on public.product_sizes for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "ver mi admin" on public.admins;
create policy "ver mi admin" on public.admins for select using (user_id = auth.uid());

-- acceso por la API (el proyecto no lo da automáticamente)
grant usage on schema public to anon, authenticated;
grant select on public.size_chart, public.products, public.product_sizes to anon, authenticated;
grant insert, update, delete on public.size_chart, public.products, public.product_sizes to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- fotos (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true;

drop policy if exists "admin sube fotos" on storage.objects;
create policy "admin sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.is_admin());
drop policy if exists "admin cambia fotos" on storage.objects;
create policy "admin cambia fotos" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and public.is_admin());
drop policy if exists "admin borra fotos" on storage.objects;
create policy "admin borra fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and public.is_admin());

-- ---------- tallas iniciales ----------
insert into public.size_chart (key, us, sort) values
  ('2', null, 2), ('2.5', '5.5', 2.5), ('3', '6', 3), ('3.5', '6.5', 3.5), ('4', null, 4),
  ('4.5', null, 4.5), ('5', null, 5), ('5.5', null, 5.5), ('6', '8', 6), ('6.5', '8.5', 6.5),
  ('7', '9', 7), ('7.5', '9.5', 7.5), ('8', '10', 8), ('8.5', '10.5', 8.5), ('9', '11', 9),
  ('9.5', null, 9.5), ('10', '12', 10), ('Kids', '17–20 cm', 99), ('Unitalla', null, 100)
on conflict (key) do nothing;

-- (añadido) subir con "upsert" requiere poder leer los objetos del bucket
drop policy if exists "admin lee fotos" on storage.objects;
create policy "admin lee fotos" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.is_admin());
