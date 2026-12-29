// Show nocturno sobre un castillo de cuento, 100 % procedural.
// El castillo se pinta una vez por paleta durante la precarga (con su propio mapping proyectado encima).
// En el bucle solo hay drawImage: fundidos entre paletas, tiras más claras para las ondas de luz y sprites.
import { Show } from './show.js';
const { sin, cos, min, max, abs, random, PI, exp } = Math;
const TAU = PI * 2;
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const W = 400, H = 548, RES = 2;      // espacio de dibujo y resolución de los sprites
const HOLD = 4.6, FADE = 2.2, CYCLE = HOLD + FADE; // segundos por paleta
const ARC_EVERY = 43.5, ARC_TIME = 2.1; // el cometa cruza al abrir el show y se repite con cada vuelta de los drones

const make = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return cv; };
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// Materiales reales del castillo de París: muros rosas, tejados azul turquesa, piedra gris malva, agujas y estatuas doradas.
// Cada paleta es la misma arquitectura con otra iluminación; `mix` es cuánto se nota lo proyectado encima.
const PALETTES = [
  { wall: ['#8a3a68', '#ffabc4', '#6a2a58'], roof: ['#0a4a80', '#48dcec', '#06305c'], stone: ['#4c4674', '#b9aede', '#37305c'], gold: ['#8a5410', '#ffe08a', '#6a3c08'], trim: '#fff0dc', glow: '#ffe9a6', beam: [120, 190, 255], pattern: 'estrellas', mix: 0.5 },
  { wall: ['#8c1f62', '#ff8cc6', '#64144e'], roof: ['#1a3f96', '#7cc4ff', '#0f2768'], stone: ['#5a2a6e', '#e09ade', '#3e1a54'], gold: ['#8a4a20', '#ffd9a0', '#66300e'], trim: '#ffe6f2', glow: '#fff0c0', beam: [255, 110, 180], pattern: 'corazones', mix: 0.42 },
  { wall: ['#4a2590', '#c08cff', '#341870'], roof: ['#077a92', '#66f4f0', '#04506a'], stone: ['#2a2f7c', '#8fa4f4', '#1c2058'], gold: ['#70509a', '#f0dcff', '#4c3478'], trim: '#e6f6ff', glow: '#c9fbff', beam: [170, 110, 255], pattern: 'hielo', mix: 0.42 },
  { wall: ['#8e3658', '#ffb0a8', '#6a2444'], roof: ['#0c5c7c', '#5ee0d2', '#083e58'], stone: ['#6e4a3c', '#f2c890', '#4e3028'], gold: ['#9a6008', '#fff0a8', '#704200'], trim: '#fff6d6', glow: '#ffffff', beam: [255, 200, 110], pattern: 'filigrana', mix: 0.4 },
];

/* ---------- Piezas del castillo ---------- */
const across = (c, x, h, [a, b, d]) => { const g = c.createLinearGradient(x - h, 0, x + h, 0); g.addColorStop(0, a); g.addColorStop(0.36, b); g.addColorStop(1, d); return g; };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };

/** Remate dorado: bola, figurita y aguja, como las estatuas de sus torres. */
function finial(c, P, x, y, k = 1) {
  c.fillStyle = P.gold[1]; c.strokeStyle = P.gold[1]; c.lineWidth = 1.2 * k; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x, y - 15 * k); c.stroke();
  c.beginPath(); c.ellipse(x, y - 2 * k, 2.6 * k, 2 * k, 0, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(x - 2.4 * k, y - 4 * k); c.lineTo(x, y - 12 * k); c.lineTo(x + 2.4 * k, y - 4 * k); c.fill();
  c.beginPath(); c.arc(x, y - 12.4 * k, 1.5 * k, 0, TAU); c.fill();
  c.lineWidth = 0.9 * k; c.beginPath(); c.moveTo(x - 3.6 * k, y - 12.6 * k); c.lineTo(x, y - 9 * k); c.lineTo(x + 4.2 * k, y - 14 * k); c.stroke();
}

/** Tejado cónico de lados cóncavos con tejas. y = alero. */
function cone(c, P, x, w, y, h, { mat = 'roof', k = 1, statue = true } = {}) {
  const R = w / 2, m = P[mat];
  c.fillStyle = across(c, x, R, m);
  c.beginPath(); c.moveTo(x - R, y); c.quadraticCurveTo(x - R * 0.36, y - h * 0.36, x - 0.7, y - h); c.lineTo(x + 0.7, y - h); c.quadraticCurveTo(x + R * 0.36, y - h * 0.36, x + R, y); c.quadraticCurveTo(x, y + w * 0.09, x - R, y); c.fill();
  c.save(); c.clip(); c.strokeStyle = 'rgba(0,10,40,.3)'; c.lineWidth = 0.7;
  for (let q = 4; q < h; q += 4.4) { c.beginPath(); c.moveTo(x - R, y - q); c.quadraticCurveTo(x, y - q + w * 0.1, x + R, y - q); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,.22)'; for (const v of [-0.5, -0.16, 0.24]) { c.beginPath(); c.moveTo(x + R * v, y); c.quadraticCurveTo(x + R * v * 0.36, y - h * 0.36, x, y - h); c.stroke(); }
  c.restore();
  c.strokeStyle = P.gold[1]; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x - R, y); c.quadraticCurveTo(x, y + w * 0.09, x + R, y); c.stroke();
  if (statue) finial(c, P, x, y - h, k);
}

