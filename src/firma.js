// La firma de verdad (assets/firma.webp) se escribe sola: un bolígrafo invisible recorre el trazo original
// (assets/firma.json) y va destapando la imagen. Solo trabaja mientras escribe; después queda quieta.
import datos from '../assets/firma.json';

const PUNTA = 11;      // ancho con el que destapa, en px de la imagen
const DURA = 3.4;      // segundos
const suave = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

const TRAZOS = datos.trazos.map((t) => {
  const largo = [0];
  for (let i = 2; i < t.length; i += 2) largo.push(largo.at(-1) + Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]));
  return { t, largo, total: largo.at(-1) };
});
// Los tres trazos largos, uno detrás de otro; los repasos cortos acompañan y la rayita suelta de arriba remata
const SUELTA = TRAZOS.reduce((m, q, i) => (i > 2 && Math.min(...q.t.filter((_, k) => k % 2)) < Math.min(...TRAZOS[m].t.filter((_, k) => k % 2)) ? i : m), 3);
const TURNOS = TRAZOS.map((_, i) => [[0, 0.42], [0.36, 0.7], [0.66, 0.88]][i] || (i === SUELTA ? [0.9, 1] : [0.3 + 0.05 * i, 0.5 + 0.05 * i]));

export const FIRMA = { w: datos.w, h: datos.h };

export function firmar(cv, img, quieto) {
  const k = cv.width / datos.w, c = cv.getContext('2d'), mascara = document.createElement('canvas'), m = mascara.getContext('2d');
  mascara.width = cv.width; mascara.height = cv.height;
  m.lineCap = m.lineJoin = 'round'; m.lineWidth = PUNTA; m.scale(k, k);
  const entera = () => { c.globalCompositeOperation = 'copy'; c.drawImage(img, 0, 0, cv.width, cv.height); };
  if (quieto) { entera(); return; }
  const van = TRAZOS.map(() => 0), t0 = performance.now();
  const paso = (now) => {
    if (!cv.isConnected) return;
    const u = (now - t0) / 1000 / DURA;
    if (u >= 1) { entera(); return; }
    TRAZOS.forEach(({ t, largo, total }, i) => {
      const [a, b] = TURNOS[i], meta = suave((u - a) / (b - a)) * total;
      if (!meta || van[i] >= largo.length - 1) return;
      m.beginPath(); m.moveTo(t[van[i] * 2], t[van[i] * 2 + 1]);
      while (van[i] < largo.length - 1 && largo[van[i] + 1] <= meta) { van[i]++; m.lineTo(t[van[i] * 2], t[van[i] * 2 + 1]); }
      const j = van[i];
      if (j < largo.length - 1) { const q = (meta - largo[j]) / (largo[j + 1] - largo[j]); m.lineTo(t[j * 2] + (t[j * 2 + 2] - t[j * 2]) * q, t[j * 2 + 1] + (t[j * 2 + 3] - t[j * 2 + 1]) * q); }
      m.stroke();
    });
    c.globalCompositeOperation = 'copy'; c.drawImage(mascara, 0, 0);
    c.globalCompositeOperation = 'source-in'; c.drawImage(img, 0, 0, cv.width, cv.height);
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
