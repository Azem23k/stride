/* Stride · catálogo (todas las páginas).
 * Carga el catálogo desde el panel privado (Supabase) y dibuja lo que exista en la página:
 * portada, por talla, modelos, gorras o contacto. Funciona igual en la web, en el celular
 * (app instalada, con copia sin conexión) y dentro de la app de Mac. */

const STORE = {
  name: 'Stride Sneakers',
  address: 'Atoyac, Victoria Secc Fiesta, 87390 Heroica Matamoros, Tamps.',
  lat: 25.8504584, lng: -97.5022965,
  maps: 'https://maps.google.com/?cid=17707061410630017564',
  directions: 'https://www.google.com/maps/dir/?api=1&destination=25.8504584,-97.5022965',
  email: 'sneakersstride@gmail.com'
};
const WA = (window.STRIDE_CONFIG && STRIDE_CONFIG.whatsapp) || '528683495264';
const wa = msg => 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
const $ = s => document.querySelector(s);
const money = n => n ? '$' + n.toLocaleString('es-MX') : 'Consultar';
const img = (ref, big) => StrideCatalog.photoUrl(ref, big);
const params = new URLSearchParams(location.search);
const BRANDS = ['Jordan', 'Nike', 'Adidas', 'On', 'New Balance', 'Lujo', 'Timberland', 'Vans', 'Puma', 'Converse'];

