import { G } from './particles.js';
// Siluetas procedurales (se usan mientras no exista la imagen real en ./assets).
const make = (w, h, fn) => {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  fn(cv.getContext('2d'), w, h);
  return cv;
};
// Aleatorio con semilla: el ramo es siempre el mismo
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/**
 * Texto centrado por su tinta real. Los números de Cormorant son «de estilo antiguo» (el 3, el 4 y el 5 cuelgan de la línea
 * y el 1 y el 2 son bajitos): fiarse de la altura de la letra los cortaba. `aire` = margen alrededor, en alturas de tinta.
 */
export const text = (str, { font = '"Cormorant Garamond"', weight = 700, color = '#fff', italic = false, size = 400, aire = 0.05 } = {}) => {
  const lines = str.split('\n');
  const f = `${italic ? 'italic ' : ''}${weight} ${size}px ${font}, serif`;
  const m = document.createElement('canvas').getContext('2d');
  m.font = f;
  const t = lines.map((l) => m.measureText(l)), alto = size * 0.8;
  const izq = Math.max(...t.map((q) => (q.actualBoundingBoxLeft + q.actualBoundingBoxRight) / 2)); // media anchura de tinta
  const y0 = Math.min(...t.map((q, i) => i * alto - q.actualBoundingBoxAscent)), y1 = Math.max(...t.map((q, i) => i * alto + q.actualBoundingBoxDescent));
  const pad = (y1 - y0) * aire + 4;
  return make(Math.ceil(izq * 2 + pad * 2), Math.ceil(y1 - y0 + pad * 2), (c, w) => {
    c.font = f; c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    lines.forEach((l, i) => c.fillText(l, w / 2 + (t[i].actualBoundingBoxLeft - t[i].actualBoundingBoxRight) / 2, pad - y0 + i * alto));
  });
};

function petals(c, n, len, wid, fill, edge) {
  for (let i = 0; i < n; i++) {
    c.save(); c.rotate((i / n) * Math.PI * 2);
    c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(wid, -len * 0.3, wid * 0.8, -len * 0.8, 0, -len);
    c.bezierCurveTo(-wid * 0.8, -len * 0.8, -wid, -len * 0.3, 0, 0);
    c.fillStyle = fill; c.fill();
    if (edge) { c.strokeStyle = edge; c.lineWidth = 3.5; c.stroke(); }
    c.restore();
  }
}
const grad = (c, r, stops) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };

const FLOWERS = {
  rose(c, r, [a, b, d]) {
    for (let k = 5; k > 0; k--) {
      const q = (r * k) / 5;
      c.save(); c.rotate(k * 0.9);
      for (let i = 0; i < 5; i++) {
        c.save(); c.rotate((i / 5) * Math.PI * 2);
        c.beginPath(); c.ellipse(0, -q * 0.42, q * 0.58, q * 0.56, 0, 0, 7);
        c.fillStyle = [a, b][(k + i) % 2]; c.fill(); c.strokeStyle = d; c.lineWidth = 2.2; c.stroke();
        c.restore();
      }
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, r * 0.13, 0, 7); c.fillStyle = d; c.fill();
  },
  lily(c, r, [a, b, d]) {
    petals(c, 3, r * 1.25, r * 0.5, grad(c, r * 1.2, [d, b, a]), '#fff3ea');
    c.rotate(Math.PI / 3);
    petals(c, 3, r * 1.2, r * 0.46, grad(c, r * 1.2, [d, b, a]), '#fff3ea');
    for (let i = 0; i < 6; i++) { const q = i * 1.05; c.beginPath(); c.arc(Math.cos(q) * r * 0.36, Math.sin(q) * r * 0.36, 3.6, 0, 7); c.fillStyle = '#ff9a3c'; c.fill(); }
  },
  daisy(c, r, [a, , d]) {
    petals(c, 11, r, r * 0.22, a, 'rgba(120,80,60,.5)');
    c.beginPath(); c.arc(0, 0, r * 0.28, 0, 7); c.fillStyle = d; c.fill();
  },
};

