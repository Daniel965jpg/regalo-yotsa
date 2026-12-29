// Yotsi con vida propia: el dibujo es el de kerno.js, intacto. Aquí solo se le añade por encima
// lo que lleva puesto (maletita, orejas), gestos nuevos y la capacidad de seguir al dedo o al cursor.
import { Kerno, MOVES } from './kerno.js';
import { BRAZO, secuencia, smooth, v } from './bailes.js';

const { sin, cos, abs, min, max, hypot, atan2, exp, PI } = Math;
const TAU = PI * 2, T = 72;
const INK = '#18181b';

const andar = { fase: 0, w: 0, dir: 1, mira: null }; // cómo se está moviendo ahora mismo por la pantalla
const pose = (o) => ({ x: 0, y: 0, lean: 0, head: 0, lx: 0, ly: 0, rx: 0, ry: 0, hop: 0, smile: 0.45, shut: 0, lu: v(-0.5), lf: v(-0.15), ru: v(0.5), rf: v(0.15), ...o });
const brazos = (l, r) => ({ lu: v(-l[0]), lf: v(-l[1]), ru: v(r[0]), rf: v(r[1]) });

/** Piernas que caminan de verdad: el pie que avanza va por el aire y el otro empuja el suelo. */
const piernas = (f, w, dir) => ({
  lx: 0.34 * w * dir * sin(f), rx: -0.34 * w * dir * sin(f), ly: -0.24 * w * max(0, cos(f)), ry: -0.24 * w * max(0, -cos(f)), y: 0.05 * w * abs(cos(f)),
});
const pasea = () => piernas(andar.fase, andar.w, andar.dir);

// ---- Orejas: maleta al suelo, abre, rebusca, las enseña, se las pone y ¡tachán! (segundos) ----
const ORE = { suelta: 0.55, abre: 0.7, saca: 1.85, ensena: 2.5, viaja: 3.1, puestas: 3.75, cierra: 2.7, fin: 5.8 };
const ponerse = secuencia([
  [0, 'caido', 'maleta'], [0.55, 'caido', 'suelta', { lean: 0.16, y: 0.1, head: 0.1 }], [0.95, 'cadera', 'abierto', { lean: 0.02, head: 0.16 }],
  [1.35, 'cadera', 'dentro', { lean: 0.27, y: 0.13, head: 0.16 }], [1.55, 'cadera', 'hurga', { lean: 0.24, y: 0.12, head: 0.2 }], [1.75, 'cadera', 'dentro', { lean: 0.27, y: 0.13, head: 0.12 }],
  [2.4, 'cadera', 'arriba', { lean: -0.05, head: 0.14 }], [3.05, 'abierto', 'arriba', { lean: -0.05, head: 0.18 }],
  [3.65, 'nuca', 'nuca', { y: 0.03 }], [3.95, 'nuca', 'nuca', { y: 0.12 }], [4.35, 'tachan', 'tachan', { hop: 0.22 }], [4.7, 'tachan', 'tachan', { y: 0.05 }], [5.3, 'tachan', 'tachan'], [5.8, 'caido', 'maleta'],
], 5.8, { ciclo: false, viaje: 0.5 });

