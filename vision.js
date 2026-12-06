/* Stride · reconocimiento de tenis por foto, dentro del navegador (sin servidor, sin costo).
   Usa el modelo CLIP (Xenova/clip-vit-base-patch16, versión ligera q8, ~90 MB): convierte una foto en
   512 números ("huella"); dos fotos del mismo par dan huellas parecidas.
   La primera vez descarga el modelo; después el navegador lo guarda. */
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
const MODEL = 'Xenova/clip-vit-base-patch16';   // probado: el par correcto sale entre las 5 opciones en 10 de 10

let ready = null;
export function loadModel(onProgress) {
  if (!ready) ready = (async () => {
    const T = await import(LIB);
    T.env.allowLocalModels = false;
    const progress = p => { if (onProgress && p && p.status === 'progress' && p.total) onProgress(p.loaded / p.total); };
    const model = await T.CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', progress_callback: progress });
    return { T, model };
  })().catch(e => { ready = null; throw e; });
  return ready;
}

/* Prepara la foto SIN depender del navegador: así el iPhone y la computadora dan EXACTAMENTE los mismos números.
   - Las fotos JPEG se leen con un lector propio (jpeg-js): el lector del iPhone da colores un poquito distintos
     y eso bastaba para cambiar la huella.
   - Se respeta la orientación de la cámara (EXIF), se recorta el cuadrado del centro y se achica a 224×224
     promediando pixeles con un cálculo propio. Al final se normaliza como espera CLIP. */
const SIZE = 224, MEAN = [0.48145466, 0.4578275, 0.40821073], STD = [0.26862954, 0.26130258, 0.27577711];
let jpegLib = null;
const loadJpeg = () => jpegLib || (jpegLib = import('https://cdn.jsdelivr.net/npm/jpeg-js@0.4.4/+esm').then(m => m.default || m));

function exifOrientation(b) {           // lee la etiqueta de orientación del JPEG (1 = normal)
  if (b[0] !== 0xFF || b[1] !== 0xD8) return 1;
  let p = 2;
  while (p + 4 < b.length) {
    if (b[p] !== 0xFF) return 1;
    const m = b[p + 1], len = (b[p + 2] << 8) | b[p + 3];
    if (m === 0xE1 && b[p + 4] === 0x45 && b[p + 5] === 0x78 && b[p + 6] === 0x69 && b[p + 7] === 0x66) {
      const t = p + 10, le = b[t] === 0x49;
      const u16 = o => le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1];
      const u32 = o => le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
      const ifd = t + u32(t + 4), n = u16(ifd);
      for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (u16(e) === 0x0112) return u16(e + 8) || 1; }
      return 1;
    }
    if (m === 0xDA) return 1;
    p += 2 + len;
  }
  return 1;
}

async function decode(file) {           // → { data RGBA, w, h, o (orientación) }
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] === 0xFF && buf[1] === 0xD8) {
    const J = await loadJpeg();
    const img = J.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 1024, maxResolutionInMP: 120 });
    return { data: img.data, w: img.width, h: img.height, o: exifOrientation(buf) };
  }
  // otros formatos (png, webp…): lector del navegador, ya viene derecho
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  return { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, o: 1 };
}

export async function pixels(src) {
  let file = src;
  if (typeof src === 'string') {   // en iPhone, una foto que ya se mostró en la página no se puede leer: se descarga aparte
    const r = await fetch(src + (src.includes('?') ? '&' : '?') + 'v=ai', { mode: 'cors' });
    if (!r.ok) throw new Error('No se pudo descargar la foto');
    file = await r.blob();
  }
  const { data, w, h, o } = await decode(file);
  const rot = o >= 5;                                   // girada 90°: alto y ancho se intercambian
  const dw = rot ? h : w, dh = rot ? w : h;
  const at = (x, y) => {                                // pixel de la foto ya derecha → posición en la original
    let sx, sy;
    switch (o) {
      case 2: sx = w - 1 - x; sy = y; break;          case 3: sx = w - 1 - x; sy = h - 1 - y; break;
      case 4: sx = x; sy = h - 1 - y; break;          case 5: sx = y; sy = x; break;
      case 6: sx = y; sy = h - 1 - x; break;          case 7: sx = w - 1 - y; sy = h - 1 - x; break;
      case 8: sx = w - 1 - y; sy = x; break;          default: sx = x; sy = y;
    }
    return (sy * w + sx) * 4;
  };
  const side = Math.min(dw, dh), ox = (dw - side) / 2, oy = (dh - side) / 2, f = side / SIZE;
  const out = new Float32Array(3 * SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const y0 = oy + y * f, y1 = y0 + f;
    for (let x = 0; x < SIZE; x++) {
      const x0 = ox + x * f, x1 = x0 + f; let r = 0, g = 0, b = 0, wsum = 0;
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0);
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
          const wt = wy * (Math.min(xx + 1, x1) - Math.max(xx, x0)), q = at(xx, yy);
          r += data[q] * wt; g += data[q + 1] * wt; b += data[q + 2] * wt; wsum += wt;
        }
      }
      const i = y * SIZE + x;
      out[i] = (r / wsum / 255 - MEAN[0]) / STD[0];
      out[SIZE * SIZE + i] = (g / wsum / 255 - MEAN[1]) / STD[1];
      out[2 * SIZE * SIZE + i] = (b / wsum / 255 - MEAN[2]) / STD[2];
    }
  }
  return out;
}

/* Huella (512 números, normalizada) de una foto: URL o archivo de la cámara. */
export async function embed(src) { return embedPixels(await pixels(src)); }
export async function embedPixels(data) {
  const { T, model } = await loadModel();
  const { image_embeds } = await model({ pixel_values: new T.Tensor('float32', data, [1, 3, SIZE, SIZE]) });
  const v = Array.from(image_embeds.data);
  const nn = Math.hypot(...v) || 1;
  return v.map(x => x / nn);
}

export const similarity = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