export const bouquet = () => make(560, 760, (c) => {
  const R = seeded(4241);
  // tallos y lazo inferior
  for (let i = -5; i <= 5; i++) {
    c.strokeStyle = i % 2 ? '#4c8a4a' : '#2f6b3e'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(280 + i * 5, 560); c.quadraticCurveTo(280 + i * 7, 660, 280 + i * 15, 735 - Math.abs(i) * 6); c.stroke();
  }
  // follaje
  for (let i = 0; i < 46; i++) {
    const a = Math.PI + R() * Math.PI + (R() - 0.5) * 0.5, d = 150 + R() * 95;
    c.save(); c.translate(280 + Math.cos(a) * d * 0.98, 262 + Math.sin(a) * d * 0.92); c.rotate(a + Math.PI / 2 + (R() - 0.5));
    c.beginPath(); c.ellipse(0, 0, 11 + R() * 7, 30 + R() * 14, 0, 0, 7);
    c.fillStyle = ['#2c6e49', '#4f9d62', '#89b36b', '#1f5a45'][(R() * 4) | 0]; c.fill(); c.restore();
  }
  // papel: dos hojas con pliegues
  const paper = (pts, a, b) => {
    const g = c.createLinearGradient(90, 0, 470, 0); g.addColorStop(0, a); g.addColorStop(0.45, b); g.addColorStop(0.6, a); g.addColorStop(1, b);
    c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fillStyle = g; c.fill();
  };
  paper([[52, 262], [110, 300], [280, 380], [450, 300], [508, 262], [430, 420], [306, 590], [254, 590], [130, 420]], '#7a4632', '#b9744f');
  // flores
  const pal = [['#f7a8b8', '#e0607e', '#8c2340'], ['#ffd9b0', '#f0a05a', '#a3491c'], ['#e2555a', '#b32a3c', '#5c1020'], ['#fff0e2', '#f3cfc0', '#e3a13a'], ['#d99ae0', '#a65bb8', '#5b2670']];
  const spots = [[280, 92, 50, 'lily', 0], [176, 128, 46, 'rose', 1], [384, 126, 47, 'rose', 2], [104, 206, 44, 'lily', 2], [456, 208, 44, 'lily', 1], [232, 188, 50, 'rose', 2], [330, 190, 50, 'rose', 0], [164, 262, 50, 'daisy', 3], [398, 264, 50, 'daisy', 3], [280, 278, 58, 'lily', 0], [216, 338, 42, 'rose', 1], [344, 338, 42, 'rose', 4], [280, 24, 24, 'daisy', 3], [96, 134, 22, 'daisy', 4], [462, 136, 22, 'daisy', 4], [222, 62, 25, 'rose', 4], [338, 60, 25, 'rose', 1]];
  for (const [x, y, r, k, p] of spots) { c.save(); c.translate(x, y); c.rotate(R() * 6); FLOWERS[k](c, r, pal[p]); c.restore(); }
  // papel delantero
  paper([[52, 262], [142, 352], [280, 408], [418, 352], [508, 262], [438, 430], [310, 600], [250, 600], [122, 430]], '#c98a63', '#eec39c');
  c.lineWidth = 3;
  for (let i = -4; i <= 4; i++) {
    c.strokeStyle = i % 2 ? 'rgba(110,60,38,.65)' : 'rgba(255,236,214,.8)';
    c.beginPath(); c.moveTo(280 + i * 4, 598); c.lineTo(280 + i * 40, 402 - Math.abs(i) * 13); c.stroke();
  }
  // lazo
  c.fillStyle = '#8e1f3a';
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(280, 592); c.bezierCurveTo(280 + s * 50, 540, 280 + s * 96, 572, 280 + s * 74, 606); c.bezierCurveTo(280 + s * 56, 630, 280 + s * 22, 612, 280, 592); c.fill();
    c.beginPath(); c.moveTo(280, 596); c.lineTo(280 + s * 52, 690); c.lineTo(280 + s * 30, 694); c.lineTo(280 + s * 4, 604); c.fill();
  }
  c.fillStyle = '#d0455f'; c.beginPath(); c.arc(280, 592, 15, 0, 7); c.fill();
});

/**
 * Torre Eiffel trazada barra a barra con sus proporciones reales (en metros, 330 de alto).
 * Las partículas se reparten por las propias barras, así la celosía queda nítida a cualquier tamaño.
 */