Object.assign(MOVES, {
  /** Intro: saluda un buen rato y después señala el botón «Empezar», justo debajo de él. */
  bienvenida: (t) => {
    const c = t < 5.2 ? t : 5.2 + ((t - 5.2) % 6.4), senala = c > 5.2 && c < 9.2, k = senala ? max(0, sin((c - 5.2) * 7)) : 0, p = pasea();
    return pose(senala
      ? { ...p, ...brazos(BRAZO.cadera, [0.55 - 0.14 * k, 0.34 - 0.1 * k]), lean: 0.1, head: 0.18 + 0.05 * k, y: 0.05 + 0.07 * k + p.y, smile: 1 }
      : { ...p, y: 0.04 * sin(t * 3.5) + p.y, lean: 0.06, head: 0.14 * sin(t * 2), smile: 1, ru: v(2.2), rf: v(PI - 0.15 + 0.7 * sin(t * 10)), ...{ lu: v(-1.05), lf: v(0.8) } });
  },
  /** Reposo de la intro: anda detrás del cursor y, cuando llega, lo mira y lo señala. */
  sigue: (t) => {
    const { w, dir, fase, mira: m } = andar, p = pasea(), bra = 0.55 * w * sin(fase);
    const q = pose({ ...p, y: 0.03 * sin(t * 2.4) + p.y, head: 0.06 * sin(t * 1.1) + 0.1 * w * dir, lean: 0.17 * w * dir, smile: w > 0.3 ? 1 : 0.6,
      lu: v(-0.55 + bra * dir), lf: v(-0.2 + (0.5 * w + bra) * dir), ru: v(0.55 + bra * dir), rf: v(0.2 + (0.5 * w + bra) * dir) });
    if (m && w < 0.45) {
      const lejos = hypot(m.x, m.y), a = atan2(m.x, m.y), s = m.x < 0 ? 'l' : 'r';
      q.head += max(-0.3, min(0.3, m.x * 0.4)) * (1 - w); q.lean += max(-0.12, min(0.12, m.x * 0.15));
      if (lejos > 0.45) { q[s + 'u'] = v(a, 0.95); q[s + 'f'] = v(a, 0.95); }
    }
    return q;
  },
  /** De viaje: la maleta en una mano y con la otra señala lo que hay arriba. */
  turista: (t) => pose({ ...brazos([1.5, 2.75 + 0.12 * sin(t * 2.6)], BRAZO.maleta), y: 0.03 * sin(t * 2.2), head: -0.14 + 0.06 * sin(t * 1.5), lean: -0.03, smile: 0.9 }),
  /** Señala la tarjeta de embarque, se pone en marcha y dice adiós. Se repite. */
  viaje: (t) => {
    const c = t % 7, k = max(0, sin(c * 7.5)), va = smooth((c - 3) / 0.5) * (1 - smooth((c - 6.4) / 0.5)), f = c * 9.5;
    const lejos = 0.42 * sin(PI * smooth((c - 3) / 3.8)), p = piernas(f, 0.85 * va, 1);
    const s = [0.62 - 0.12 * k, 0.42 - 0.1 * k], adios = [2.15, 2.9 + 0.5 * sin(t * 10)];
    return pose({
      ...brazos([s[0] + (adios[0] - s[0]) * va, s[1] + (adios[1] - s[1]) * va], [1 - 0.1 * va * sin(f), 0.08 + 0.22 * va * sin(f)]),
      x: lejos, lx: lejos + p.lx, rx: lejos + p.rx, ly: p.ly, ry: p.ry, y: 0.05 * k * (1 - va) + p.y,
      head: -0.2 * (1 - va) + 0.1 * va, lean: -0.1 * (1 - va) + 0.12 * va, smile: 1, shut: c > 5 && c < 5.9 ? 1 : 0,
    });
  },
  orejas: (t) => ({ ...pose({ smile: t > 2.2 ? 1 : 0.6, shut: t > 4.2 && t < 5.2 ? 1 : 0 }), ...ponerse(t) }),
  /** Vaivén tranquilo con las manos en el corazón: para los momentos sin música. */
  mece: (t) => pose({ ...brazos([0.62, -1.9 + 0.08 * sin(t * 1.6)], [0.62, -1.9 - 0.08 * sin(t * 1.6)]), x: 0.13 * sin(t * 1.6), lean: -0.07 * sin(t * 1.6), head: 0.12 * sin(t * 1.6 - 0.4), y: 0.05 + 0.03 * cos(t * 3.2), ly: -0.07 * max(0, sin(t * 1.6)), ry: -0.07 * max(0, -sin(t * 1.6)), smile: 0.9, shut: sin(t * 0.8) > 0.3 ? 1 : 0 }),
});

const lienzo = (w, h, fn) => { const cv = document.createElement('canvas'), k = 3; cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.scale(k, k); c.lineJoin = c.lineCap = 'round'; fn(c, w, h); return cv; };