function windows(c, P, list, r = 2.2) {
  for (const [x, y] of list) {
    c.beginPath(); c.moveTo(x - r, y + r * 2.6); c.lineTo(x - r, y); c.quadraticCurveTo(x - r, y - r * 1.2, x, y - r * 1.9); c.quadraticCurveTo(x + r, y - r * 1.2, x + r, y); c.lineTo(x + r, y + r * 2.6); c.closePath();
    c.strokeStyle = P.trim; c.lineWidth = 1.5; c.stroke(); c.fillStyle = P.glow; c.fill();
  }
}

/** Fuste cilíndrico. La piedra lleva sillares al tresbolillo; el rosa, aristas verticales finas. */
function drum(c, P, x, w, y0, y1, mat = 'wall') {
  const h = w / 2;
  c.fillStyle = across(c, x, h, P[mat]); c.fillRect(x - h, y0, w, y1 - y0);
  c.lineWidth = 0.6;
  if (mat === 'stone') {
    c.strokeStyle = 'rgba(16,8,40,.34)'; c.beginPath();
    for (let y = y0 + 5, r = 0; y < y1; y += 5.4, r++) {
      c.moveTo(x - h, y); c.lineTo(x + h, y);
      for (let q = x - h + (r % 2 ? 4 : 8); q < x + h; q += 8.4) { c.moveTo(q, y); c.lineTo(q, y - 5.4); }
    }
    c.stroke();
  } else { c.strokeStyle = 'rgba(80,10,60,.2)'; c.beginPath(); for (let q = x - h + 4; q < x + h; q += 5) { c.moveTo(q, y0); c.lineTo(q, y1); } c.stroke(); }
}

/** Corona volada: ménsulas que se abren y almenas encima. y = borde superior. */
function crown(c, P, x, w0, w1, y, h, mat = 'stone', merlons = true) {
  const a = w0 / 2, b = w1 / 2;
  c.fillStyle = across(c, x, b, P[mat]);
  c.beginPath(); c.moveTo(x - a, y + h); c.quadraticCurveTo(x - a, y + h * 0.62, x - b, y + h * 0.5); c.lineTo(x - b, y); c.lineTo(x + b, y); c.lineTo(x + b, y + h * 0.5); c.quadraticCurveTo(x + a, y + h * 0.62, x + a, y + h); c.fill();
  c.strokeStyle = 'rgba(16,6,40,.42)'; c.lineWidth = 1; // arquillos ciegos
  for (let i = 0, n = max(4, Math.round(w1 / 7)); i < n; i++) { const r = b / n, q = x - b + r * (2 * i + 1); c.beginPath(); c.arc(q, y + h * 0.62, r * 0.74, PI, 0); c.stroke(); }
  if (merlons) for (let i = 0, n = max(4, Math.round(w1 / 9)); i < n; i++) c.fillRect(x - b + (i * w1) / n + 0.6, y - 4.6, (w1 / n) * 0.6, 5);
  c.strokeStyle = P.trim; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x - b, y + 0.6); c.lineTo(x + b, y + 0.6); c.moveTo(x - b, y + h * 0.5); c.lineTo(x + b, y + h * 0.5); c.stroke();
}

/** Torrecilla rosa completa. */
function turret(c, P, x, w, y, h, base, { mat = 'roof', over = 1.5, win = 2, k = 0.8 } = {}) {
  drum(c, P, x, w, y, base);
  windows(c, P, Array.from({ length: win }, (_, i) => [x - w * 0.06, y + 15 + i * 25]).filter(([, q]) => q < base - 8), max(1.5, w * 0.09));
  crown(c, P, x, w, w * 1.24, y - 1, 9, 'wall', false);
  cone(c, P, x, w * over, y, h, { mat, k });
}

/** Tejado a cuatro aguas (trapecio cóncavo) con crestería dorada. */
function hip(c, P, x0, x1, X0, X1, top, y, mat = 'roof') {
  c.fillStyle = across(c, (X0 + X1) / 2, (X1 - X0) / 2, P[mat]);
  c.beginPath(); c.moveTo(X0, y); c.quadraticCurveTo(x0 - (x0 - X0) * 0.2, y - (y - top) * 0.4, x0, top); c.lineTo(x1, top); c.quadraticCurveTo(x1 + (X1 - x1) * 0.2, y - (y - top) * 0.4, X1, y); c.closePath(); c.fill();
  c.save(); c.clip(); c.lineWidth = 0.8; c.strokeStyle = 'rgba(0,14,50,.32)'; // escamas
  for (let q = top + 4, r = 0; q < y + 4; q += 4.6, r++) for (let x = X0 + (r % 2 ? 3 : 0); x < X1; x += 6) { c.beginPath(); c.arc(x, q - 3, 3, 0, PI); c.stroke(); }
  c.restore();
  c.strokeStyle = P.gold[1]; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 - 1, top); c.lineTo(x1 + 1, top); c.moveTo(X0, y); c.lineTo(X1, y); c.stroke();
  c.fillStyle = P.gold[1]; for (let x = x0; x <= x1; x += 4) { c.beginPath(); c.moveTo(x - 1.6, top); c.lineTo(x, top - 5); c.lineTo(x + 1.6, top); c.fill(); }
}