export function eiffelPoints(box, max = 4000) {
  const s = Math.min(box.h / 334, box.w / 138);
  const cx = box.x + box.w / 2, base = box.y + box.h - 2;
  const lerp = (tab) => (h) => { for (let i = 1; i < tab.length; i++) if (h <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]], u = (h - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u; } return tab[tab.length - 1][1]; };
  const outer = lerp([[0, 62], [15, 52.5], [30, 44.5], [45, 38], [57, 33.5], [75, 27], [95, 21.5], [115, 17.6], [140, 13.4], [170, 10], [200, 7.7], [235, 5.7], [276, 4.2], [300, 3]]);
  const inner = lerp([[0, 37], [15, 32.5], [30, 28], [45, 23.5], [57, 20], [75, 14.6], [95, 10.4], [115, 7.4], [140, 4.2], [165, 1.6], [182, 0]]);
  const segs = [], fine = []; // fine: solo se dibuja a línea
  const add = (x0, h0, x1, h1, w = 1, br = 1, ch) => segs.push([x0, h0, x1, h1, w, br, ch]);
  const poly = (fn, h0, h1, st, w, br, ch) => { for (let h = h0; h < h1; h += st) { const k = Math.min(h1, h + st); add(fn(h), h, fn(k), k, w, br, ch); } };
  const panels = [0, 13, 25, 36, 46, 55, 62, 73, 84, 94, 104, 113, 120, 131, 142, 153, 164, 175, 186, 197, 208, 219, 230, 241, 252, 263, 274];
  for (const d of [-1, 1]) {
    poly((h) => d * outer(h), 0, 276, 6, 1.6, 1.12);
    poly((h) => d * (outer(h) - 1.7 * Math.min(1, outer(h) / 9)), 0, 276, 6, 0.6, 0.95);
    poly((h) => d * inner(h), 0, 182, 6, 1.3, 1);
    for (let i = 0; i < panels.length - 1; i++) {
      const a = panels[i], b = panels[i + 1];
      if (a === 55 || a === 113) continue;
      const full = a >= 182, ia = full ? -outer(a) : inner(a), ib = full ? -outer(b) : inner(b);
      if (full && d < 0) continue;
      add(d * ia, a, d * outer(b), b, 0.8, 0.74); add(d * outer(a), a, d * ib, b, 0.8, 0.74);
      if (!full) add(d * inner(a), a, d * outer(a), a, 0.7, 0.85, '+');
      // Celosía secundaria: cada panel se subdivide en aspas pequeñas, travesaños y un montante central
      const m = full ? 2 : a < 57 ? 4 : 3, cols = full ? 2 : a < 57 ? 3 : 2;
      for (let q = 0; q < m; q++) {
        const h0 = a + ((b - a) * q) / m, h1 = a + ((b - a) * (q + 1)) / m;
        const X = (h, k) => { const i0 = full ? -outer(h) : inner(h); return d * (i0 + (outer(h) - i0) * k); };
        for (let k = 0; k < cols; k++) { fine.push([X(h0, k / cols), h0, X(h1, (k + 1) / cols), h1]); fine.push([X(h0, (k + 1) / cols), h0, X(h1, k / cols), h1]); }
        fine.push([X(h0, 0), h0, X(h0, 1), h0]);
        for (let k = 1; k < cols; k++) fine.push([X(h0, k / cols), h0, X(h1, k / cols), h1]);
      }
    }
    // zócalo de piedra escalonado bajo cada pata
    for (const [h, k] of [[0, 4], [2, 3.4], [4, 2.4]]) add(d * (inner(h) - k), h, d * (outer(h) + k), h, 1, 1.05, '#');
    for (const k of [0, 1]) add(d * (k ? outer(0) + 4 : inner(0) - 4), 0, d * (k ? outer(4) + 2.4 : inner(4) - 2.4), 4, 1, 1);
    // ménsulas que sujetan las dos plataformas
    for (const [h0, h1, half] of [[49, 55, 38.5], [108.5, 113.5, 21.5]]) add(d * outer(h0), h0, d * half, h1, 1, 1.05);
  }
  // gran arco inferior: doble nervio con montantes
  const A = (r, k) => { const t = Math.PI * k; return [Math.cos(t) * (34.5 - r), 9 + Math.sin(t) * (40 - r)]; };
  for (let i = 0; i < 36; i++) for (const r of [0, 4]) { const p = A(r, i / 36), q = A(r, (i + 1) / 36); add(p[0], p[1], q[0], q[1], r ? 1.1 : 1.5, r ? 0.95 : 1.15, '+'); }
  for (let i = 0; i <= 28; i++) { const p = A(0, i / 28), q = A(4, i / 28); add(p[0], p[1], q[0], q[1], 0.7, 0.8); }
  // enjutas: del arco a la viga, y vigas de celosía que cosen las patas bajo cada plataforma
  for (let x = -21; x <= 21; x += 3) { const h = 9 + Math.sqrt(1 - (x / 34.5) ** 2) * 40; if (h < 49.6) { fine.push([x, h, x, 50]); if (x < 21) fine.push([x, h, x + 3, 50], [x + 3, h, x, 50]); } }
  const girder = (h0, h1, half, n) => {
    add(-half, h0, half, h0, 1, 1.05, '+'); add(-half, h1, half, h1, 1, 1.05, '+');
    for (let i = 0; i < n; i++) { const a = -half + (2 * half * i) / n, b = a + (2 * half) / n; fine.push([a, h0, b, h1], [b, h0, a, h1], [a, h0, a, h1]); }
  };
  girder(50, 55, 35, 22); girder(108.6, 113.5, 18.4, 14);
  girder(193, 196, 9.2, 5); // rellano intermedio
  add(0, 120, 0, 182, 0.5, 0.7, '|'); for (const d of [-1, 1]) fine.push([d * 1.1, 120, d * 1.1, 274]); // hueco del ascensor
  for (let h = 126; h < 272; h += 6) fine.push([-1.1, h, 1.1, h]);
  // las tres plataformas
  const deck = (h0, hs, half, tick) => { for (const h of hs) add(-half, h0 + h, half, h0 + h, 1.5, 1.2, '#'); for (let x = -half; x <= half + 0.01; x += tick) add(x, h0, x, h0 + hs[hs.length - 1], 0.6, 0.9); };
  deck(55, [0, 3, 6.4], 38.5, 3.2);
  deck(113.5, [0, 2.6, 5.6], 21.5, 2.7);
  deck(274, [0, 3, 6], 7.4, 2.4);
  // galerías: arcadas de la primera planta, barandillas y pabellones
  const arcade = (h, half, r, up) => { for (let x = -half + r; x <= half - r + 0.01; x += r * 2) for (let i = 0; i < 6; i++) { const a = (Math.PI * i) / 6, b = (Math.PI * (i + 1)) / 6; fine.push([x + Math.cos(a) * r, h + Math.sin(a) * up, x + Math.cos(b) * r, h + Math.sin(b) * up]); } };
  arcade(55.6, 38.5, 1.6, 2.2); arcade(114, 21.5, 1.35, 1.9);
  for (const [h, half, st] of [[61.4, 38.5, 1.7], [119.1, 21.5, 1.4], [280, 7.4, 1]]) { fine.push([-half, h + 2, half, h + 2]); for (let x = -half; x <= half + 0.01; x += st) fine.push([x, h, x, h + 2]); }
  for (const d of [-1, 1]) { fine.push([d * 21, 61.4, d * 19.6, 66.5], [d * 5, 61.4, d * 5, 66.5], [d * 19.6, 66.5, d * 5, 66.5]); for (let x = 8; x < 20; x += 3) fine.push([d * x, 61.4, d * x, 66.5]); }
  fine.push([-4.4, 119, -4.4, 124], [4.4, 119, 4.4, 124], [-4.4, 124, 4.4, 124]);
  // cabina, cúpula y antena
  for (const d of [-1, 1]) { add(d * 4.2, 280, d * 3.6, 292, 1.5, 1.2); add(d * 3.6, 292, 0, 300, 1.5, 1.2); }
  add(-4, 286, 4, 286, 1.3, 1.1, '#'); add(-3.6, 292, 3.6, 292, 1.3, 1.1, '#');
  add(0, 300, 0, 331, 2.2, 1.3, '|');
  for (const [h, w] of [[303, 2.4], [307, 1.9], [312, 1.6], [318, 1.2]]) fine.push([-w, h, w, h], [-w, h, -w * 0.7, h + 3], [w, h, w * 0.7, h + 3]);
  for (const d of [-1, 1]) fine.push([d * 2.2, 280, d * 2.2, 292], [d * 0.9, 300, d * 0.6, 322]);
  for (let i = 0; i < 8; i++) { const a = (Math.PI * i) / 8, b = (Math.PI * (i + 1)) / 8; fine.push([Math.cos(a) * 3.6, 292 + Math.sin(a) * 6.4, Math.cos(b) * 3.6, 292 + Math.sin(b) * 6.4]); }
  // La misma torre a línea fina, para dar nitidez debajo de las partículas
  const pr = Math.min(devicePixelRatio || 1, 2), W = Math.ceil(134 * s), T = Math.ceil(334 * s);
  const cv = make(W * pr, T * pr, (c) => {
    c.setTransform(s * pr, 0, 0, -s * pr, (W / 2) * pr, T * pr);
    c.lineCap = 'round';
    // Cuerpo: la luz de dentro de la estructura, para que la torre se lea maciza y no como un alambre
    const lit = c.createLinearGradient(0, 0, 0, 300); lit.addColorStop(0, 'rgba(255,140,44,.42)'); lit.addColorStop(0.2, 'rgba(240,136,48,.26)'); lit.addColorStop(0.36, 'rgba(255,170,74,.32)'); lit.addColorStop(1, 'rgba(255,206,120,.34)');
    c.fillStyle = lit;
    for (const d of [-1, 1]) { c.beginPath(); for (let h = 0; h <= 276; h += 4) c.lineTo(d * outer(h), h); for (let h = 276; h >= 0; h -= 4) c.lineTo(d * inner(Math.min(h, 182)), h); c.fill(); }
    c.fillStyle = 'rgba(255,190,96,.5)'; for (const [h, t, half] of [[55, 6.4, 38.5], [113.5, 5.6, 21.5], [274, 6, 7.4], [50, 5, 35], [108.6, 4.9, 18.4], [0, 4, 0]]) if (half) c.fillRect(-half, h, half * 2, t);
    c.fillStyle = '#ffe9b0'; for (let x = -36.9; x < 38; x += 3.2) c.fillRect(x - 0.7, 58.4, 1.4, 2); for (let x = -20.1; x < 21; x += 2.7) c.fillRect(x - 0.6, 116.4, 1.2, 1.7);
    c.beginPath(); c.moveTo(-3.6, 292); c.quadraticCurveTo(-3.4, 298.4, 0, 300); c.quadraticCurveTo(3.4, 298.4, 3.6, 292); c.fillRect(-3.4, 281, 6.8, 4); c.fill();
    c.fillStyle = 'rgba(196,140,84,.6)'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 33, 0); c.lineTo(d * 66, 0); c.lineTo(d * (outer(4) + 2.4), 4); c.lineTo(d * (inner(4) - 2.4), 4); c.fill(); }
    const run = (list, w, a) => { c.globalAlpha = a; c.lineWidth = w / s; c.beginPath(); for (const [x0, h0, x1, h1] of list) { c.moveTo(x0, h0); c.lineTo(x1, h1); } c.stroke(); };
    c.strokeStyle = '#e9b45a'; run(fine, 0.55, 0.62);
    c.strokeStyle = '#f7cd7c'; run(segs.filter((q) => q[4] < 1), 0.7, 0.75); run(segs.filter((q) => q[4] >= 1), 1.1, 0.95);
  });
  const len = ([a, b, c, d]) => Math.hypot(c - a, d - b);
  const step = segs.reduce((t, q) => t + len(q) * q[4], 0) / max;
  const size = Math.min(6, Math.max(3.9, 2.8 + step * s * 1.05));
  const points = [];
  let carry = 0;
  for (const q of segs) {
    const [x0, h0, x1, h1, w, br, ch] = q, L = len(q), d = step / w;
    const flat = Math.abs(h1 - h0) < Math.abs(x1 - x0) * 0.4, tall = Math.abs(x1 - x0) < Math.abs(h1 - h0) * 0.45;
    const g = G[ch || (flat ? '+' : tall ? '|' : ':')];
    let k = carry;
    for (; k < L; k += d) {
      const u = k / L, h = h0 + (h1 - h0) * u, v = h / 330;
      points.push({ x: cx + (x0 + (x1 - x0) * u) * s, y: base - h * s, r: Math.min(255, (222 + 40 * v) * br), g: Math.min(255, (146 + 74 * v) * br), b: Math.min(255, (52 + 78 * v) * br), ch: g, s: w < 1 ? size * 0.86 : size, a: w < 1 ? 0.62 : 0.9 });
    }
    carry = (k - L) * 0.999;
  }
  return { points, top: { x: cx, y: base - 299 * s }, lines: { cv, x: cx - W / 2, y: base - T, w: W, h: T } };
}