/** Todo lo que lleva encima se pinta una vez; al dibujar solo hay drawImage. */
const pintarMaleta = () => ({
  cuerpo: lienzo(60, 46, (c) => {
    c.translate(5, 4);
    c.fillStyle = '#c9803f'; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.roundRect(0, 0, 50, 34, 6); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,226,170,.35)'; c.beginPath(); c.roundRect(3, 3, 44, 7, 3); c.fill();
    c.fillStyle = '#5e3417'; for (const x of [9, 35]) c.fillRect(x, 1.3, 6, 31.4);
    c.fillStyle = '#f5cb42'; for (const x of [9.6, 35.6]) { c.beginPath(); c.roundRect(x, 10, 4.8, 6, 1); c.fill(); }
    c.fillStyle = '#7a4520'; for (const [x, y, a] of [[1.4, 1.4, 0], [48.6, 1.4, PI / 2], [48.6, 32.6, PI], [1.4, 32.6, -PI / 2]]) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.lineTo(8, 0); c.quadraticCurveTo(7, 7, 0, 8); c.fill(); c.restore(); }
    c.fillStyle = '#ff5c7f'; c.beginPath(); c.moveTo(25, 28); c.bezierCurveTo(17, 22, 19, 16.500, 25, 20); c.bezierCurveTo(31, 16.500, 33, 22, 25, 28); c.fill(); // pegatina
    for (const x of [8, 42]) { c.fillStyle = '#33333a'; c.beginPath(); c.arc(x, 36, 3, 0, TAU); c.fill(); }
  }),
  asa: lienzo(30, 16, (c) => { for (const [w, s] of [[6, INK], [2.8, '#7a4520']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(5, 14); c.quadraticCurveTo(5, 4, 15, 4); c.quadraticCurveTo(25, 4, 25, 14); c.stroke(); } }),
  tapa: lienzo(60, 34, (c) => {
    c.translate(5, 4); c.fillStyle = '#8c5325'; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.roundRect(0, 0, 50, 26, 6); c.fill(); c.stroke();
    c.fillStyle = '#ffe3b0'; c.beginPath(); c.roundRect(4, 4, 42, 22, 3); c.fill(); c.fillStyle = '#f0b877'; for (let i = 0; i < 5; i++) c.fillRect(8 + i * 8, 4, 2, 22);
  }),
  luz: lienzo(80, 60, (c) => { const g = c.createRadialGradient(40, 52, 2, 40, 52, 38); g.addColorStop(0, 'rgba(255,226,150,.85)'); g.addColorStop(1, 'rgba(255,200,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 80, 60); }),
});
// Diadema de orejas redondas. Negras, pero con un filo claro para que se lean sobre el fondo negro.
const pintarOrejas = () => lienzo(124, 74, (c) => {
  c.translate(62, 60);
  for (const s of [-1, 1]) {
    c.fillStyle = '#1b1b21'; c.strokeStyle = '#f4f4f0'; c.lineWidth = 2.6; c.beginPath(); c.arc(s * 36, -29, 22, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.ellipse(s * 36 - 5, -36, 9, 6.5, -0.5, 0, TAU); c.fill();
  }
  for (const [w, s] of [[10, '#f4f4f0'], [6, '#1b1b21']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(-34, 6); c.quadraticCurveTo(0, -25, 34, 6); c.stroke(); }
  for (const s of [-1, 1]) { c.fillStyle = '#e8283c'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -11); c.bezierCurveTo(s * 8, -25, s * 25, -24, s * 22, -10); c.bezierCurveTo(s * 24, 2, s * 9, 2, 0, -11); c.fill(); c.stroke(); }
  c.fillStyle = '#fff'; for (const [x, y] of [[-15, -15], [-13, -6.5], [15, -15], [13, -6.5], [-8, -12], [8, -12]]) { c.beginPath(); c.arc(x, y, 1.9, 0, TAU); c.fill(); }
  c.fillStyle = '#e8283c'; c.strokeStyle = INK; c.beginPath(); c.arc(0, -11, 4.6, 0, TAU); c.fill(); c.stroke();
});

// ---- Camiseta: la foto real ajustada al cuerpo. Se calcula píxel a píxel UNA vez, en la precarga; luego es un drawImage ----
// Coordenadas del torso de kerno.js: (0,0) es la cadera y -72 el cuello.
const FILO = '#a3265f'; // contorno rosa oscuro, como el verde oscuro que perfila el resto del cuerpo
const HOMBRO = -72, BAJO = 9;
/** Media anchura: la misma curva del cuerpo (Bézier 22→36→46→33) más la holgura de la tela, que crece hacia el bajo. */
const talle = (() => {
  const pts = [];
  for (let i = 0; i <= 60; i++) { const t = i / 60, q = 1 - t; pts.push([q * q * q * -72 + 3 * q * q * t * -46 + 3 * q * t * t * -10 + t * t * t * 10, q * q * q * 22 + 3 * q * q * t * 36 + 3 * q * t * t * 46 + t * t * t * 33]); }
  return (y) => {
    const u = max(0, min(1, (y + 72) / 82)), k = max(1, pts.findIndex((p) => p[0] >= min(9.9, max(-72, y)))), [a, b] = [pts[k - 1], pts[k]];
    return a[1] + ((b[1] - a[1]) * (max(-72, min(9.9, y)) - a[0])) / (b[0] - a[0]) + 1 + 4.2 * u * u * u;
  };
})();
const contorno = (c) => {
  c.beginPath(); c.moveTo(-talle(HOMBRO), HOMBRO);
  for (let y = HOMBRO; y <= BAJO; y += 1.5) c.lineTo(-talle(y), y);
  c.quadraticCurveTo(-20, BAJO + 9.5, 0, BAJO + 9.5); c.quadraticCurveTo(20, BAJO + 9.5, talle(BAJO), BAJO);
  for (let y = BAJO; y >= HOMBRO; y -= 1.5) c.lineTo(talle(y), y);
};
const cuello = (c) => { c.beginPath(); c.moveTo(-18, -78); c.quadraticCurveTo(-15, -56.5, 0, -56.5); c.quadraticCurveTo(15, -56.5, 18, -78); };
// Pliegues [x0, y0, x1, y1, ancho, fuerza]: tiran de las axilas y se recogen en la cintura
const PLIEGUES = [[-33, -47, -17, -33, 1.9, 0.2], [-34, -40, -22, -22, 1.5, 0.13], [33, -47, 17, -34, 1.9, 0.2], [35, -38, 24, -20, 1.5, 0.13], [-40, -13, -23, -5, 1.8, 0.17], [-39, -3, -16, 4, 1.7, 0.15], [40, -9, 22, 0, 1.8, 0.17], [38, 3, 12, 9, 1.7, 0.14], [-6, 14, 3, 2, 1.8, 0.09]];
const pliegue = (x, y) => {
  let d = 0;
  for (const [a, b, e, f, w, k] of PLIEGUES) {
    const ux = e - a, uy = f - b, t = max(0, min(1, ((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy))), n = hypot(ux, uy), l = ((x - a) * uy - (y - b) * ux) / n, r = hypot(x - a - ux * t, y - b - uy * t);
    const cae = 1 - 0.75 * t, z = r / w;
    d += k * cae * (exp(-z * z) - 0.55 * exp(-((l - w * 1.7) ** 2 + max(0, r - abs(l)) ** 2) / (w * w))); // surco y, al lado, la tela que recoge la luz
  }
  return d;
};
const pintarCamiseta = (img) => {
  const L = img.width, e = L / 1946, K = 4; // las medidas están en píxeles de la foto original
  const f = document.createElement('canvas'); f.width = f.height = L;
  const fc = f.getContext('2d', { willReadFrequently: true }); fc.drawImage(img, 0, 0, L, L);
  const src = fc.getImageData(0, 0, L, L).data;
  /** Rellena w×h unidades preguntando a `de` de qué punto de la foto sale cada píxel y cuánta sombra lleva. */
  const tejer = (w, h, ox, oy, de) => {
    const cv = document.createElement('canvas'); cv.width = w * K; cv.height = h * K;
    const c = cv.getContext('2d'), im = c.createImageData(cv.width, cv.height), d = im.data;
    for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) {
      const [px, py, s] = de((i + 0.5) / K - ox, (j + 0.5) / K - oy), X = max(0, min(L - 2, px * e)), Y = max(0, min(L - 2, py * e)), x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, o = (j * cv.width + i) * 4, q = (y0 * L + x0) * 4;
      for (let k = 0; k < 3; k++) {
        const t = (src[q + k] * (1 - a) + src[q + 4 + k] * a) * (1 - b) + (src[q + L * 4 + k] * (1 - a) + src[q + L * 4 + 4 + k] * a) * b;
        d[o + k] = t * (1 - s * [0.5, 1.15, 0.8][k]); // la sombra de una tela rosa es más rosa, no gris
      }
      d[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    return cv;
  };
  const recorta = (cv, ox, oy, fn) => { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const c = o.getContext('2d'); c.scale(K, K); c.translate(ox, oy); c.lineJoin = c.lineCap = 'round'; fn(c, () => c.drawImage(cv, -ox, -oy, cv.width / K, cv.height / K)); return o; };

  const torso = recorta(tejer(100, 104, 50, 80, (x, y) => {
    const u = max(-1, min(1, x / talle(max(HOMBRO, min(BAJO, y))))), q = y - 3.4 * (1 - u * u); // las líneas se comban con la barriga
    const v = q < -11 ? 592 + (q + 32) * 17 : 949 + (q + 11) * 27, w = 505 + 75 * max(0, min(1, (v - 600) / 1100));
    const sombra = 0.4 * abs(u) ** 5 + 0.05 * u + 0.16 * smooth((y - 2) / 14) + 0.3 * smooth((-47 - y) / 12) - 0.09 * exp(-((x + 9) ** 2 + (y + 17) ** 2) / 260) + pliegue(x, y);
    return [973 + (w * Math.asin(u * 0.75)) / 0.848, max(470, min(1700, v)), sombra];
  }), 50, 80, (c, pinta) => {
    c.save(); contorno(c); c.clip(); pinta();
    c.lineWidth = 0.7; c.strokeStyle = 'rgba(178,44,108,.55)'; c.beginPath(); c.moveTo(-talle(BAJO), BAJO - 3.4); c.quadraticCurveTo(-20, BAJO + 6, 0, BAJO + 6); c.quadraticCurveTo(20, BAJO + 6, talle(BAJO), BAJO - 3.4); c.stroke(); // costura del bajo
    c.restore();
    c.lineWidth = 3; c.strokeStyle = FILO; contorno(c); c.stroke();
    // Cuello redondo: por dentro se ve el cuerpo verde
    c.globalCompositeOperation = 'destination-out'; cuello(c); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
    for (const [w, k] of [[6.4, FILO], [4.6, '#f58ab9'], [1.4, '#ffaed0']]) { c.lineWidth = w; c.strokeStyle = k; cuello(c); c.stroke(); }
  });

  // Manga: nace dentro del hombro, sin contorno por el lado del pecho y con su mismo tono, para que sea la misma prenda. +x es el lado de fuera
  const lados = (c) => { c.beginPath(); c.moveTo(-9, -6); c.quadraticCurveTo(-11, 6, -11.6, 16); c.quadraticCurveTo(0, 20.5, 12.6, 16); c.quadraticCurveTo(12.8, 2, 9, -6); c.quadraticCurveTo(0, -14, -9, -6); };
  const manga = recorta(tejer(40, 44, 20, 16, (x, y) => {
    const u = max(-1, min(1, x / 12.4));
    return [1600 + u * 95, 470 + (y + 12) * 9, 0.3 * max(0, u) ** 4 + 0.05 + 0.2 * exp(-((y - 11 + x * 0.12) ** 2) / 3) * (u < 0 ? 1 : 0.4) + 0.12 * exp(-((y - 4 + x * 0.5) ** 2) / 4) - 0.07 * exp(-((x - 2) ** 2) / 22)];
  }), 20, 16, (c, pinta) => {
    c.save(); lados(c); c.clip(); pinta();
    const g = c.createLinearGradient(-12, 0, 13, 0); g.addColorStop(0, '#d95f97'); g.addColorStop(0.45, '#fb93c0'); g.addColorStop(1, '#d95f97');
    c.fillStyle = g; c.beginPath(); c.moveTo(-14, 11.6); c.quadraticCurveTo(0, 16, 15, 11.6); c.lineTo(15, 24); c.lineTo(-14, 24); c.fill();
    c.lineWidth = 0.7; c.strokeStyle = 'rgba(163,38,95,.6)'; c.beginPath(); c.moveTo(-14, 11.6); c.quadraticCurveTo(0, 16, 15, 11.6); c.stroke();
    c.restore();
    c.lineWidth = 3; c.strokeStyle = FILO; c.beginPath(); c.moveTo(-11, 5); c.quadraticCurveTo(-11.5, 11, -11.6, 16); c.quadraticCurveTo(0, 20.5, 12.6, 16); c.quadraticCurveTo(12.8, 2, 9, -6); c.quadraticCurveTo(6, -9.6, 1, -10); c.stroke();
  });
  return { torso, manga };
};

export class Yotsi extends Kerno {
  constructor(cv) {
    super(cv);
    this.dibujos = { ...pintarMaleta(), orejas: pintarOrejas() };
    this.dx = this.dy = this.vel = 0;
    this.meta = null;
    this.vestir();
  }

  /** Deja la camiseta lista a partir de su foto (en la precarga). */
  coser(img) { if (img) this.ropa = pintarCamiseta(img); }

  /** Qué lleva encima. La maleta va en la mano en los gestos de viaje y espera en el suelo mientras baila. */
  vestir({ maleta = false, orejas = false, camiseta = false } = {}) { this.camiseta = camiseta; this.maleta = maleta; this.orejas = orejas; this.enMano = 1; this.pop = 0; }

  /** Punto de la pantalla al que quiere ir; null = vuelve a su sitio. */
  seguir(p) { this.meta = p; }

  step(dt, o) {
    const ore = this.move === 'orejas', t = this.t - this.t0;
    const mano = ore ? (t < ORE.suelta || t > ORE.fin - 0.35 ? 1 : 0) : ['turista', 'viaje'].includes(this.move) ? 1 : 0;
    this.enMano += (mano - this.enMano) * (1 - exp(-dt * 10));
    if (ore && t > ORE.puestas && !this.orejas) { this.orejas = true; this.pop = 1; }
    this.pop *= exp(-dt * 4.5);
    super.step(dt, o);
  }

  /** Igual que el original, más el desplazamiento de quien persigue al cursor. */
  follow(slot, dt) {
    super.follow(slot, dt);
    if (!slot || !this.rect) { this.dx = this.dy = 0; andar.w = 0; return; }
    const r = this.rect, m = this.meta, cx = r.x + (this.W / 2) * r.s, cy = r.y + this.H * 0.6 * r.s;
    let tx = 0, ty = 0;
    if (m) {
      const lado = 102 * r.s; // medio cuerpo y un brazo: nunca se sale de la pantalla
      tx = max(lado - cx, min(innerWidth - lado - cx, m.x - cx));
      ty = max(-m.alto, min(m.bajo, (m.y - cy) * 0.5));
    } else if (abs(this.dx) + abs(this.dy) < 0.3 && andar.w < 0.02) { this.dx = this.dy = 0; andar.w = 0; andar.mira = null; return; }
    // Proporcional a la distancia: cursor rápido, Yotsi rápido; cursor lento, paseo
    const k = 1 - exp(-dt * (m ? 7.5 : 2.6)), ax = (tx - this.dx) * k;
    this.dx += ax; this.dy += (ty - this.dy) * k;
    const vel = ax / max(dt, 0.004) / r.s;
    this.vel += (vel - this.vel) * (1 - exp(-dt * 12));
    andar.w += (min(1, abs(this.vel) / 110) - andar.w) * (1 - exp(-dt * 10));
    if (abs(this.vel) > 14) andar.dir = this.vel > 0 ? 1 : -1;
    andar.fase += min(abs(this.vel) * 0.045, 15) * dt; // la cadencia sale de la distancia recorrida
    const h = this.H * r.s;
    andar.mira = m ? { x: (m.x - cx - this.dx) / (h * 0.32), y: (m.y - cy - this.dy + h * 0.12) / (h * 0.32) } : null;
    this.cv.style.transform = `translate3d(${r.x + this.dx}px,${r.y + this.dy}px,0) scale(${r.s})`;
  }

  /** ¿Se ha tocado a Yotsi, esté donde esté? */
  toca(x, y) {
    const r = this.rect;
    if (!r) return false;
    const u = (x - r.x - this.dx) / r.s, q = (y - r.y - this.dy) / r.s;
    return u > 62 && u < 238 && q > 70 && q < 336;
  }

  /** Las mangas van encima de los brazos, que son lo último que pinta el original. */
  draw() {
    super.draw();
    if (!this.camiseta || !this.ropa || !this.cuello) return;
    const c = this.c, p = this.p, n = this.cuello, up = [sin(p.lean), -cos(p.lean)];
    for (const s of [-1, 1]) {
      const [u, f] = s < 0 ? [p.lu, p.lf] : [p.ru, p.rf], ax = n[0] + s * 24 - up[0] * 14, ay = n[1] - up[1] * 14;
      // La misma curva del brazo: se apunta la manga a un punto a un tercio del recorrido
      const ex = ax + u[0] * 43, ey = ay + u[1] * 43, hx = ex + f[0] * 43, hy = ey + f[1] * 43, bx = ex + (ex - (ax + hx) / 2) * 0.55, by = ey + (ey - (ay + hy) / 2) * 0.55, t = 0.3, q = 1 - t;
      const x = q * q * ax + 2 * q * t * bx + t * t * hx, y = q * q * ay + 2 * q * t * by + t * t * hy;
      c.save(); c.translate(ax, ay); c.rotate(-atan2(x - ax, y - ay)); c.scale(s, 1); c.drawImage(this.ropa.manga, -20, -16, 40, 44); c.restore();
    }
  }

  // Kerno llama a head() justo antes de pintar los brazos: aquí se cuela lo que va detrás de las manos
  head(neck, p) {
    const c = this.c, t = this.t - this.t0, ore = this.move === 'orejas', D = this.dibujos;
    const up = [sin(p.lean), -cos(p.lean)], gy = this.H - 22;
    const a = [neck[0] + 24 - up[0] * 14, neck[1] - up[1] * 14], h = [a[0] + (p.ru[0] + p.rf[0]) * 43, a[1] + (p.ru[1] + p.rf[1]) * 43];
    if (this.camiseta && this.ropa) { // sobre el torso y por debajo de la cabeza
      c.save(); c.translate(neck[0] - up[0] * T, neck[1] - up[1] * T); c.rotate(p.lean);
      c.transform(1, 0, max(-0.03, min(0.03, -this.tail * 0.05)), 1, 0, 0); c.drawImage(this.ropa.torso, -50, -80, 100, 104); c.restore(); // el bajo va un pelín por detrás del cuerpo
      this.cuello = neck;
    }
    super.head(neck, p);
    if (this.maleta) {
      const e = smooth(this.enMano), sx = this.W / 2 + 96, sy = gy - 40;                      // en el suelo, a su lado
      const x = sx + (h[0] - sx) * e, y = min(gy - 40, sy + (h[1] + 1 - sy) * e), rot = e * (-this.tail * 0.22 + p.lean * 0.4);
      const abre = ore ? smooth((t - ORE.abre) / 0.35) * (1 - smooth((t - ORE.cierra) / 0.35)) : 0;
      c.save(); c.translate(x, y); c.rotate(rot);
      if (abre > 0.01) {
        c.save(); c.translate(0, 9); c.scale(1, abre); c.drawImage(D.tapa, -30, -31, 60, 34); c.restore();
        c.globalAlpha = abre; c.drawImage(D.luz, -40, -46, 80, 60); c.globalAlpha = 1;
      } else c.drawImage(D.asa, -15, -4, 30, 16);
      c.drawImage(D.cuerpo, -30, 5, 60, 46);
      c.restore();
    }
    const sale = ore ? smooth((t - ORE.saca) / 0.25) : 0;
    if (this.orejas || sale > 0) {
      // De la mano a la cabeza con un arco; una vez puestas, giran con ella
      const u = this.orejas ? 1 : smooth((t - ORE.viaja) / (ORE.puestas - ORE.viaja)), g = p.lean * 0.5 + p.head;
      const look = (p.head * 16 + p.x * 8) * 0.4, ox = neck[0] + cos(g) * look + sin(g) * 90, oy = neck[1] + 10 + sin(g) * look - cos(g) * 90;
      const X = h[0] + (ox - h[0]) * u, Y = h[1] - 6 + (oy - h[1] + 6) * u - 26 * sin(PI * u), k = (this.orejas ? 1 : sale * (0.8 + 0.2 * u)), b = this.pop * sin((1 - this.pop) * 14) * 0.22;
      c.save(); c.translate(X, Y); c.rotate(g * u + 0.2 * (1 - u) * sin(t * 9)); c.scale(k * (1 + b), k * (1 - b));
      c.drawImage(D.orejas, -62, -60, 124, 74); c.restore();
    }
  }
}