function rampart(c, P, x0, x1, y, base) {
  drum(c, P, (x0 + x1) / 2, x1 - x0, y, base, 'stone');
  c.fillStyle = P.stone[1]; for (let x = x0; x < x1 - 3; x += 8.6) c.fillRect(x, y - 5, 5.4, 5.6);
  c.strokeStyle = P.trim; c.globalAlpha = 0.75; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y + 5); c.lineTo(x1, y + 5); c.stroke(); c.globalAlpha = 1;
}

const heartPath = (c, x, y, s) => { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.2, x - s * 0.8, y - s * 1.3, x, y - s * 0.4); c.bezierCurveTo(x + s * 0.8, y - s * 1.3, x + s * 1.7, y - s * 0.2, x, y + s * 0.9); };

/** Torre alta: cuerpo con columnillas, gran balcón calado, cuello estrecho y remate con reloj y garita colgada. */
function keep(c, P) {
  const x = 205;
  drum(c, P, x, 58, 214, 372);
  c.strokeStyle = P.trim; c.lineWidth = 1.7; c.globalAlpha = 0.7; c.beginPath(); for (const d of [-20, -7, 7, 20]) { c.moveTo(x + d, 218); c.lineTo(x + d, 350); } c.stroke(); c.globalAlpha = 1;
  windows(c, P, [[x - 13.5, 240], [x + 13.5, 262], [x, 292]], 2.6);
  // cuello
  drum(c, P, x, 33, 112, 190); windows(c, P, [[x - 5, 142], [x + 6, 160]], 2.1);
  // balcón calado, en crema
  crown(c, { ...P, wall: [P.wall[1], P.trim, P.wall[0]] }, x, 58, 82, 182, 36, 'wall', false);
  c.strokeStyle = P.wall[0]; c.lineWidth = 1.1;
  for (let q = -36; q <= 36; q += 9) { c.beginPath(); c.arc(x + q, 190, 3.6, 0, TAU); c.stroke(); }
  c.fillStyle = P.gold[1]; for (let q = -38; q <= 38; q += 9.5) { c.beginPath(); c.arc(x + q, 179, 2, 0, TAU); c.fill(); }
  // garita colgada a la derecha
  c.fillStyle = across(c, x + 25, 7, P.wall); c.beginPath(); c.moveTo(x + 18, 78); c.lineTo(x + 32, 78); c.lineTo(x + 32, 124); c.quadraticCurveTo(x + 31, 134, x + 25, 140); c.quadraticCurveTo(x + 18, 134, x + 18, 124); c.fill();
  windows(c, P, [[x + 26, 112]], 1.6);
  cone(c, P, x + 25, 17, 80, 24, { mat: 'gold', k: 0.9 });
  // cámara superior y tejado
  crown(c, P, x, 33, 44, 92, 24, 'wall', false);
  cone(c, P, x, 54, 93, 66, { k: 1.05 });
  c.strokeStyle = P.gold[1]; c.lineWidth = 1.3; // filigrana dorada en la aguja
  for (const [q, r] of [[74, 10], [62, 7], [51, 5]]) { c.beginPath(); c.moveTo(x - r, q + 3); c.quadraticCurveTo(x - r * 0.5, q - 6, x, q); c.quadraticCurveTo(x + r * 0.5, q - 6, x + r, q + 3); c.stroke(); }
  c.fillStyle = P.roof[0]; c.strokeStyle = P.trim; c.lineWidth = 2; c.beginPath(); c.ellipse(x - 1, 90, 7, 9, 0, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = P.gold[1]; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 1, 84.5); c.lineTo(x - 1, 90); c.lineTo(x + 2.4, 92.5); c.stroke();
}

