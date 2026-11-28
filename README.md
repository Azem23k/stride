# Stride · tienda y panel

- **Tienda (clientes):** https://azem23k.github.io/stride/ — se instala en iPhone/Android como app.
- **Panel (solo tú):** https://azem23k.github.io/stride/admin/ — agrega, edita, oculta o marca agotados tus productos.
- Los cambios del panel se ven en la tienda, en la app del celular y en la app de Mac al momento
  (al abrirlas, al volver a ellas o con el botón **Actualizar**).

## Cómo está hecho
- `index.html`, `catalog.js`, `config.js`: la tienda. Lee los productos publicados de Supabase.
- `admin/`: el panel. Pide usuario y contraseña; solo las cuentas administradoras pueden editar.
- `supabase/schema.sql`: la base de datos, las fotos y los permisos.
- `sw.js`: guarda la última copia del catálogo y las fotos para usar la app sin internet.
- `scripts/` y `.github/workflows/`: copia de respaldo del catálogo de QuickSell (solo manual).

## Instalar en el celular
- **iPhone (Safari):** Compartir → **Agregar a pantalla de inicio** (tienda y panel por separado).
- **Android (Chrome):** menú ⋮ → **Instalar app**.

## Agregar otro administrador
1. La persona crea su cuenta en el panel y confirma su correo.
2. En Supabase → SQL Editor:
   `insert into public.admins (user_id) select id from auth.users where email = 'correo@ejemplo.com';`