export const train = () => make(640, 330, (c) => {
  c.fillStyle = '#e9e9e4'; c.beginPath(); c.moveTo(20, 230); c.quadraticCurveTo(50, 60, 190, 60); c.lineTo(620, 60); c.lineTo(620, 250); c.lineTo(30, 250); c.fill();
  c.fillStyle = '#35517a'; c.beginPath(); c.moveTo(48, 170); c.quadraticCurveTo(80, 82, 170, 82); c.lineTo(170, 170); c.fill();
  for (let i = 0; i < 5; i++) c.fillRect(200 + i * 84, 90, 62, 66);
  c.fillStyle = '#e0682a'; c.fillRect(20, 200, 600, 16);
  c.fillStyle = '#8b8f98'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(90 + i * 94, 268, 22, 0, 7); c.fill(); }
});

/** Silueta misteriosa: la forma en negro con contorno y halo de neón. Se pinta una vez; en pantalla es una imagen fija. */
export const silueta = (img, color) => {
  if (!img) return null;
  const w = 480, h = Math.round((w * img.naturalHeight) / img.naturalWidth), m = 0.16, W = Math.round(w * (1 + m * 2)), H = Math.round(h * (1 + m * 2)), x = (W - w) / 2, y = (H - h) / 2;
  const tint = (col) => make(w, h, (c) => { c.drawImage(img, 0, 0, w, h); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, w, h); });
  const neon = tint(color), dark = tint('#040703');
  return make(W, H, (c) => {
    for (const [r, a, n] of [[34, 0.028, 40], [20, 0.04, 32], [10, 0.06, 28], [3, 0.8, 24]]) {
      c.globalAlpha = a;
      for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; c.drawImage(neon, x + Math.cos(t) * r, y + Math.sin(t) * r); }
    }
    c.globalAlpha = 1; c.drawImage(dark, x, y);
    // reflejo mínimo para que se intuya volumen, no contenido
    const g = c.createLinearGradient(x, y, x + w * 0.6, y + h); g.addColorStop(0, 'rgba(139,224,78,.22)'); g.addColorStop(0.45, 'rgba(139,224,78,0)');
    c.globalCompositeOperation = 'source-atop'; c.beginPath(); c.rect(x + 3, y + 3, w - 6, h - 6); c.fillStyle = g; c.fill();
  });
};