function castle(c, P) {
  const T = (...a) => turret(c, P, ...a);
  // roca del foso, a la izquierda
  poly(c, [[14, 514], [20, 448], [34, 436], [40, 396], [62, 384], [72, 372], [118, 366], [150, 514]]);
  const g = c.createLinearGradient(0, 366, 0, 514); g.addColorStop(0, P.stone[1]); g.addColorStop(0.35, P.stone[0]); g.addColorStop(1, P.stone[2]); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(10,4,30,.45)'; c.lineWidth = 1.4; c.beginPath(); for (const [x, y] of [[28, 446], [46, 402], [58, 420], [70, 388], [86, 392]]) { c.moveTo(x, y); c.lineTo(x - 5, y + 30); c.lineTo(x + 2, y + 58); c.lineTo(x - 4, 512); } c.stroke();
  // fondo: agujas a distinta altura, ninguna simétrica
  T(172, 15, 176, 34, 260, { win: 1, k: 0.7 });
  T(146, 23, 214, 78, 330, { mat: 'gold', k: 1.05 });
  T(66, 18, 330, 32, 400, { win: 1, k: 0.75 });
  T(113, 27, 250, 58, 380, { k: 1 });
  drum(c, P, 118, 60, 300, 392); crown(c, P, 118, 60, 68, 296, 16, 'wall'); windows(c, P, [[101, 330], [118, 330], [135, 330]], 2.8);
  T(244, 21, 262, 58, 372, { mat: 'gold', k: 0.9 });
  T(272, 27, 278, 62, 392, { k: 1.05 });
  T(304, 18, 354, 72, 440, { win: 1, k: 1 });
  keep(c, P);
  // palacio central
  drum(c, P, 205, 142, 334, 420);
  hip(c, P, 236, 290, 224, 308, 332, 374); windows(c, P, [[250, 390], [268, 390], [286, 390]], 2.6);
  drum(c, P, 163, 62, 306, 380); windows(c, P, [[146, 326], [163, 326], [180, 326]], 3.2);
  hip(c, P, 152, 174, 128, 198, 248, 308); finial(c, P, 163, 244, 1);
  // frontón dorado con escudo
  drum(c, P, 190, 92, 366, 424);
  hip(c, P, 178, 202, 136, 244, 300, 368, 'gold');
  c.strokeStyle = P.wall[2]; c.lineWidth = 1.2; c.beginPath(); for (const q of [150, 158, 222, 230]) { c.moveTo(q, 384); c.lineTo(q, 402); c.moveTo(q - 3, 390); c.lineTo(q + 3, 390); } c.stroke();
  finial(c, P, 190, 298, 1.1);
  c.fillStyle = P.roof[0]; c.strokeStyle = P.gold[1]; c.lineWidth = 3.4; c.beginPath(); c.ellipse(190, 368, 19, 26, 0, 0, TAU); c.fill(); c.stroke();
  c.lineWidth = 1; c.strokeStyle = P.trim; c.beginPath(); c.ellipse(190, 368, 15, 22, 0, 0, TAU); c.stroke();
  heartPath(c, 190, 369, 9); c.fillStyle = P.gold[1]; c.fill();
  // murallas de piedra
  rampart(c, P, 30, 136, 446, 514); rampart(c, P, 244, 352, 444, 514);
  // cuerpo de entrada: remate escalonado y arco apuntado
  drum(c, P, 190, 118, 424, 514, 'stone');
  c.fillStyle = P.stone[1]; for (const [x, y, w] of [[132, 419, 7], [144, 416, 7], [156, 412, 8], [169, 408, 8], [203, 408, 8], [216, 412, 8], [229, 416, 7], [241, 419, 7]]) c.fillRect(x, y, w, 12);
  c.fillStyle = across(c, 190, 24, P.stone); poly(c, [[166, 426], [172, 406], [208, 406], [214, 426]]); c.fill();
  c.fillStyle = P.gold[1]; heartPath(c, 190, 420, 5); c.fill();
  const arch = (r, h) => { c.beginPath(); c.moveTo(190 - r, 514); c.lineTo(190 - r, 474); c.quadraticCurveTo(190 - r * 0.92, 474 - h * 0.62, 190, 474 - h); c.quadraticCurveTo(190 + r * 0.92, 474 - h * 0.62, 190 + r, 474); c.lineTo(190 + r, 514); };
  arch(38, 42); c.fillStyle = P.trim; c.fill(); arch(33, 37);
  const in1 = c.createLinearGradient(0, 436, 0, 514); in1.addColorStop(0, '#2a1230'); in1.addColorStop(0.5, '#8a4a3a'); in1.addColorStop(1, P.glow); c.fillStyle = in1; c.fill();
  c.save(); arch(33, 37); c.clip(); c.strokeStyle = '#1c0c26'; c.lineWidth = 1.5; c.beginPath(); for (let x = 160; x < 222; x += 7) { c.moveTo(x, 430); c.lineTo(x, 462); } for (let y = 442; y < 464; y += 7) { c.moveTo(156, y); c.lineTo(224, y); } c.stroke(); c.restore();
  // torres delanteras de piedra con tambor rosa y tejado turquesa
  for (const [x, y, w, h, base] of [[102, 384, 48, 44, 520], [272, 380, 48, 50, 520], [346, 398, 54, 78, 516]]) {
    drum(c, P, x, w, y + 40, base, 'stone'); windows(c, P, [[x - 4, y + 66]], 2.4);
    drum(c, P, x, w * 0.84, y, y + 28); windows(c, P, [[x - w * 0.22, y + 13], [x, y + 14], [x + w * 0.22, y + 13]], 2.3);
    crown(c, P, x, w, w * 1.32, y + 24, 24);
    cone(c, P, x, w * 1.18, y, h, { k: 1.15 });
  }
  // foso y puente de entrada, curvado hacia quien mira
  const w = c.createLinearGradient(0, 508, 0, H); w.addColorStop(0, P.roof[0]); w.addColorStop(0.3, P.roof[2]); w.addColorStop(1, 'rgba(0,4,20,0)');
  c.fillStyle = w; c.beginPath(); c.moveTo(4, 516); c.quadraticCurveTo(200, 500, 396, 516); c.lineTo(400, H); c.lineTo(0, H); c.fill();
  c.strokeStyle = P.roof[1]; c.lineWidth = 0.9; for (let i = 0; i < 34; i++) { const x = (i * 97) % 380, y = 519 + ((i * 53) % 24); c.globalAlpha = 0.5 - (y - 519) / 60; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10 + (i % 5) * 4, y); c.stroke(); } c.globalAlpha = 1;
  c.fillStyle = P.stone[1]; c.beginPath(); c.moveTo(156, 508); c.bezierCurveTo(146, 522, 170, 534, 196, H); c.lineTo(306, H); c.bezierCurveTo(262, 536, 226, 524, 226, 508); c.fill();
  c.fillStyle = 'rgba(30,10,50,.28)'; c.beginPath(); c.moveTo(164, 508); c.bezierCurveTo(158, 522, 184, 534, 214, H); c.lineTo(290, H); c.bezierCurveTo(248, 536, 218, 522, 218, 508); c.fill();
  const rail = (p) => { // pretil calado: sigue el borde del puente
    const at = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k]); };
    c.strokeStyle = P.trim; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = at(i / 20); c.lineTo(x, y - 6 - i * 0.35); } c.stroke();
    c.lineWidth = 1; for (let i = 0; i <= 14; i++) { const [x, y] = at(i / 14), h = 6 + i * 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.beginPath(); c.arc(x + 2.4, y - h * 0.5, 1.7, 0, TAU); c.stroke(); }
  };
  rail([[156, 510], [146, 524], [170, 536], [196, H]]); rail([[226, 510], [226, 526], [262, 538], [306, H]]);
}


