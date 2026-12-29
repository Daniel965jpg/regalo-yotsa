// Todo suena por WebAudio: arranque exacto, bucles limpios y analizador para el visualizador.
let ctx, master, analyser, bins;
let current = null;
let token = 0;
const cache = new Map();
const marcas = new Map(); // por dónde iba cada canción al pararla
export let muted = false;

/** Llamar siempre desde un toque: iOS solo desbloquea el audio dentro de un gesto. */
export function unlock() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* iOS < 17 */ }
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.72;
    bins = new Uint8Array(analyser.frequencyBinCount);
    master.gain.value = muted ? 0 : 1;
    analyser.connect(master).connect(ctx.destination);
    const s = ctx.createBufferSource();
    s.buffer = ctx.createBuffer(1, 1, 22050);
    s.connect(ctx.destination);
    s.start();
  }
  if (ctx.state !== 'running') ctx.resume();
}

let offline;
const decoder = () => {
  if (ctx) return ctx;
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return (offline ??= O ? new O(2, 1, 44100) : null);
};

/** Descarga y decodifica. Funciona antes del primer toque: decodificar no necesita permiso, sonar sí. */
export function preload(url) {
  if (!url || !decoder()) return Promise.resolve(null);
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((ok, ko) => decoder().decodeAudioData(b, ok, ko)))
      .catch(() => { cache.delete(url); return null; }));
  }
  return cache.get(url);
}

/** `bucle`: [vuelta, salida] en segundos para repetir sin costura · `sigue`: retoma por donde iba. */
export async function play(url, { loop = true, onend, bucle, sigue } = {}) {
  unlock();
  stop();
  const my = ++token;
  const buf = await preload(url);
  if (!buf || my !== token) return null;
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.loop = loop;
  const vuelta = loop && bucle && bucle[1] < buf.duration ? bucle : null, desde = sigue ? marcas.get(url) || 0 : 0;
  if (vuelta) [src.loopStart, src.loopEnd] = vuelta;
  src.connect(gain).connect(analyser);
  src.start(0, desde);
  if (desde) { gain.gain.setValueAtTime(0, ctx.currentTime); gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.4); }
  current = { src, gain, url, t0: ctx.currentTime - desde, dur: buf.duration, vuelta };
  src.onended = () => { src.disconnect(); gain.disconnect(); if (current?.src === src) { current = null; onend?.(); } };
  return current;
}

export function stop(fade = 0.35) {
  token++;
  if (!current) return;
  const { src, gain, url } = current;
  marcas.set(url, time());
  current = null;
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setValueAtTime(1, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + fade);
  src.stop(ctx.currentTime + fade);
}

export const olvida = () => marcas.clear();
export const playing = () => current?.url ?? null;
/** Segundo exacto que se está OYENDO: descuenta la latencia de salida (altavoz, Bluetooth). */
export function time() {
  if (!current) return null;
  const lag = Math.min(0.35, ctx.outputLatency || ctx.baseLatency || 0);
  const t = Math.max(0, ctx.currentTime - current.t0 - lag), v = current.vuelta;
  return v ? (t < v[1] ? t : v[0] + ((t - v[0]) % (v[1] - v[0]))) : t % current.dur;
}

export function spectrum() {
  if (!current) return { bins: null, energy: 0 };
  analyser.getByteFrequencyData(bins);
  let e = 0;
  for (let i = 1; i < 6; i++) e += bins[i];
  return { bins, energy: Math.pow(e / 5 / 255, 2) };
}

export function setMuted(m) {
  muted = m;
  if (ctx) master.gain.linearRampToValueAtTime(m ? 0 : 1, ctx.currentTime + 0.1);
}

document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});
