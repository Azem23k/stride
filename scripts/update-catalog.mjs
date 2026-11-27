// Downloads the whole Stride catalog and writes data.json (run by GitHub Actions).
// Uses the same updater.js as the Mac app, so both build identical data.
import { readFile, writeFile } from 'node:fs/promises';

const STORE = 'https://stridesneakersmx.catalog.to';
globalThis.window = globalThis;
await import('./updater.js');

const request = async (path, body) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(STORE + path, body
        ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
        : { headers: { 'content-type': 'application/json' } });
      if (!r.ok) throw new Error(`${path} → HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (attempt >= 3) throw e;
      await new Promise(res => setTimeout(res, 2000 * attempt));
    }
  }
};

const data = await window.StrideUpdater.fetchAll(request, (d, t) => console.log(`catálogos ${d}/${t}`));
const items = data.sizes.reduce((a, s) => a + s.items.length, 0);
if (!data.sizes.length || items < 20) throw new Error(`Catálogo sospechosamente vacío (${items} pares); no se publica.`);

// Only rewrite the file when the catalog really changed (keeps history clean).
const sig = d => JSON.stringify({ s: d.sizes, m: d.models, c: d.caps });
let old = null;
try { old = JSON.parse(await readFile('data.json', 'utf8')); } catch {}
if (old && sig(old) === sig(data)) {
  console.log(`Sin cambios (${items} pares, ${data.models.length} modelos, ${data.caps.length} gorras).`);
} else {
  await writeFile('data.json', JSON.stringify(data));
  console.log(`Catálogo actualizado: ${items} pares, ${data.models.length} modelos, ${data.caps.length} gorras.`);
}