/** Lo que "proyecta" el videomapping: ignora la arquitectura, como uno de verdad. */
const PATTERNS = {
  estrellas(c, R) { // luz neutra: solo un cielo de motas, para que se lea la arquitectura
    for (let i = 0; i < 240; i++) { c.fillStyle = `rgba(255,${230 + R() * 25 | 0},${200 + R() * 55 | 0},${0.25 + R() * 0.7})`; const s = 0.7 + R() * 1.7; c.fillRect(R() * W, 60 + R() * 450, s, s); }
    for (let i = 0; i < 7; i++) { const x = R() * W, y = 120 + R() * 360, r = 46 + R() * 40, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,235,220,.34)'); g.addColorStop(1, 'rgba(255,235,220,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  },
  hielo(c, R) {
    c.strokeStyle = 'rgba(150,240,255,.75)';
    for (let i = 0; i < 26; i++) {
      const x = R() * W, y = 60 + R() * 400, s = 8 + R() * 17;
      c.save(); c.translate(x, y); c.rotate(R() * 2); c.lineWidth = 1.3;
      for (let k = 0; k < 6; k++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, s); c.moveTo(-s * 0.24, s * 0.82); c.lineTo(0, s * 0.58); c.lineTo(s * 0.24, s * 0.82); c.moveTo(-s * 0.18, s * 0.5); c.lineTo(0, s * 0.32); c.lineTo(s * 0.18, s * 0.5); c.stroke(); }
      c.restore();
    }
    for (let k = 0; k < 7; k++) { c.strokeStyle = `rgba(60,200,255,${0.5 - k * 0.04})`; c.lineWidth = 5; c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, 110 + k * 58 + sin(x * 0.03 + k * 1.4) * 14); c.stroke(); }
  },
  corazones(c, R) {
    for (let i = 0; i < 40; i++) { heartPath(c, R() * W, 50 + R() * 420, 5 + R() * 11); c.fillStyle = ['rgba(255,240,250,.85)', 'rgba(255,60,140,.8)', 'rgba(255,190,120,.75)'][i % 3]; c.fill(); }
    for (let k = 0; k < 5; k++) { c.strokeStyle = 'rgba(255,170,215,.5)'; c.lineWidth = 7; c.beginPath(); for (let y = 0; y <= H; y += 8) c.lineTo(40 + k * 82 + sin(y * 0.024 + k) * 26, y); c.stroke(); }
  },
  filigrana(c) {
    for (let k = 0; k < 40; k++) { c.fillStyle = k % 2 ? 'rgba(255,236,170,.34)' : 'rgba(0,0,0,0)'; c.beginPath(); c.moveTo(202, 306); c.arc(202, 306, 420, (k / 40) * TAU, ((k + 1) / 40) * TAU); c.fill(); }
    c.strokeStyle = 'rgba(255,250,220,.75)'; c.lineWidth = 1.5;
    for (let r = 26; r < 330; r += 26) { c.beginPath(); c.arc(202, 306, r, 0, TAU); c.stroke(); for (let a = 0, n = Math.round(r / 5); a < n; a++) { const t = (a / n) * TAU; c.beginPath(); c.arc(202 + cos(t) * (r + 8), 306 + sin(t) * (r + 8), 5, 0, TAU); c.stroke(); } }
  },
};

