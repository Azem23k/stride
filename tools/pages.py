#!/usr/bin/env python3
"""Genera las páginas del catálogo (index, tallas, modelos, gorras, contacto) con
el mismo encabezado, menú y pie. Uso: python3 tools/pages.py   (desde StrideWeb/)"""
import os
os.chdir(os.path.join(os.path.dirname(__file__), '..'))

WA_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>'
PIN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ff2a1f" stroke-width="2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>'

def head(title, desc):
    return f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0b0c">
<meta name="description" content="{desc}">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Stride">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icons/favicon.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<title>{title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css">
</head>'''

NAV = f'''<nav>
  <div class="wrap">
    <a href="./" class="logo">Stride</a>
    <ul>
      <li><a href="./">Portada</a></li>
      <li><a href="tallas.html">Por talla</a></li>
      <li><a href="modelos.html">Modelos</a></li>
      <li><a href="gorras.html">Gorras</a></li>
      <li><a href="contacto.html">Contacto</a></li>
    </ul>
    <a class="nav-cta" data-wa target="_blank" rel="noopener">{WA_ICON} Pedir por WhatsApp</a>
  </div>
</nav>'''

FOOT = '''<footer>
  <div class="wrap">
    <div class="foot">
      <div class="big">Stride</div>
      <div>
        <h5>Contacto</h5>
        <ul>
          <li><a data-wa="Hola Stride 👋" target="_blank" rel="noopener">WhatsApp +52 868 349 5264</a></li>
          <li><a href="mailto:sneakersstride@gmail.com">sneakersstride@gmail.com</a></li>
          <li><a data-maps target="_blank" rel="noopener"><span data-address></span></a></li>
        </ul>
      </div>
      <div>
        <h5>Explorar</h5>
        <ul>
          <li><a href="tallas.html">Buscar por talla</a></li>
          <li><a href="modelos.html">Todos los modelos</a></li>
          <li><a href="gorras.html">Gorras</a></li>
          <li><a href="contacto.html">Cómo llegar</a></li>
        </ul>
      </div>
    </div>
    <div class="copy"><span>© Stride Sneakers · Matamoros, Tamaulipas</span><span>Precios en MXN · Disponibilidad sujeta a confirmación</span></div>
  </div>
</footer>'''

SYNC = '<div class="sync" id="sync" hidden><i></i><span id="syncText">Cargando catálogo…</span><button id="syncBtn" title="Actualizar ahora">Actualizar</button></div>'
SCRIPTS = '<script src="config.js"></script>\n<script src="catalog.js"></script>\n<script src="app.js"></script>'

MODAL = '''<div class="modal" id="modal" aria-hidden="true">
  <div class="shade" data-close></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mTitle">
    <button class="close" data-close aria-label="Cerrar"><svg width="16" height="16" viewBox="0 0 24 24" stroke="#fff" stroke-width="2.5"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    <div class="gal">
      <div class="main-img"><img id="mImg" alt=""></div>
      <div class="thumbs" id="mThumbs"></div>
    </div>
    <div class="det">
      <div class="brand" id="mBrand"></div>
      <h3 id="mTitle"></h3>
      <div class="price" id="mPrice"></div>
      <h6>Tallas disponibles</h6>
      <div class="sizes" id="mSizes"></div>
      <div class="stock" id="mStock"></div>
      <h6 style="margin-top:22px"> </h6>
      <a class="btn btn-red" id="mBuy" target="_blank" rel="noopener" aria-disabled="true">Elige una talla</a>
      <div class="note">Te atendemos por WhatsApp para confirmar disponibilidad y envío.</div>
    </div>
  </div>
