/* Stride catalog updater.
 * Downloads every catalog of the QuickSell store over its public JSON endpoints and
 * builds the data structure the page renders (window.STRIDE).
 * `request(path, body)` is injected so the same code runs in the Mac app (through
 * the app's proxy) or on the catalog's own origin (for testing). */
(function (root) {
  const COMPANY_ID = '-MOi6u2CiN8xH3RvLW3t';
  const COMPANY_SLUG = 'stride-sneakers';
  const CHUNK = 30;

  const UP = new Set(['af1','nb','lv','tn','og','dn8','b/w','w/b','w/r','r/b','b/r','b/r/w','w/r/b','n/p/r','csp','unc','am97','f50','t90','nz','tl','r4','tnf','b30','ebay','srgn','b/p','m&ms']);
  const BRAND_RULES = [
    ['Jordan', /\b(jordan|j\d+)\b|^og jordan/],
    ['On', /oncloud|on cloud|\bon loewe|^monster|cloud/],
    ['New Balance', /\bnb\b|nb\d|new balance/],
    ['Adidas', /samba|campus|forum|adizero|superstar|f50|predator|yeezy|badbo|adidas|rivalry|cónica|conica|bad bunny|badbunny|sonic/],
    ['Nike', /af1|air force|dunk|shox|\b720\b|\b270\b|\btn\b|airmax|air max|vapormax|uptempo|nocta|am97|metcon|reveal|shadow|t90|total 90|dn8|reverse|glide|mind/],
    ['Lujo', /balenciaga|\blv\b|dior|mcqueen|alexander|golden|gucci|louboutin|dolce|amiri|off white|coach|portofino|loewe|hugo/],
    ['Timberland', /timberland/], ['Puma', /puma/], ['Vans', /vans/], ['Converse', /converse|all star/]
  ];
  const brandOf = n => { const s = n.toLowerCase(); for (const [b, r] of BRAND_RULES) if (r.test(s)) return b; return 'Otros'; };
  const stripQty = n => n.replace(/\(\s*\d+\s*\)?/g, '').replace(/\s+/g, ' ').trim();
  const norm = n => stripQty(n.toLowerCase().replace('nb9060', 'nb 9060').replace('airmax', 'air max')).replace(/^[\s-]+|[\s-]+$/g, '');
  const qtyOf = n => { const m = [...n.matchAll(/\((\d+)/g)]; return m.length ? m.reduce((a, x) => a + +x[1], 0) : 1; };
  const pretty = n => stripQty(n).split(' ').map(t => {
    const tl = t.toLowerCase();
    if (UP.has(tl) || /^j\d+$/.test(tl)) return t.toUpperCase();
    if (t.includes('/')) return t.length <= 7 ? t.toUpperCase() : t[0].toUpperCase() + t.slice(1).toLowerCase();
    return t.slice(0, 1).toUpperCase() + t.slice(1);
  }).join(' ');
  const UNNAMED = 'Modelo sin nombre';
  /* QuickSell: `price` is the list price, `discounted_price` the sale price; either may be missing. */
  const has = v => typeof v === 'number' && v > 0;
  function priceOf(p) {
    if (has(p.discounted_price) && has(p.price) && p.discounted_price < p.price) return { price: p.discounted_price, compare: p.price };
    return { price: has(p.discounted_price) ? p.discounted_price : has(p.price) ? p.price : 0, compare: 0 };
  }

  /* "2.5mx 5.5us *" -> {mx:'2.5', us:'5.5'}; "kids" -> Kids; anything else -> null (not a size) */
  function parseSize(title, slugKey) {
    const t = title.toLowerCase();
    if (/kids|niñ/.test(t)) return { mx: 'Kids', us: '17–20 cm', order: 99 };
    const mx = t.match(/(\d+(?:\.\d+)?)\s*mx/);
    if (!mx) return null;
    const us = t.match(/(\d+(?:\.\d+)?)\s*us/);
    return { mx: mx[1], us: us ? us[1] : '—', order: parseFloat(mx[1]) };
  }

  async function pool(items, n, fn) {
    const out = new Array(items.length); let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
    }));
    return out;
  }

  async function listCatalogues(request) {
    const g = (await request('/group-amalgam?companyId=' + COMPANY_ID)).amalgam;
    const map = new Map();
    (g.catalogues || []).forEach(c => map.set(c.id, c));
    const anyId = (g.catalogues || [])[0] && g.catalogues[0].id;
    if (anyId) {
      const more = await request(`/api/more-catalogues?catalogueId=${anyId}&showcaseId=${g.showcaseId}`);
      (more || []).forEach(c => map.set(c.id, c));
    }
    return [...map.values()].filter(c => c.slug);
  }

  async function loadCatalogue(request, cat) {
    const [, slug, rnd] = cat.slug.split('/');
    const a = (await request(`/amalgam?catalogueSlug=${encodeURIComponent(slug)}&companyId=${COMPANY_ID}&companySlug=${COMPANY_SLUG}&randomSlug=${encodeURIComponent(rnd)}`)).amalgam;
    const ids = Object.entries(a.catalogue.productList || {}).sort((x, y) => x[1] - y[1]).map(x => x[0]);
    const products = {};
    ids.forEach(id => { if (a[id]) products[id] = a[id]; });
    const missing = ids.filter(id => !products[id]);
    for (let i = 0; i < missing.length; i += CHUNK) {
      const r = await request('/api/amalgam/paginated', {
        companyId: COMPANY_ID, catalogueId: a.catalogue.id, productIds: missing.slice(i, i + CHUNK), currencyCode: 'MXN'
      });
      Object.assign(products, (r && r.products) || {});
    }
    return { cat, slug, title: a.catalogue.title || cat.title, products: ids.map(id => products[id]).filter(Boolean) };
  }

  function build(catalogs) {
    const models = new Map(); const sizes = []; const caps = []; const others = [];
    const modelFor = (key, name, brand) => {
      if (!models.has(key)) models.set(key, { id: 'm' + models.size, name, brand, imgs: [], sizes: {} });
      return models.get(key);
    };
    for (const c of catalogs) {
      const live = c.products.filter(p => !p.sold_out && !p.timestamp_deleted);
      if (/gorra|cap/i.test(c.title)) {
        live.forEach(p => caps.push({ img: p.default_picture_id || Object.keys(p.pictures || {})[0], n: p.name || '', p: priceOf(p).price }));
        continue;
      }
      const sz = parseSize(c.title, c.slug);
      if (!sz) { others.push({ title: c.title, count: live.length }); continue; }
      const size = { key: c.slug, mx: sz.mx, us: sz.us, order: sz.order, items: [] };
      sizes.push(size);
      const kids = sz.mx === 'Kids';
      for (const p of live) {
        const raw = (p.name || '').trim();
        const unnamed = !raw || raw === 'product grid tile image';
        const img = p.default_picture_id || Object.keys(p.pictures || {})[0];
        if (!img) continue;
        const { price, compare } = priceOf(p);
        let key, disp, brand;
        if (kids) { key = 'kids-' + norm(raw || 'kids'); disp = 'Kids · ' + (unnamed ? 'Sneaker' : pretty(raw)); brand = brandOf(raw) === 'Otros' ? 'Jordan' : brandOf(raw); }
        else if (unnamed) { key = 'img:' + img; disp = UNNAMED; brand = 'Otros'; }
        else { key = norm(raw); disp = pretty(raw); brand = brandOf(raw); }
        const m = modelFor(key, disp, brand);
        // The store re-uploads the same photo in every size, so only the first listing's
        // pictures form the gallery; each size still shows its own photo when picked.
        if (!m.imgs.length) [img, ...Object.keys(p.pictures || {}).filter(x => x !== img)].forEach(x => m.imgs.push(x));
        const q = qtyOf(raw);
        const s = m.sizes[size.key] || (m.sizes[size.key] = { p: price, c: compare, img, q: 0 });
        s.q += q; if (price && (!s.p || price < s.p)) { s.p = price; s.c = compare; }
        size.items.push({ m: m.id, n: kids ? disp : (unnamed ? UNNAMED : pretty(raw)), p: price, c: compare, img, q });
      }
    }
    sizes.sort((a, b) => a.order - b.order);
    const ml = [...models.values()];
    ml.forEach(m => { const ps = Object.values(m.sizes).map(v => v.p).filter(Boolean); m.minP = ps.length ? Math.min(...ps) : 0; });
    return { sizes, models: ml, caps, others, updated: new Date().toISOString() };
  }

  async function fetchAll(request, onProgress) {
    const cats = await listCatalogues(request);
    let done = 0;
    onProgress && onProgress(0, cats.length);
    const loaded = await pool(cats, 4, async c => {
      const r = await loadCatalogue(request, c);
      onProgress && onProgress(++done, cats.length);
      return r;
    });
    return build(loaded);
  }

  root.StrideUpdater = { fetchAll, build, parseSize };
})(window);
