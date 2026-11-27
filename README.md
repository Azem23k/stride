# Stride · app web para celular

Catálogo de Stride Sneakers por talla, instalable en iPhone y Android, que se actualiza solo.

- `index.html`: la app (funciona sin internet con el último catálogo guardado).
- `data.json`: el catálogo. **Lo actualiza GitHub automáticamente cada 30 minutos.**
- `scripts/`: el actualizador. Es el mismo código que usa la app de Mac.
- `.github/workflows/update-catalog.yml`: la tarea programada que corre el actualizador.

## Publicar (una sola vez)

1. Crea una cuenta gratis en https://github.com (si no tienes).
2. Instala **GitHub Desktop** (https://desktop.github.com) e inicia sesión.
3. En GitHub Desktop: **File → Add Local Repository…** y elige esta carpeta (`StrideWeb`).
4. Pulsa **Publish repository**. Ponle de nombre `stride` y **desmarca "Keep this code private"**
   (GitHub Pages gratis requiere que sea público; el catálogo ya es público de todos modos).
5. En github.com, abre el repositorio → **Settings → Pages** →
   *Source: Deploy from a branch* → *Branch: `main` / `(root)`* → **Save**.
6. Ve a la pestaña **Actions** → "Actualizar catálogo" → **Run workflow** para la primera actualización.

En 1–2 minutos la app queda en: `https://TU-USUARIO.github.io/stride/`

## Instalar en el celular

- **iPhone (Safari):** abre el enlace → botón Compartir → **Agregar a pantalla de inicio**.
- **Android (Chrome):** abre el enlace → menú ⋮ → **Instalar app** (o "Agregar a pantalla principal").

## Cómo se actualiza

- GitHub descarga el catálogo de Stride cada ~30 min y, solo si cambió algo, publica el nuevo `data.json`.
- El celular revisa `data.json` al abrir la app y cada vez que vuelves a ella; también con el botón **Actualizar**.
- Para forzar una actualización en la nube: pestaña **Actions** → "Actualizar catálogo" → **Run workflow**.
- Nota: GitHub pausa las tareas programadas si el repositorio pasa 60 días sin ningún cambio; si eso pasa,
  basta con pulsar **Run workflow** (o "Enable workflow") en la pestaña Actions.