</div>'''

UNIT = '''<div class="unit-toggle" role="group" aria-label="Unidad de talla">
          <button class="on" data-unit="mx">MX</button>
          <button data-unit="us">US</button>
        </div>'''

VISIT = f'''<section class="block">
  <div class="wrap">
    <div class="sec-head reveal">
      <div><div class="num">Visítanos</div><h2>Nuestra<br>tienda</h2></div>
      <p>Ven a conocer la pared de tenis y probarte tu par. Estamos en Matamoros, Tamaulipas.</p>
    </div>
    <div class="visit reveal">
      <div class="photo" style="background-image:url('img/local-interior.jpg')" role="img" aria-label="Interior de la tienda Stride Sneakers"><span class="tag">Stride · Matamoros</span></div>
      <div class="info">
        <h3>Stride<br>Sneakers</h3>
        <div class="addr">{PIN}<span data-address></span></div>
        <div class="btns">
          <a class="btn btn-red" data-directions target="_blank" rel="noopener">Cómo llegar →</a>
          <a class="btn btn-ghost" data-maps target="_blank" rel="noopener">Ver en Google Maps</a>
        </div>
        <div class="ext" style="background-image:url('img/local-exterior.jpg')" role="img" aria-label="Fachada de Stride Sneakers"></div>
      </div>
    </div>
  </div>
</section>'''


ROUTE = '''<section class="block route-sec">
  <div class="wrap">
    <div class="sec-head reveal">
      <div><div class="num">Cómo llegar</div><h2>Desde<br>Plaza Fiesta</h2></div>
      <p>Mira el recorrido a pie desde la Calle Sexta: unos 5 minutos caminando hasta Plaza Atoyac. Estamos en la planta alta, al final de la plaza.</p>
    </div>
    <div class="route reveal">
      <video controls playsinline preload="none" poster="video/como-llegar.jpg" aria-label="Video: cómo llegar a Stride desde Plaza Fiesta">
        <source src="video/como-llegar.mp4" type="video/mp4">
      </video>
    </div>
    <p class="route-note">Imágenes: Google Street View</p>
  </div>
</section>'''

def page(fname, title, desc, body, needs_catalog=True, modal=False, extra=''):
    attr = ' data-needs-catalog' if needs_catalog else ''
    html = f'''{head(title, desc)}
<body{attr}>

{NAV}

{body}

{FOOT}
{MODAL if modal else ''}
{extra}
{SYNC if needs_catalog else ''}

{SCRIPTS}
</body>
</html>
'''
    open(fname, 'w', encoding='utf-8').write(html)
    print('ok', fname)

# ---------------- PORTADA ----------------
page('index.html', 'Stride Sneakers · Matamoros', 'Stride Sneakers en Matamoros: Jordan, Nike, Adidas, On, New Balance y más. Busca por talla y pide por WhatsApp.', f'''<header class="hero">
  <div class="hero-bg"><span>STRIDE</span></div>
  <div class="wrap hero-grid">
    <div>
      <span class="eyebrow">Catálogo completo · todas las tallas</span>
      <h1>Encuentra<br>tu par en<br><em>tu talla.</em></h1>
      <p class="lead">Jordan, Nike, Adidas, On, New Balance y más. Elige tu talla y ve al instante todo lo que tenemos disponible para ti.</p>
      <div class="hero-actions">
        <a href="tallas.html" class="btn btn-red">Buscar mi talla →</a>
        <a href="modelos.html" class="btn btn-ghost">Ver modelos</a>
      </div>
    </div>
    <div class="hero-visual">
      <div class="hero-num">01 / JORDAN</div>
      <div class="hero-card hc1"><img id="heroImg1" alt=""></div>
      <div class="hero-card hc2"><img id="heroImg2" alt=""></div>
    </div>
  </div>
</header>

<div class="marquee" aria-hidden="true"><div id="mq"></div></div>