/* ---------- parts that don't need the catalog ---------- */
function shell() {
  // active nav link
  const page = (location.pathname.split('/').pop() || 'index.html').replace(/\?.*/, '');
  document.querySelectorAll('nav ul a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === page || (page === 'index.html' && a.getAttribute('href') === './')));
  const on = $('nav ul a.on'); if (on && on.parentElement.parentElement.scrollWidth > on.parentElement.parentElement.clientWidth) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  document.querySelectorAll('[data-wa]').forEach(a => a.href = wa(a.dataset.wa || 'Hola Stride, quiero información de sus sneakers.'));
  document.querySelectorAll('[data-maps]').forEach(a => a.href = STORE.maps);
  document.querySelectorAll('[data-directions]').forEach(a => a.href = STORE.directions);
  document.querySelectorAll('[data-address]').forEach(e => e.textContent = STORE.address);
  if ($('#mapFrame')) $('#mapFrame').src = `https://maps.google.com/maps?q=${STORE.lat},${STORE.lng}&z=17&hl=es&output=embed`;
  if ($('#mq')) {
    const h = BRANDS.map(b => `<span>${b}</span><span class="dot">✦</span>`).join('');
    $('#mq').innerHTML = h + h;
  }
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
}

/* ---------- parts drawn from the catalog ---------- */
function boot(D) {
  const byId = Object.fromEntries(D.models.map(m => [m.id, m]));
  const sizeByKey = Object.fromEntries(D.sizes.map(s => [s.key, s]));
  let unit = 'mx';
  const sizeLabel = (s, u = unit) => s.mx === 'Kids' ? 'Kids' : (u === 'us' ? (s.us === '—' ? s.mx + ' MX' : s.us + ' US') : s.mx + ' MX');
  const sizeSub = (s, u = unit) => s.mx === 'Kids' ? s.us : (u === 'us' ? (s.us === '—' ? 'sin equiv.' : s.mx + ' MX') : (s.us === '—' ? '' : s.us + ' US'));
  const named = m => m.name !== 'Modelo sin nombre' && m.name !== 'Sin nombre' && !m.name.startsWith('Kids');
  const jordanImgs = D.models.filter(m => m.brand === 'Jordan' && named(m)).map(m => m.imgs[0]).filter(Boolean);
  const anyImgs = D.models.filter(named).map(m => m.imgs[0]).filter(Boolean);
  const pickImg = (i, fb) => jordanImgs[i] || anyImgs[i] || fb;
  const caps = (D.caps || []).map(c => typeof c === 'string' ? { img: c, n: '', p: 0 } : c);

  /* portada */
  if ($('#heroImg1')) { $('#heroImg1').src = img(pickImg(0, '-OXPTK_z8SpmURaGx3dR'), true); $('#heroImg2').src = img(pickImg(1, '-OwA-NdFCnge9vrbjcwd')); }
  if ($('#ft1')) { $('#ft1').src = img(pickImg(2, '-NloyR3947mmWOsUhz0y')); $('#ft2').src = img(pickImg(3, '-OqgxpHE0v4mNRTobOjU')); }

  /* cards */
  function productCard(it) {
    const m = byId[it.m];
    const off = it.c ? Math.round((1 - it.p / it.c) * 100) : 0;
    return `<article class="card" data-m="${it.m}" data-img="${it.img}" tabindex="0">
      ${off ? `<span class="badge">-${off}%</span>` : ''}
      ${it.q > 1 ? `<span class="badge q">${it.q} pares</span>` : ''}
      <div class="ph"><img loading="lazy" src="${img(it.img)}" alt="${it.n}"></div>
      <div class="info"><div class="brand">${m.brand}</div><h4>${it.n}</h4>
      <div class="price"><b>${money(it.p)}</b>${it.c ? `<s>${money(it.c)}</s>` : ''}</div></div></article>`;
  }
  function modelCard(m) {
    const keys = D.sizes.map(s => s.key).filter(k => m.sizes[k]);
    const best = keys.map(k => m.sizes[k]).reduce((a, b) => (b.p < a.p ? b : a));
    const shown = keys.slice(0, 6).map(k => `<span>${sizeLabel(sizeByKey[k]).replace(' MX', '')}</span>`).join('');
    return `<article class="card" data-m="${m.id}" tabindex="0">
      ${best.c ? `<span class="badge">-${Math.round((1 - best.p / best.c) * 100)}%</span>` : ''}
      <div class="ph"><img loading="lazy" src="${img(m.imgs[0])}" alt="${m.name}"></div>
      <div class="info"><div class="brand">${m.brand}</div><h4>${m.name}</h4>
      <div class="price"><b>${keys.length > 1 && m.minP ? 'Desde ' : ''}${money(m.minP)}</b>${best.c ? `<s>${money(best.c)}</s>` : ''}</div>
      <div class="mini-sizes">${shown}${keys.length > 6 ? `<span class="more">+${keys.length - 6}</span>` : ''}</div></div></article>`;
  }
  function brandChips(el, counts, active, onPick) {
    const extra = Object.keys(counts).filter(b => !BRANDS.includes(b) && b !== 'Otros').sort();
    const list = [['Todas', Object.values(counts).reduce((a, b) => a + b, 0)], ...BRANDS.filter(b => counts[b]).map(b => [b, counts[b]]), ...extra.map(b => [b, counts[b]]), ...(counts['Otros'] ? [['Otros', counts['Otros']]] : [])];
    el.innerHTML = list.map(([b, n]) => `<button class="chip ${b === active ? 'on' : ''}" data-b="${b}">${b}<em>${n}</em></button>`).join('');
    el.onclick = e => { const c = e.target.closest('.chip'); if (c) onPick(c.dataset.b); };
  }
  const P = v => v || Infinity;
  const sorters = { asc: (a, b) => P(a.p) - P(b.p), desc: (a, b) => (b.p || 0) - (a.p || 0), off: (a, b) => (b.c ? 1 - b.p / b.c : 0) - (a.c ? 1 - a.p / a.c : 0) };
  const setParam = (k, v) => { const u = new URL(location.href); if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); history.replaceState(null, '', u); };

  /* por talla */
  let curSize = null, sizeBrand = 'Todas';
  const hasSizes = !!$('#sizeGrid');
  if (hasSizes) {
    const wanted = params.get('talla');
    curSize = (D.sizes.find(s => s.mx.toLowerCase() === (wanted || '').toLowerCase()) || D.sizes.slice().sort((a, b) => b.items.length - a.items.length)[0] || {}).key;
  }
  function renderSizes() {
    $('#sizeGrid').innerHTML = D.sizes.map(s => `<button class="size ${s.key === curSize ? 'on' : ''}" data-k="${s.key}">
      <b>${sizeLabel(s).replace(/ (MX|US)$/, '')}</b><small>${s.items.length} pares${sizeSub(s) ? ' · ' + sizeSub(s) : ''}</small></button>`).join('');
  }
  function renderSizeResults() {
    const s = sizeByKey[curSize];
    if (!s) { $('#sizeResults').innerHTML = '<div class="empty-msg">No hay tallas en el catálogo.</div>'; return; }
    let items = s.items.slice();
    const counts = {};
    items.forEach(i => { const b = byId[i.m].brand; counts[b] = (counts[b] || 0) + 1; });
    if (sizeBrand !== 'Todas' && !counts[sizeBrand]) sizeBrand = 'Todas';
    brandChips($('#brandChipsSize'), counts, sizeBrand, b => { sizeBrand = b; renderSizeResults(); });
    if (sizeBrand !== 'Todas') items = items.filter(i => byId[i.m].brand === sizeBrand);
    const sv = $('#sortSize').value;
    if (sv === 'off') items = items.filter(i => i.c).sort(sorters.off);
    else if (sorters[sv]) items.sort(sorters[sv]);
    $('#resultTitle').innerHTML = `Talla <span>${sizeLabel(s)}</span> · ${items.length} ${items.length === 1 ? 'par' : 'pares'}`;
    $('#sizeResults').innerHTML = items.length ? items.map(productCard).join('') : '<div class="empty-msg">No hay pares con este filtro.</div>';
  }
  if (hasSizes) {
    $('#sizeGrid').onclick = e => {
      const b = e.target.closest('.size'); if (!b) return;
      curSize = b.dataset.k; renderSizes(); renderSizeResults();
      setParam('talla', sizeByKey[curSize].mx);
      $('.result-bar').scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    $('#sortSize').onchange = renderSizeResults;
  }

  /* modelos */
  let modelBrand = params.get('marca') || 'Todas', shown = modelBrand !== 'Todas' ? 48 : 24;
  const hasModels = !!$('#modelGrid');
  function renderModels() {
    const q = $('#q').value.trim().toLowerCase();
    let ms = D.models.filter(m => !q || (m.name + ' ' + m.brand).toLowerCase().includes(q));
    const counts = {}; ms.forEach(m => counts[m.brand] = (counts[m.brand] || 0) + 1);
    if (modelBrand !== 'Todas' && !counts[modelBrand]) modelBrand = 'Todas';
    brandChips($('#brandChipsModels'), counts, modelBrand, b => { modelBrand = b; shown = 24; setParam('marca', b === 'Todas' ? '' : b); renderModels(); });
    if (modelBrand !== 'Todas') ms = ms.filter(m => m.brand === modelBrand);
    const sv = $('#sortModels').value;
    const nS = m => Object.keys(m.sizes).length;
    ms.sort(sv === 'asc' ? (a, b) => P(a.minP) - P(b.minP) : sv === 'desc' ? (a, b) => b.minP - a.minP : sv === 'az' ? (a, b) => a.name.localeCompare(b.name) : (a, b) => nS(b) - nS(a) || (!named(a)) - (!named(b)));
    $('#modelGrid').innerHTML = ms.length ? ms.slice(0, shown).map(modelCard).join('') : '<div class="empty-msg">Sin resultados.</div>';
    $('#moreBtn').style.display = ms.length > shown ? '' : 'none';
    $('#moreBtn').textContent = `Cargar más (${ms.length - shown})`;
  }
  if (hasModels) {
    if (params.get('q')) $('#q').value = params.get('q');
    $('#q').oninput = () => { shown = 24; renderModels(); };
    $('#sortModels').onchange = renderModels;
    $('#moreBtn').onclick = () => { shown += 24; renderModels(); };
  }

  /* unidad MX / US */
  document.querySelectorAll('.unit-toggle button').forEach(b => b.onclick = () => {
    unit = b.dataset.unit;
    document.querySelectorAll('.unit-toggle button').forEach(x => x.classList.toggle('on', x === b));
    if (hasSizes) { renderSizes(); renderSizeResults(); }
    if (hasModels) renderModels();
  });

  /* ficha de producto */
  if ($('#modal')) {
    function openModel(id, preImg, preSize) {
      const m = byId[id]; if (!m) return;
      $('#mBrand').textContent = m.brand;
      $('#mTitle').textContent = m.name;
      const imgs = m.imgs.slice(0, 8);
      const setImg = i => { $('#mImg').src = img(i, true); document.querySelectorAll('#mThumbs img').forEach(t => t.classList.toggle('on', t.dataset.i === i)); };
      $('#mThumbs').innerHTML = imgs.length > 1 ? imgs.map(i => `<img src="${img(i)}" data-i="${i}" alt="">`).join('') : '';
      $('#mThumbs').onclick = e => { const t = e.target.closest('img'); if (t) setImg(t.dataset.i); };
      setImg(preImg && imgs.includes(preImg) ? preImg : imgs[0]);
      $('#mSizes').innerHTML = D.sizes.map(s => {
        const v = m.sizes[s.key];
        return `<button class="size ${v ? '' : 'na'}" data-k="${s.key}"><b>${sizeLabel(s).replace(/ (MX|US)$/, '')}</b><small>${v ? money(v.p) : '—'}</small></button>`;
      }).join('');
      const setPrice = v => $('#mPrice').innerHTML = `<b>${v || !m.minP ? '' : (Object.keys(m.sizes).length > 1 ? 'Desde ' : '')}${money(v ? v.p : m.minP)}</b>${v && v.c ? `<s>${money(v.c)}</s>` : ''}`;
      setPrice(null);
      const buy = $('#mBuy');
      buy.setAttribute('aria-disabled', 'true'); buy.textContent = 'Elige una talla'; buy.removeAttribute('href');
      $('#mStock').textContent = `Disponible en ${Object.keys(m.sizes).length} ${Object.keys(m.sizes).length === 1 ? 'talla' : 'tallas'}.`;
      const pick = k => {
        const v = m.sizes[k], s = sizeByKey[k];
        document.querySelectorAll('#mSizes .size').forEach(b => b.classList.toggle('on', b.dataset.k === k));
        setPrice(v); if (v.img) setImg(v.img);
        $('#mStock').textContent = v.q > 1 ? `${v.q} pares en talla ${sizeLabel(s)}` : `Último par en talla ${sizeLabel(s)}`;
        buy.setAttribute('aria-disabled', 'false');
        buy.textContent = `Lo quiero en ${sizeLabel(s)} →`;
        buy.href = wa(`Hola Stride, me interesa: ${m.name} en talla ${s.mx}${s.mx === 'Kids' ? '' : ' MX'}${v.p ? ' (' + money(v.p) + ')' : ''}. ¿Sigue disponible?`);
      };
      $('#mSizes').onclick = e => { const b = e.target.closest('.size'); if (b && !b.classList.contains('na')) pick(b.dataset.k); };
      const keys = Object.keys(m.sizes);
      if (preSize && m.sizes[preSize]) pick(preSize); else if (keys.length === 1) pick(keys[0]);
      $('#modal').classList.add('open'); $('#modal').setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
    }
    const closeModal = () => { $('#modal').classList.remove('open'); $('#modal').setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; };
    $('#modal').onclick = e => { if (e.target.closest('[data-close]')) closeModal(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
    document.addEventListener('click', e => {
      const c = e.target.closest('.card'); if (!c) return;
      openModel(c.dataset.m, c.dataset.img, c.closest('#sizeResults') ? curSize : null);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList?.contains('card')) e.target.click(); });
  }

  /* gorras */
  if ($('#capsGrid')) {
    let capsShown = 24, capIdx = 0;
    const capName = (c, i) => c.n && c.n !== 'product grid tile image' && c.n !== 'Sin nombre' ? c.n : 'Gorra #' + (i + 1);
    if ($('#capsCount')) $('#capsCount').textContent = caps.length ? caps.length + ' modelos' : '';
    const renderCaps = () => {
      $('#capsGrid').innerHTML = caps.length ? caps.slice(0, capsShown).map((c, i) => `<div class="cap" data-i="${i}" tabindex="0"><img loading="lazy" src="${img(c.img)}" alt="${capName(c, i)}"><span>${capName(c, i)}${c.p ? ' · ' + money(c.p) : ''}</span></div>`).join('') : '<div class="empty-msg">Por ahora no hay gorras disponibles.</div>';
      $('#capsMore').style.display = caps.length > capsShown ? '' : 'none';
      $('#capsMore').textContent = `Ver más gorras (${caps.length - capsShown})`;
    };
    const showCap = i => {
      capIdx = (i + caps.length) % caps.length;
      const c = caps[capIdx], id = c.img, name = capName(c, capIdx);
      $('#capImg').src = img(id, true);
      $('#capTitle').textContent = name;
      $('#capPrice').innerHTML = `<b>${c.p ? money(c.p) : 'Precio por WhatsApp'}</b>`;
      $('#capNote').hidden = !!c.p;
      $('#capBuy').href = wa(`Hola Stride, me interesa: ${name}. ¿${c.p ? '' : 'Precio y '}disponibilidad? ${img(id, true)}`);
    };
    const closeCap = () => { $('#capModal').classList.remove('open'); document.body.style.overflow = ''; };
    $('#capsGrid').onclick = e => { const c = e.target.closest('.cap'); if (!c) return; showCap(+c.dataset.i); $('#capModal').classList.add('open'); document.body.style.overflow = 'hidden'; };
    $('#capsMore').onclick = () => { capsShown += 24; renderCaps(); };
    $('#capPrev').onclick = () => showCap(capIdx - 1);
    $('#capNext').onclick = () => showCap(capIdx + 1);
    $('#capModal').onclick = e => { if (e.target.closest('[data-cclose]')) closeCap(); };
    document.addEventListener('keydown', e => {
      if (!$('#capModal').classList.contains('open')) return;
      if (e.key === 'Escape') closeCap(); if (e.key === 'ArrowLeft') showCap(capIdx - 1); if (e.key === 'ArrowRight') showCap(capIdx + 1);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList?.contains('cap')) e.target.click(); });
    renderCaps();
  }

  if (hasSizes) { renderSizes(); renderSizeResults(); }
  if (hasModels) renderModels();
  document.querySelectorAll('.loading').forEach(e => e.remove());
}

/* ---------- loading + automatic updates ----------
   Web / phone: reads the panel live; the service worker keeps a copy for offline use.
   Mac app: shows the copy saved on the Mac at once, then checks the panel (bridge saves it). */
(() => {
  shell();
  const needsData = !!document.querySelector('[data-needs-catalog]');
  const bridge = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.stride;
  const usesData = needsData || !!$('#heroImg1') || !!bridge;   // contacto doesn't need the catalog
  if (!usesData) { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js'); return; }
  const RECHECK = 5 * 60 * 1000;
  const pill = $('#sync'), txt = $('#syncText');
  let current = null, lastCheck = 0, busy = false;
  const fmt = iso => {
    if (!iso) return 'catálogo guardado';
    const d = new Date(iso), now = new Date();
    const t = d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === now.toDateString() ? 'actualizado hoy ' + t : 'actualizado ' + d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) + ' ' + t;
  };
  const status = (msg, cls) => { if (!pill) return; pill.hidden = false; pill.className = 'sync' + (cls ? ' ' + cls : ''); txt.textContent = msg; };
  const sig = d => JSON.stringify({ s: d.sizes, m: d.models, c: d.caps });
  const save = (d, reload) => bridge && bridge.postMessage({ type: 'save', data: JSON.stringify(d), reload: !!reload });

  async function check(manual) {
    if (busy) return; busy = true; lastCheck = Date.now();
    if (manual) status('Buscando cambios…', 'busy');
    try {
      const nd = await StrideCatalog.fetchCatalog();
      const changed = current && sig(nd) !== sig(current);
      if (changed) { status('Catálogo nuevo, cargando…', 'busy'); if (bridge) save(nd, true); else location.reload(); return; }
      save(nd, false);
      if (current) current.updated = nd.updated;
      status('Catálogo · ' + fmt(nd.updated));
    } catch (e) {
      status('Sin conexión · ' + fmt(current && current.updated), 'warn');
    } finally { busy = false; }
  }
  window.strideUpdate = () => check(true);
  if ($('#syncBtn')) $('#syncBtn').onclick = () => check(true);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > RECHECK) check(false);
  });

  (async () => {
    // Mac app: the copy saved on this Mac opens instantly (and offline)
    if (bridge) { try { const r = await fetch('data.json', { cache: 'no-store' }); if (r.ok) { const d = await r.json(); if (d && d.sizes) current = d; } } catch (e) {} }
    if (!current) {
      try { current = await StrideCatalog.fetchCatalog(); lastCheck = Date.now(); save(current, false); }
      catch (e) { status('No se pudo cargar el catálogo. Revisa tu conexión.', 'warn'); document.querySelectorAll('.loading').forEach(x => x.textContent = 'No se pudo cargar el catálogo. Revisa tu conexión.'); return; }
    } else check(false);
    boot(current);
    if (needsData || bridge) status(navigator.onLine === false ? 'Sin conexión · ' + fmt(current.updated) : 'Catálogo · ' + fmt(current.updated), navigator.onLine === false ? 'warn' : '');
    if (bridge) setInterval(() => check(false), RECHECK);
  })();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();

/* "Cómo llegar" video: inside the Mac app, play it from the website (the app's own scheme can't stream video). */
(() => {
  const v = document.querySelector('.route video');
  if (!v || !(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.stride)) return;
  const base = 'https://azem23k.github.io/stride/video/';
  v.poster = base + 'como-llegar.jpg';
  v.querySelector('source').src = base + 'como-llegar.mp4';
  v.load();
})();