/** Monograma vertical (Y, S y L entrelazadas), trazado a mano sobre el herraje del bolso. Coordenadas: 320 x 680. */
export const monograma = () => make(640, 1360, (c) => {
  c.scale(2, 2); c.translate(-142, -278);
  const g = c.createLinearGradient(150, 280, 420, 950); g.addColorStop(0, '#fff0c4'); g.addColorStop(0.35, '#f0c26a'); g.addColorStop(0.62, '#ffe3a0'); g.addColorStop(1, '#c98f3a');
  c.fillStyle = g;
  const f = (d) => c.fill(new Path2D(d));
  const corta = (d, w = 7) => { c.save(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = w; c.stroke(new Path2D(d)); c.restore(); };
  // L: asta y pie
  f('M325 528 L361 528 L268 912 C300 914 340 912 372 906 C400 900 424 898 452 900 L436 938 L229 938 Z');
  // S: remate fino arriba, cuerpo grueso en diagonal y cola que se abre
  const S = 'M411 470 C396 432 360 409 316 409 C250 409 197 456 197 517 C197 566 226 592 268 622 C312 654 348 682 348 738 C348 788 318 815 272 817 C226 819 184 800 167 762 L150 794 C172 826 222 842 276 838 C334 833 374 796 374 738 C374 676 332 644 288 612 C250 584 222 560 222 514 C222 466 262 432 312 431 C352 430 380 446 396 480 Z';
  corta(S, 9); f(S);
  // Y: brazo grueso, brazo fino y asta
  const Y = 'M208 290 L240 288 L303 474 L438 292 L456 304 L312 508 L266 702 L228 702 L276 484 Z';
  corta(Y, 9); f(Y);
});