<section class="block">
  <div class="wrap">
    <div class="sec-head reveal">
      <div><div class="num">Explora</div><h2>¿Qué<br>buscas?</h2></div>
      <p>Cada sección en su propia página: busca por tu talla, mira todos los modelos o checa las gorras.</p>
    </div>
    <div class="tiles reveal">
      <a class="tile illu" href="tallas.html"><img src="img/tiles/tallas.jpg" alt="Ilustración de un tenis sobre un medidor de talla"><div class="t"><small>02</small><b>Por talla</b><span>Ver mi talla →</span></div></a>
      <a class="tile illu" href="modelos.html"><img src="img/tiles/modelos.jpg" alt="Ilustración de tres tenis en una repisa"><div class="t"><small>03</small><b>Modelos</b><span>Ver todos →</span></div></a>
      <a class="tile illu" href="gorras.html"><img src="img/tiles/gorras.jpg" alt="Ilustración de una gorra"><div class="t"><small>04</small><b>Gorras</b><span>Ver gorras →</span></div></a>
    </div>
  </div>
</section>

<section class="wrap">
  <div class="feature reveal">
    <div class="txt">
      <span class="eyebrow" style="color:#fff">Jordan collection</span>
      <h3 style="margin-top:16px">Jumpman<br>en todas<br>las tallas</h3>
      <p>Jordan 1, 3, 4 y 11 en muchas tallas. Mira todos los modelos Jordan disponibles.</p>
      <a class="btn btn-light" href="modelos.html?marca=Jordan">Ver Jordan →</a>
    </div>
    <div class="imgs"><img id="ft1" alt=""><img id="ft2" alt=""></div>
  </div>
</section>

{ROUTE}

{VISIT}''', needs_catalog=False)

# ---------------- POR TALLA ----------------
page('tallas.html', 'Por talla · Stride Sneakers', 'Busca tenis por talla en Stride Sneakers Matamoros.', f'''<section class="wrap page-head">
  <div class="num">02 — Por talla</div>
  <h1>¿Qué talla<br>calzas?</h1>
  <p>Selecciona tu talla y te mostramos todo lo disponible en ella. Puedes filtrar por marca y ordenar por precio.</p>
</section>

<section class="block first">
  <div class="wrap">
    <div class="size-panel">
      <div class="size-top">
        <h3>Selecciona tu talla</h3>
        {UNIT}
      </div>
      <div class="sizes" id="sizeGrid"><div class="loading">Cargando tallas…</div></div>
    </div>

    <div class="result-bar">
      <div class="result-title" id="resultTitle"></div>
      <select class="sort" id="sortSize" aria-label="Ordenar">
        <option value="rel">Destacados</option>
        <option value="asc">Precio: menor a mayor</option>
        <option value="desc">Precio: mayor a menor</option>
        <option value="off">En descuento</option>
      </select>
    </div>
    <div class="chips" id="brandChipsSize" style="margin-bottom:24px"></div>
    <div class="grid" id="sizeResults"></div>
  </div>
</section>''', modal=True)

# ---------------- MODELOS ----------------
page('modelos.html', 'Modelos · Stride Sneakers', 'Todos los modelos de tenis disponibles en Stride Sneakers Matamoros.', f'''<section class="wrap page-head">
  <div class="num">03 — Modelos</div>
  <h1>Todos los<br>modelos</h1>
  <p>Cada modelo por separado, con las tallas en las que lo tenemos. Toca uno para ver fotos y elegir talla.</p>
</section>

<section class="block first">
  <div class="wrap">
    <div class="model-tools">
      <label class="search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9a9aa1" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="q" type="search" placeholder="Buscar modelo: Jordan 1, Samba, Shox…" autocomplete="off">
      </label>
      <select class="sort" id="sortModels" aria-label="Ordenar modelos">
        <option value="rel">Más tallas disponibles</option>
        <option value="asc">Precio: menor a mayor</option>
        <option value="desc">Precio: mayor a menor</option>
        <option value="az">Nombre A–Z</option>
      </select>
    </div>
    <div class="chips" id="brandChipsModels" style="margin-bottom:26px"></div>
    <div class="grid" id="modelGrid"><div class="loading">Cargando modelos…</div></div>
    <div class="more-wrap"><button class="btn btn-ghost" id="moreBtn" style="display:none">Cargar más</button></div>
  </div>
