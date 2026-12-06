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
    const [processor, model] = await Promise.all([
      T.AutoProcessor.from_pretrained(MODEL),
      T.CLIPVisionModelWithProjection.from_pretrained(MODEL, { dtype: 'q8', progress_callback: progress })
    ]);
    return { T, processor, model };
  })().catch(e => { ready = null; throw e; });
  return ready;
}

/* Recorta la foto al centro (cuadrado) y la achica: el tenis suele estar al centro. */
async function toBlob(src) {
  // URLs se descargan con fetch: en iPhone, una foto que ya se mostró en la página queda "bloqueada" para leerla.
  let file = src;
  if (typeof src === 'string') {
    const r = await fetch(src + (src.includes('?') ? '&' : '?') + 'v=ai', { mode: 'cors' });
    if (!r.ok) throw new Error('No se pudo descargar la foto');
    file = await r.blob();
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo leer la foto'));
    i.src = url;
  });
  const s = Math.min(img.naturalWidth, img.naturalHeight), size = 336;
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
  URL.revokeObjectURL(url);
  return new Promise(res => c.toBlob(res, 'image/jpeg', .9));
}

/* Huella (512 números, normalizada) de una foto: URL o archivo de la cámara. */
export async function embed(src) {
  const { T, processor, model } = await loadModel();
  const blob = await toBlob(src);
  const image = await T.RawImage.fromBlob(blob);
  const inputs = await processor(image);
  const { image_embeds } = await model(inputs);
  const v = Array.from(image_embeds.data);
  const n = Math.hypot(...v) || 1;
  return v.map(x => x / n);
}

export const similarity = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
