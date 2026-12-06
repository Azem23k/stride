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

/* Prepara la foto SIN depender del navegador para achicarla: así el iPhone y la computadora dan los mismos números.
   1) lee la foto (con su orientación), 2) recorta el cuadrado del centro, 3) la achica a 224×224 promediando
   los pixeles (cálculo propio), 4) la normaliza como espera CLIP. */
const SIZE = 224, MEAN = [0.48145466, 0.4578275, 0.40821073], STD = [0.26862954, 0.26130258, 0.27577711];
export async function pixels(src) {
  let file = src;
  if (typeof src === 'string') {   // en iPhone, una foto que ya se mostró en la página no se puede leer: se descarga aparte
    const r = await fetch(src + (src.includes('?') ? '&' : '?') + 'v=ai', { mode: 'cors' });
    if (!r.ok) throw new Error('No se pudo descargar la foto');
    file = await r.blob();
  }
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(bmp.width, bmp.height);
  const k = Math.min(1, 1024 / side);                       // fotos de cámara: primero a ~1024 (solo pasa con fotos grandes)
  const n = Math.round(side * k);
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' });
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, n, n);
  bmp.close && bmp.close();
  const src8 = g.getImageData(0, 0, n, n).data;
  // promedio por áreas n×n → 224×224 (igual en todos los equipos)
  const out = new Float32Array(3 * SIZE * SIZE), f = n / SIZE;
  for (let y = 0; y < SIZE; y++) {
    const y0 = y * f, y1 = y0 + f;
    for (let x = 0; x < SIZE; x++) {
      const x0 = x * f, x1 = x0 + f; let r = 0, gg = 0, b = 0, w = 0;
      for (let yy = Math.floor(y0); yy < Math.ceil(y1); yy++) {
        const wy = Math.min(yy + 1, y1) - Math.max(yy, y0);
        for (let xx = Math.floor(x0); xx < Math.ceil(x1); xx++) {
          const wt = wy * (Math.min(xx + 1, x1) - Math.max(xx, x0)), o = (yy * n + xx) * 4;
          r += src8[o] * wt; gg += src8[o + 1] * wt; b += src8[o + 2] * wt; w += wt;
        }
      }
      const i = y * SIZE + x;
      out[i] = (r / w / 255 - MEAN[0]) / STD[0];
      out[SIZE * SIZE + i] = (gg / w / 255 - MEAN[1]) / STD[1];
      out[2 * SIZE * SIZE + i] = (b / w / 255 - MEAN[2]) / STD[2];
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