</section>''', modal=True)

# ---------------- GORRAS ----------------
page('gorras.html', 'Gorras · Stride Sneakers', 'Gorras disponibles en Stride Sneakers Matamoros.', '''<section class="wrap page-head">
  <div class="num">04 — Gorras</div>
  <h1>Gorras</h1>
  <p>Toda la colección de gorras. Toca una para verla en grande y pedirla por WhatsApp; te confirmamos precio y disponibilidad.</p>
  <span class="caps-head-tag" id="capsCount"></span>
</section>

<section class="block first">
  <div class="wrap">
    <div class="caps-grid" id="capsGrid"><div class="loading">Cargando gorras…</div></div>
    <div class="more-wrap"><button class="btn btn-ghost" id="capsMore" style="display:none">Ver más gorras</button></div>
  </div>
</section>''', extra='''<div class="modal capbox" id="capModal" aria-hidden="true">
  <div class="shade" data-cclose></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="Gorra">
    <button class="close" data-cclose aria-label="Cerrar"><svg width="16" height="16" viewBox="0 0 24 24" stroke="#fff" stroke-width="2.5"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    <div class="gal"><div class="main-img"><img id="capImg" alt="Gorra"></div>
      <div class="capnav"><button id="capPrev">← Anterior</button><button id="capNext">Siguiente →</button></div></div>
    <div class="det">
      <div class="brand">Gorras</div>
      <h3 id="capTitle">Gorra</h3>
      <div class="price" id="capPrice"><b>Precio por WhatsApp</b></div>
      <div class="stock" id="capNote" style="margin-top:16px">Escríbenos y te confirmamos precio y disponibilidad al momento.</div>
      <a class="btn btn-red" id="capBuy" target="_blank" rel="noopener" style="margin-top:auto">Preguntar por esta gorra →</a>
      <div class="note">Enviamos la foto de la gorra en el mensaje para identificarla.</div>
    </div>
  </div>
</div>''')

# ---------------- CONTACTO ----------------
page('contacto.html', 'Contacto · Stride Sneakers', 'Dirección, WhatsApp y cómo llegar a Stride Sneakers en Matamoros.', f'''<section class="wrap page-head">
  <div class="num">05 — Contacto</div>
  <h1>Visítanos<br>o escríbenos</h1>
  <p>Estamos en Matamoros, Tamaulipas. Pide por WhatsApp o ven a la tienda a probarte tu par.</p>
</section>

<section class="block first">
  <div class="wrap">
    <div class="contact-grid">
      <a class="contact-card" data-wa="Hola Stride 👋" target="_blank" rel="noopener"><small>WhatsApp</small><b>+52 868 349 5264</b><span>Escribir →</span></a>
      <a class="contact-card" data-directions target="_blank" rel="noopener"><small>Dirección</small><b data-address></b><span>Cómo llegar →</span></a>
      <a class="contact-card" href="mailto:sneakersstride@gmail.com"><small>Correo</small><b>sneakersstride@gmail.com</b><span>Enviar correo →</span></a>
    </div>
    <div class="map"><iframe id="mapFrame" title="Mapa de Stride Sneakers en Matamoros" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>
    <div class="hero-actions" style="margin-top:18px">
      <a class="btn btn-red" data-directions target="_blank" rel="noopener">Cómo llegar →</a>
      <a class="btn btn-ghost" data-maps target="_blank" rel="noopener">Abrir en Google Maps</a>
    </div>
    <div class="photos2">
      <div style="background-image:url('img/local-interior.jpg')" role="img" aria-label="Interior de la tienda"></div>
      <div style="background-image:url('img/local-exterior.jpg')" role="img" aria-label="Fachada de la tienda"></div>
    </div>
  </div>
</section>

{ROUTE}''', needs_catalog=False)
