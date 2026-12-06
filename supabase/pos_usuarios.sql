-- Stride · cuentas de vendedores creadas por el administrador (sin correo).
-- Se corre en Supabase → SQL Editor después de pos.sql. Se puede volver a correr.
--
-- El administrador crea desde su panel un usuario (ej. "carlos") y una contraseña para cada empleado.
-- Por dentro la cuenta usa el correo interno carlos@stride.local, ya confirmado, así que no se manda ningún correo.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.seller_email(p_user text) returns text
language sql immutable as $$
  select case when position('@' in lower(trim(p_user))) > 0 then lower(trim(p_user))
              else regexp_replace(lower(trim(p_user)), '[^a-z0-9._-]', '', 'g') || '@stride.local' end;
$$;

-- Crea la cuenta del vendedor ya activa. Solo administrador.
create or replace function public.admin_create_seller(p_user text, p_password text, p_name text)
returns uuid
language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_id uuid := gen_random_uuid(); v_email text := public.seller_email(p_user);
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede crear vendedores.'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Escribe el nombre del vendedor.'; end if;
  if v_email !~ '^[a-z0-9._-]+@[a-z0-9.-]+$' or split_part(v_email, '@', 1) = '' then raise exception 'El usuario solo puede tener letras, números, punto o guion.'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'La contraseña debe tener al menos 8 caracteres.'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'Ese usuario ya existe. Elige otro.'; end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
          crypt(p_password, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', trim(p_name)), now(), now(),
          '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', now(), now(), now());
  insert into public.sellers (user_id, name, email, active) values (v_id, trim(p_name), v_email, true)
  on conflict (user_id) do update set name = excluded.name, active = true;
  return v_id;
end $$;

-- Cambia la contraseña de un vendedor (no sirve para cuentas de administrador). Solo administrador.
create or replace function public.admin_set_seller_password(p_user_id uuid, p_password text)
returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  if not public.is_admin() then raise exception 'Solo el administrador puede cambiar contraseñas.'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'La contraseña debe tener al menos 8 caracteres.'; end if;
  if not exists (select 1 from public.sellers where user_id = p_user_id) or exists (select 1 from public.admins where user_id = p_user_id) then
    raise exception 'Esa cuenta no es de un vendedor.'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where id = p_user_id;
end $$;

revoke execute on function public.admin_create_seller(text, text, text) from public, anon;
revoke execute on function public.admin_set_seller_password(uuid, text) from public, anon;
grant execute on function public.admin_create_seller(text, text, text) to authenticated;
grant execute on function public.admin_set_seller_password(uuid, text) to authenticated;