/** Dibuja el castillo con su paleta, le proyecta el patrón y le deja una trama finísima de luz. */
const render = (P, i) => make(W * RES, H * RES, (c) => {
  c.scale(RES, RES);
  castle(c, P);
  c.globalCompositeOperation = 'destination-out'; // la orilla se funde con el negro
  const f = c.createLinearGradient(0, 524, 0, H); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); c.fillStyle = f; c.fillRect(0, 524, W, H - 524);
  const pat = make(W * RES, H * RES, (q) => {
    q.scale(RES, RES); PATTERNS[P.pattern](q, seeded(97 + i * 31));
  });
  c.globalCompositeOperation = 'source-atop'; c.globalAlpha = P.mix; c.drawImage(pat, 0, 0, W, H);
  // luz desde abajo, como focos al pie de la muralla
  c.globalAlpha = 1;
  const g = c.createLinearGradient(0, 60, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, 'rgba(0,0,20,.1)'); g.addColorStop(1, 'rgba(0,0,20,.3)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(0,0,10,.13)';
  for (let y = 0; y < H; y += 3) c.fillRect(0, y, W, 0.8);
});

const beamSprite = ([r, g, b]) => make(96, 512, (c) => { // foco vertical: nace abajo y se abre hacia arriba
  for (let i = 0; i < 20; i++) {
    const q = c.createLinearGradient(0, 512, 0, 0), s = 3 + i * 2.2;
    q.addColorStop(0, `rgba(${(r + 510) / 3 | 0},${(g + 510) / 3 | 0},${(b + 510) / 3 | 0},.085)`); q.addColorStop(0.4, `rgba(${r},${g},${b},.04)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = q; c.beginPath(); c.moveTo(46.5, 512); c.lineTo(48 - s, 0); c.lineTo(48 + s, 0); c.lineTo(49.5, 512); c.fill();
  }
});
const dot = ([r, g, b]) => make(32, 32, (c) => { const q = c.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(0.16, `rgba(${r},${g},${b},.95)`); q.addColorStop(0.45, `rgba(${r},${g},${b},.22)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); c.fillStyle = q; c.fillRect(0, 0, 32, 32); });
const heartSprite = () => make(96, 96, (c) => {
  const q = c.createRadialGradient(48, 48, 0, 48, 48, 48); q.addColorStop(0, 'rgba(255,90,160,.6)'); q.addColorStop(1, 'rgba(255,60,140,0)'); c.fillStyle = q; c.fillRect(0, 0, 96, 96);
  heartPath(c, 48, 49, 21); c.fillStyle = '#ff5c9e'; c.fill(); c.strokeStyle = '#ffe3ef'; c.lineWidth = 3; c.stroke();
  heartPath(c, 42, 43, 6); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
});

const BEAMS = [[0.1, -0.34, 0.5], [0.24, -0.16, 0.37], [0.4, -0.1, 0.61], [0.5, 0, 0.29], [0.62, 0.12, 0.55], [0.78, 0.16, 0.41], [0.92, 0.34, 0.47]];
const DUST = 300;

export class Castle {
  constructor(engine) {
    this.e = engine;
    this.a = 0; this.on = false; this.t = 0; this.winks = [];
    this.live = new Show(this);
    this.stars = Array.from({ length: 70 }, () => ({ x: random(), y: random() * random(), z: 3 + random() * 7, p: random() * TAU, v: 0.6 + random() * 2 }));
    this.dust = Array.from({ length: DUST }, (_, i) => ({ u: (i + random()) / DUST, n: (random() + random() + random() - 1.5) * 13, z: 4 + random() * random() * 17, p: random() * TAU, g: random(), c: (random() * 3) | 0 }));
  }

  prerender() {
    this.skins = [];
    return [...PALETTES.map((p, i) => () => { this.skins[i] = render(p, i); }), () => this.adornos(), () => this.live.prerender()];
  }
  adornos() {
    this.mask = make(W * RES, H * RES, (c) => { c.drawImage(this.skins[0], 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#020208'; c.fillRect(0, 0, W * RES, H * RES); });
    this.cones = PALETTES.map((p) => beamSprite(p.beam));
    this.dots = [[255, 214, 130], [255, 255, 255], [255, 140, 200], [120, 255, 110], [130, 200, 255]].map(dot);
    this.heart = heartSprite();
    this.glow = make(256, 64, (c) => { c.scale(1, 0.25); const q = c.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 256, 256); });
  }

  /** Encaja el castillo en la parte baja de la caja: el cielo es de los drones y los lados, de las fuentes. */
  place(box) {
    const s = min((box.w * 0.76) / W, (box.h * 0.74) / H);
    this.s = s; this.w = W * s; this.h = H * s;
    this.x = box.x + (box.w - this.w) / 2; this.y = box.y + box.h - this.h + 14 * s;
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }
  show() { this.on = true; this.t = 0; this.winks.length = 0; this.wink = 6; this.live.start(); }
  hide() { this.on = false; }

  step(dt) {
    this.a += ((this.on ? 1 : 0) - this.a) * (1 - exp(-dt * (this.on ? 1.1 : 5)));
    if (this.a < 0.01) { if (!this.on) { this.a = 0; this.live.on = false; } return; }
    this.t += dt; this.live.step(dt);
    if (this.on && (this.wink -= dt) < 0) {
      this.wink = 0.7 + random() * 0.9;
      const k = ['fugaz', 'corazon', 'verde', 'corazon', 'verde'][(random() * 5) | 0], W0 = this.e.w;
      if (k === 'fugaz') this.winks.push({ k, x: W0 * (0.1 + random() * 0.5), y: this.y - 20 + random() * 90, t: 0, d: 0.9 });
      else if (k === 'corazon') this.winks.push({ k, x: this.x + this.w * (0.12 + random() * 0.76), y: this.y + this.h * (0.18 + random() * 0.5), t: 0, d: 2.1, z: 20 + random() * 20 });
      else this.winks.push({ k, x: this.x + this.w * (0.08 + random() * 0.84), y: this.y + this.h * (0.35 + random() * 0.6), t: 0, d: 1.25, z: 24 + random() * 18 });
    }
    for (let i = this.winks.length - 1; i >= 0; i--) if ((this.winks[i].t += dt) > this.winks[i].d) this.winks.splice(i, 1);
  }

  mixNow() {
    const q = max(0, this.t - 2) / CYCLE, i = (q | 0) % 4, u = smooth(((q % 1) * CYCLE - HOLD) / FADE);
    return [i, (i + 1) % 4, u];
  }

  /** Cielo: estrellas, focos, láseres, traca y drones. Lo tapa después la silueta del castillo. */
  drawSky(c, dpr) {
    const { x, y, w, h, t, a } = this, [i, j, u] = this.mixNow();
    c.globalCompositeOperation = 'lighter';
    for (const s of this.stars) {
      c.globalAlpha = a * (0.25 + 0.45 * abs(sin(t * s.v + s.p)));
      const z = s.z * dpr; c.drawImage(this.dots[1], s.x * this.e.w * dpr, s.y * (y + h * 0.6) * dpr, z, z);
    }
    // Focos barriendo el cielo desde detrás
    const on = smooth((t - 1.6) / 2) * a, len = h * 1.25 * dpr;
    if (on > 0) for (const [k, base, v] of BEAMS) {
      const ang = base + sin(t * v + k * 9) * 0.36;
      c.setTransform(cos(ang), sin(ang), -sin(ang), cos(ang), (x + w * k) * dpr, (y + h * 0.9) * dpr);
      const b = 118 * this.s * dpr;
      c.globalAlpha = on * (1 - u); c.drawImage(this.cones[i], -b / 2, -len, b, len);
      if (u > 0.01) { c.globalAlpha = on * u; c.drawImage(this.cones[j], -b / 2, -len, b, len); }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.live.drawLasers(c, dpr);
    this.live.drawSky(c, dpr); this.e.fireworks.draw(c, dpr, true);
    this.live.drawDrones(c, dpr);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }

  /** Dónde está la silueta en el lienzo, para que la capa WebGL tape con ella lo que queda detrás. */
  tapa(dpr) { return { x: this.x * dpr, y: this.y * dpr, w: this.w * dpr, h: this.h * dpr, a: this.a }; }

  drawBack(c, dpr) {
    const { x, y, w, h, t, a } = this, X = x * dpr, Y = y * dpr, w1 = w * dpr, h1 = h * dpr, [i, j, u] = this.mixNow();
    // Silueta opaca (tapa focos, drones y fuegos) y encima las dos paletas que se funden
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = a; c.drawImage(this.mask, X, Y, w1, h1);
    const beat = 0.86 + 0.08 * sin(t * 2.1), lit = a * smooth((t - 0.9) / 1.8);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = lit * beat * (1 - u); c.drawImage(this.skins[i], X, Y, w1, h1);
    if (u > 0.01) { c.globalAlpha = lit * beat * u; c.drawImage(this.skins[j], X, Y, w1, h1); }
    // Ondas de luz: tiras de la misma piel sumadas sobre sí mismas. Una sube por las torres, otra cruza de lado a lado
    const skin = this.skins[u > 0.5 ? j : i], N = 14, sw = W * RES, shh = H * RES;
    for (const q of [(t * 0.36) % 1.35, (t * 0.36 + 0.68) % 1.35]) for (let k = 0; k < N; k++) {
      const v = 1.1 - q + (k / N - 0.5) * 0.24;
      if (v < 0 || v > 1 - 0.24 / N) continue;
      c.globalAlpha = lit * 0.6 * (0.5 + 0.5 * cos((k / N - 0.5) * TAU));
      c.drawImage(skin, 0, v * shh, sw, (0.24 / N) * shh, X, Y + v * h1, w1, (0.24 / N) * h1);
    }
    const q = ((t * 0.27) % 1.9) - 0.2;
    if (q < 1.2) for (let k = 0; k < N; k++) {
      const v = q + (k / N - 0.5) * 0.2;
      if (v < 0 || v > 1 - 0.2 / N) continue;
      c.globalAlpha = lit * 0.5 * (0.5 + 0.5 * cos((k / N - 0.5) * TAU));
      c.drawImage(skin, v * sw, 0, (0.2 / N) * sw, shh, X + v * w1, Y, (0.2 / N) * w1, h1);
    }
    c.globalAlpha = lit * 0.4; c.drawImage(this.glow, X - w1 * 0.05, Y + h1 * 0.93, w1 * 1.1, h1 * 0.09);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }

  arcAt(u) {
    const an = PI * (1 - u), cx = this.x + this.w * 0.5, cy = this.y + this.h * 0.8;
    return [cx + cos(an) * min(this.w * 0.52, this.e.w * 0.485), cy - sin(an) * (this.h * 0.8 + 18 * this.s)];
  }

  drawFront(c, dpr) {
    const { t, a } = this, spark = this.e.spark;
    c.globalCompositeOperation = 'lighter';
    this.live.drawWater(c, dpr);
    const at = t - 4.2, run = at < 0 ? -1 : at % ARC_EVERY;
    if (at > 0) {
      const now = min(1, run / ARC_TIME), first = at < ARC_EVERY;
      for (const d of this.dust) {
        const age = run - d.u * ARC_TIME; // segundos desde que pasó la cabeza
        let k = age < 0 ? (first ? 0 : 0.1) : 0.1 + 0.9 * exp(-age * 0.62) * min(1, age * 14 + 0.3);
        k *= 0.45 + 0.55 * abs(sin(t * (2.5 + d.g * 5) + d.p));
        if (k < 0.04) continue;
        const [x, y] = this.arcAt(d.u), an = PI * (1 - d.u), fall = age > 0 ? min(26, age * age * (1.2 + d.g * 3)) : 0;
        const n = d.n * (0.35 + min(1, max(0, age)) * 0.65), z = d.z * dpr * (1 + max(0, 0.5 - max(0, age)));
        this.e.luz(c, d.g > 0.6 ? 0 : this.e.LUZ.punto + d.c, (x + cos(an) * n) * dpr, (y - sin(an) * n + fall) * dpr, z, a * k);
      }
      if (now < 1) { // cabeza del cometa
        const [x, y] = this.arcAt(now), z = (58 + 10 * sin(t * 40)) * dpr;
        c.globalAlpha = a; c.drawImage(spark, x * dpr - z / 2, y * dpr - z / 2, z, z);
        for (let k = 1; k < 16; k++) { const v = now - k * 0.011; if (v < 0) break; const [p, q] = this.arcAt(v), r = (26 - k * 1.2) * dpr; c.globalAlpha = a * (1 - k / 16) * 0.8; c.drawImage(this.dots[0], p * dpr - r / 2, q * dpr - r / 2, r, r); }
      }
    }
    for (const w of this.winks) {
      const u = w.t / w.d;
      if (w.k === 'fugaz') {
        for (let k = 0; k < 18; k++) { const v = u - k * 0.014; if (v < 0) break; const z = (13 - k * 0.55) * dpr; c.globalAlpha = a * (1 - k / 18) * sin(PI * u); c.drawImage(this.dots[k ? 4 : 1], (w.x + v * 230) * dpr - z / 2, (w.y + v * 92) * dpr - z / 2, z, z); }
      } else if (w.k === 'corazon') {
        const pop = u < 0.16 ? smooth(u / 0.16) * 1.15 : 1 + 0.08 * sin(w.t * 9), z = w.z * pop * dpr;
        c.globalAlpha = a * min(1, (1 - u) * 2); c.drawImage(this.heart, w.x * dpr - z / 2 + sin(w.t * 3) * 4 * dpr, (w.y - w.t * 17) * dpr - z / 2, z, z);
      } else { // dos parpadeos seguidos: un guiño verde
        const k = max(0, sin(u * TAU)) + max(0, sin(u * TAU - PI)), z = w.z * k * dpr;
        if (z > 1) { c.globalAlpha = a * k; c.drawImage(this.dots[3], w.x * dpr - z / 2, w.y * dpr - z / 2, z, z); c.drawImage(spark, w.x * dpr - z / 2, w.y * dpr - z / 2, z, z); }
      }
    }
    c.globalAlpha = 1;
  }
}
