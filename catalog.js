/* Stride · catálogo desde tu panel (Supabase).
 * Descarga los productos publicados y arma la estructura que la página dibuja (window.STRIDE).
 * Lo usan la app web/celular y la app de Mac. */
(function (root) {
  const C = root.STRIDE_CONFIG;

  async function api(path, fetcher) {
    const r = await (fetcher || fetch)(`${C.supabaseUrl}/rest/v1/${path}`, {
      headers: { apikey: C.supabaseKey, Authorization: `Bearer ${C.supabaseKey}` }, cache: 'no-store'
    });
    if (!r.ok) throw new Error(`${path.split('?')[0]} → ${r.status}`);
    return r.json();
  }

  function build(products, chart) {
    const chartBy = Object.fromEntries(chart.map(s => [s.key, s]));
    const sizes = new Map(), models = [], caps = [];
    let latest = 0;
    for (const p of products) {
      latest = Math.max(latest, Date.parse(p.updated_at) || 0);
      const stock = (p.product_sizes || []).filter(s => s.qty > 0);
      if (!stock.length) continue;                       // agotado: no se muestra
      const cover = p.photos[0] || null;
      if (p.category === 'gorra') { caps.push({ img: cover, n: p.name, p: p.price || 0, c: p.compare_price || 0, imgs: p.photos }); continue; }
      const m = { id: p.id, name: p.name, brand: p.brand || 'Otros', imgs: p.photos.slice(), sizes: {} };
      for (const s of stock) {
        const ch = chartBy[s.size] || { key: s.size, us: null, sort: 999 };
        if (!sizes.has(s.size)) sizes.set(s.size, { key: s.size, mx: s.size, us: ch.us || '—', order: ch.sort, items: [] });
        const price = s.price ?? p.price ?? 0;
        const compare = (s.price != null ? s.compare_price : p.compare_price) || 0;
        const img = s.photo || cover;
        m.sizes[s.size] = { p: price, c: compare > price ? compare : 0, img, q: s.qty };
        sizes.get(s.size).items.push({ m: p.id, n: p.name, p: price, c: compare > price ? compare : 0, img, q: s.qty });
      }
      const ps = Object.values(m.sizes).map(v => v.p).filter(Boolean);
      m.minP = ps.length ? Math.min(...ps) : 0;
      models.push(m);
    }
    return {
      sizes: [...sizes.values()].sort((a, b) => a.order - b.order),
      models, caps, source: 'panel',
      updated: latest ? new Date(latest).toISOString() : new Date().toISOString()
    };
  }

  async function fetchCatalog(fetcher) {
    const [products, chart] = await Promise.all([
      api('products?select=id,name,brand,category,price,compare_price,photos,sort,updated_at,product_sizes(size,qty,price,compare_price,photo)&published=eq.true&order=sort.asc,created_at.desc', fetcher),
      api('size_chart?select=key,us,sort&order=sort.asc', fetcher)
    ]);
    return build(products, chart);
  }

  /* Photo reference → URL. Panel photos are storage paths ("q/…", "p/…");
     older data may still carry QuickSell ids or full URLs. */
  function photoUrl(ref, big) {
    if (!ref) return '';
    if (/^https?:/.test(ref)) return ref;
    if (/^[pq]\//.test(ref)) return `${C.supabaseUrl}/storage/v1/object/public/fotos/${ref}${big ? '' : '_t'}.jpg`;
    return 'https://cdn.quicksell.co/-MOi6u2CiN8xH3RvLW3s/' + (big ? 'products_1000/' : 'products_400/') + ref + '.jpg';
  }

  root.StrideCatalog = { fetchCatalog, build, photoUrl };
})(window);
