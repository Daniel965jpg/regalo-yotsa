// Capítulo 2: los dos frascos reales (assets/perfume-*.png) sobre el lienzo de partículas.
// Antes de revelar solo hay dos auras de niebla; brillos, neblina y reflejos se pintan una vez en la precarga; el bucle solo hace drawImage.
const { sin, cos, min, max, PI, random, exp } = Math;
const TAU = PI * 2;
const clamp = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u);
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const out = (u) => 1 - Math.pow(1 - clamp(u), 3);
const make = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = max(1, Math.round(w)); cv.height = max(1, Math.round(h)); fn(cv.getContext('2d'), cv.width, cv.height); return cv; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const ORO = [255, 206, 120], CARAMELO = [222, 142, 66], VAINILLA = [255, 236, 200], PURPURA = [168, 84, 255], MALVA = [214, 160, 255];
export const TONOS = [[ORO, VAINILLA, CARAMELO], [PURPURA, MALVA, ORO]];

// boquilla: punto (0..1) del PNG por donde sale la bruma. Es la cara de la cabeza que mira al centro.
const FRASCOS = [
  { boquilla: [0.82, 0.115], giro: 0.3, fase: 0 },
  { boquilla: [0.215, 0.115], giro: -0.3, fase: 2.1 },
];
const TIRAS = 48;        // columnas con las que se simula rotateY
const DESTELLOS = 12;    // fotogramas del reflejo diagonal
/** Partitura del spray: t = segundo, k = frasco, d = lo que dura, f = fuerza. Se contestan, se pisan y rematan a la vez. */
export const RAFAGAS = [
  { t: 0, k: 0, d: 0.34, f: 1 }, { t: 0.26, k: 1, d: 0.34, f: 1 },
  { t: 0.88, k: 1, d: 0.2, f: 0.8 }, { t: 1.04, k: 0, d: 0.2, f: 0.8 }, { t: 1.28, k: 1, d: 0.2, f: 0.9 }, { t: 1.44, k: 0, d: 0.2, f: 0.9 },
  { t: 2.2, k: 0, d: 0.8, f: 1.3 }, { t: 2.2, k: 1, d: 0.8, f: 1.3 },
];
export const REMATE = RAFAGAS.at(-1).t;
const FIN = REMATE + RAFAGAS.at(-1).d;
const JIRONES = 40, GOTAS = 150; // topes: lo que hay en el aire a la vez

const bola = (c, stops) => make(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([p, a]) => g.addColorStop(p, rgba(c, a))); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });

/** Reflejo especular: una banda diagonal recortada con el propio objeto, en varios fotogramas a media resolución. */
export const reflejos = (img) => {
  const W = Math.round(img.naturalWidth / 2), H = Math.round(img.naturalHeight / 2);
  return Array.from({ length: DESTELLOS }, (_, i) => make(W, H, (c) => {
    c.drawImage(img, 0, 0, W, H);
    c.globalCompositeOperation = 'source-in';
    const L = W + H * 0.5, x = -L * 0.3 + ((i + 0.5) / DESTELLOS) * L * 1.5, g = c.createLinearGradient(x - W * 0.42, 0, x + W * 0.1, W * 0.26);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.42, 'rgba(255,255,255,.2)'); g.addColorStop(0.55, 'rgba(255,255,255,.62)'); g.addColorStop(0.66, 'rgba(255,255,255,.16)'); g.addColorStop(0.76, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }));
};

/** rotateY en 2D: columnas estrechas con perspectiva. Sin giro es un único drawImage. */
export function girado(c, im, b, w, h, luz) {
  if (Math.abs(b.yaw) < 0.004) { c.drawImage(im, -w / 2, -h, w, h); return; }
  const cy = cos(b.yaw), sy = sin(b.yaw), iw = im.width, ih = im.height;
  const px = (u) => { const q = 1 / (1 + u * sy * 0.2); return [u * cy * q * w, q]; };
  let [x0, q0] = px(-0.5);
  for (let i = 0; i < TIRAS; i++) {
    const [x1, q1] = px((i + 1) / TIRAS - 0.5), H = h * (q0 + q1) / 2;
    // El objeto solapa columnas para no dejar costuras; el reflejo suma luz, así que encaja a píxel entero
    const a = luz ? Math.round(x0) : x0, z = luz ? Math.round(x1) - a : x1 - x0 + (i < TIRAS - 1 ? 0.7 : 0);
    c.drawImage(im, (i / TIRAS) * iw, 0, iw / TIRAS, ih, a, -h / 2 - H / 2, z, H);
    x0 = x1; q0 = q1;
  }
}

export class Perfumes {
  constructor(P) { this.P = P; this.fase = 'off'; this.fondo = this.fondoA = this.t = 0; this.puffs = []; this.gotas = []; this.debe = [0, 0]; this.debeG = [0, 0]; }

  get on() { return this.fase !== 'off' || this.fondo > 0.01; }

  prerender(imgs) {
    this.listo = imgs.every(Boolean);
    // Fondo partido, pequeño y estirado: crema y caramelo a la izquierda, púrpura a la derecha, fundidos en el centro
    this.bg = make(216, 468, (c, w, h) => {
      const mancha = (x, y, r, col, a) => { const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.5, rgba(col, a * 0.42)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(0, 0, w, h); };
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      mancha(0.1, 0.42, 0.72, [150, 100, 56], 0.62); mancha(0.2, 0.62, 0.5, [190, 132, 74], 0.4); mancha(0, 0.75, 0.6, [96, 58, 28], 0.5);
      mancha(0.92, 0.4, 0.74, [74, 24, 132], 0.8); mancha(0.8, 0.62, 0.5, [112, 42, 170], 0.5); mancha(1, 0.76, 0.6, [58, 18, 92], 0.6); mancha(0.96, 0.2, 0.3, [150, 100, 50], 0.22);
      c.globalCompositeOperation = 'source-over';
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.24, 'rgba(0,0,0,0)'); g.addColorStop(0.68, 'rgba(0,0,0,0)'); g.addColorStop(0.92, 'rgba(0,0,0,1)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    this.niebla = [ORO, PURPURA].map((c) => bola(c, [[0, 0.34], [0.45, 0.12], [1, 0]]));
    this.glow = [VAINILLA, MALVA].map((c) => bola(c, [[0, 0.95], [0.25, 0.4], [1, 0]]));
    this.chispa = [ORO, MALVA].map((c) => make(40, 40, (x) => {
      x.translate(20, 20);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 12); g.addColorStop(0, rgba(c, 0.7)); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(-20, -20, 40, 40);
      x.fillStyle = rgba(c.map((v) => (v + 255) >> 1), 1);
      for (let i = 0; i < 4; i++) { x.rotate(PI / 2); x.beginPath(); x.moveTo(-1.3, 0); x.lineTo(0, -18); x.lineTo(1.3, 0); x.fill(); }
    }));
    // Jirón de bruma: nube irregular (al girar se le ve el movimiento) · Gota: trazo fino que se orienta con su velocidad
    this.jiron = [[ORO, VAINILLA], [PURPURA, MALVA]].map((cs) => [0, 1, 2].map(() => make(128, 128, (x) => {
      for (let i = 0; i < 9; i++) {
        const an = random() * TAU, d = 8 + random() * 26, r = 14 + random() * 20, px = 64 + cos(an) * d, py = 64 + sin(an) * d * 0.75, g = x.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, rgba(cs[i % 3 ? 0 : 1], 0.42)); g.addColorStop(0.5, rgba(cs[i % 3 ? 0 : 1], 0.16)); g.addColorStop(1, rgba(cs[0], 0)); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      }
    })));
    this.gota = [VAINILLA, MALVA].map((c) => make(64, 12, (x) => {
      const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.8, rgba(c, 0.85)); g.addColorStop(1, 'rgba(255,255,255,1)');
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 6); x.quadraticCurveTo(50, 2.5, 60, 3); x.arc(60, 6, 3, -PI / 2, PI / 2); x.quadraticCurveTo(50, 9.5, 0, 6); x.fill();
    }));
    this.motas = Array.from({ length: 30 }, (_, i) => ({ lado: i & 1, x: random(), y: random(), v: 5 + random() * 9, s: 6 + random() * 11, f: random() * TAU, w: 1.2 + random() * 1.8 }));
    if (!this.listo) return;
    this.b = FRASCOS.map((f, k) => ({ ...f, img: imgs[k], w: imgs[k].naturalWidth, h: imgs[k].naturalHeight, brillo: reflejos(imgs[k]), x: 0, y: 0, s: 0.5, rot: 0, dy: 0 }));
  }

  /** Reparte los frascos en el hueco: misma línea de suelo y tamaños equilibrados. */
  colocar(caja) {
    if (!this.listo) return;
    this.caja = caja;
    const W = this.P.w, suelo = caja.y + caja.h - 74, s = min((caja.h - 96) / 600, (W * 0.44) / this.b[1].w);
    this.b.forEach((b, i) => { b.s = s; b.x0 = W * (i ? 0.725 : 0.245); b.y0 = suelo - max(0, caja.h - 96 - 600 * s) * 0.45; });
  }

  /** Misterio: dos auras de niebla. Están donde luego saldrán los frascos, pero no cuentan nada de su forma. */
  velar(caja) { this.colocar(caja); this.fase = 'niebla'; this.t = 0; this.fondoA = 1; this.puffs.length = this.gotas.length = 0; }
  radio(caja) { return min(this.P.w * 0.205, caja.h * 0.3); }
  centros() { return this.listo ? this.b.map((b) => ({ x: b.x0, y: b.y0 - b.h * b.s * 0.5 })) : [0.25, 0.75].map((k) => ({ x: this.P.w * k, y: this.P.h * 0.45 })); }
  revelar() { this.fase = 'real'; this.t = 0; }
  /** Los frascos van a los extremos, apuntan al centro y pulsan. Devuelve los segundos que faltan para el primer pulso. */
  spray(caja) { this.caja2 = caja; this.fase = 'spray'; this.t = 0; this.fondoA = 0.6; return 1.5; }
  hide() { if (this.fase !== 'off') { this.fase = 'off'; this.t = 0; } this.fondoA = 0; this.puffs.length = this.gotas.length = 0; }

  /** Dónde está ahora mismo la boquilla, con giro, tamaño y rebote incluidos. */
  boquilla(k) {
    if (!this.listo) return { x: k ? this.P.w - 30 : 30, y: this.P.h * 0.4 };
    const b = this.b[k], z = b.s * (b.pop || 1), dx = (b.boquilla[0] - 0.5) * b.w * z, dy = (b.boquilla[1] - 1) * b.h * z, c = cos(b.rot), s = sin(b.rot);
    return { x: b.x + dx * c - dy * s, y: b.y + b.dy + dx * s + dy * c };
  }

  step(dt) {
    if (!this.on) return;
    this.t += dt; this.reloj = (this.reloj || 0) + dt;
    this.fondo += (this.fondoA - this.fondo) * (1 - exp(-dt * (this.fase === 'off' ? 5 : 1.3)));
    for (const m of this.motas) { m.y -= (m.v * dt) / this.P.h; if (m.y < 0) { m.y = 1; m.x = random(); } }
    if (!this.listo || this.fase === 'off') return;
    const { t, fase, reloj } = this, W = this.P.w;
    this.b.forEach((b, k) => {
      const vaiven = sin(reloj * 1.15 + b.fase);
      b.x = b.x0; b.y = b.y0; b.rot = 0; b.dy = 0; b.yaw = 0; b.a = 1;
      if (fase === 'real') {
        const e = smooth((t - 0.5) / 1.6);
        b.y = b.y0 - 6 * e - 7 * e * vaiven; b.yaw = 0.36 * e * sin(reloj * 0.72 + b.fase);
        b.pop = 1 + 0.09 * exp(-t * 5) * cos(t * 11);
        const u = this.suspiro(k); if (u >= 0 && u < 0.5) b.dy += 2.4 * exp(-u * 7) * cos(u * 16);
      } else if (fase === 'spray') {
        const c = this.caja2, e = smooth(t / 1.25), fin = smooth((t - 1.5 - FIN) / 1.3), s1 = b.s * 0.74, medio = (b.w * s1) / 2;
        const x1 = k ? W - medio * 0.72 : medio * 0.86, y1 = c.y + c.h * 0.74;
        b.pop = (b.s + (s1 - b.s) * e) / b.s;
        b.x = b.x0 + (x1 - b.x0) * e + (k ? 1 : -1) * fin * 70; b.y = b.y0 - 6 + (y1 - b.y0 + 6) * e - 5 * vaiven * (1 - e);
        b.rot = b.giro * e; b.a = 1 - fin;
        // Cada pulsación hunde el frasco, lo empuja hacia atrás y lo deja temblando
        for (const p of RAFAGAS) {
          const u = (t - 1.5 - p.t) / 0.34;
          if (p.k !== k || u < -0.35 || u > 1.6) continue;
          const g = p.f * (u < 0 ? smooth((u + 0.35) / 0.35) : exp(-u * 3) * cos(u * 10));
          b.dy += 5 * g; b.x += (k ? 1 : -1) * 7 * max(0, g); b.rot -= (k ? -1 : 1) * 0.05 * g;
        }
      } else b.pop = 1;
    });
    if (fase === 'spray') { for (const p of RAFAGAS) { const u = (t - 1.5 - p.t) / p.d; if (u > 0 && u < 1) this.emitir(dt, p.k, p.f * (1 - u * 0.45)); } }
    else if (fase === 'real') for (const k of [0, 1]) { const u = this.suspiro(k); if (u >= 0 && u < 0.26) this.emitir(dt, k, 0.42); }
    this.volar(this.puffs, dt, 1.9, 10); this.volar(this.gotas, dt, 1.35, 130);
  }

  /** Mientras se miran, los frascos se perfuman solos de vez en cuando, por turnos. Segundos desde la última vez (o -1). */
  suspiro(k) { const u = this.t - 2 - k * 1.5; return u < 0 ? -1 : u % 3; }

  /** Todo lo que hay en el aire: frena, cae un poco, ondula y, donde se cruzan los chorros, se arremolina. */
  volar(lista, dt, freno, peso) {
    const { t } = this, e = 1 / (1 + freno * dt), c = this.fase === 'spray' && this.cruce();
    for (let i = lista.length - 1; i >= 0; i--) {
      const q = lista[i];
      q.t += dt;
      if (q.t > q.vida) { lista[i] = lista.at(-1); lista.pop(); continue; }
      let ax = sin(q.y * 0.021 + t * 3.1 + q.z) * 210, ay = cos(q.x * 0.019 - t * 2.7 + q.z) * 180 + peso;
      if (c) { const dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy) + 12, g = exp(-(d * d) / 26000) * 900; ax -= (dy / d) * g + (dx / d) * g * 0.3; ay += (dx / d) * g - (dy / d) * g * 0.3; }
      q.vx = (q.vx + ax * dt) * e; q.vy = (q.vy + ay * dt) * e; q.x += q.vx * dt; q.y += q.vy * dt; q.an += q.giro * dt;
    }
  }

  /** Dirección de cada chorro: de la boquilla al punto donde se cruzan. */
  rumbo(k, n = this.boquilla(k)) {
    if (this.fase !== 'spray') return k ? -PI + 1.15 : -1.15; // a la vista: una nubecita hacia arriba
    const c = this.cruce(); return Math.atan2(c.y - n.y, c.x + (k ? -30 : 30) - n.x) + 0.1 * sin(this.t * 13 + k * 2); // el chorro barre un poco
  }
  cruce() { return { x: this.P.w / 2, y: this.caja2.y + this.caja2.h * 0.36 }; }

  emitir(dt, k, fuerza) {
    const n = this.boquilla(k), rumbo = this.rumbo(k, n), v0 = this.fase === 'spray' ? this.P.w * 0.9 : 260;
    const sale = (abre, v, o) => { const an = rumbo + (random() + random() - 1) * abre; return { k, x: n.x, y: n.y, vx: cos(an) * v, vy: sin(an) * v, t: 0, z: random() * TAU, an: random() * TAU, ...o }; };
    for (this.debe[k] += dt * 34 * fuerza; this.debe[k] >= 1; this.debe[k]--) {
      if (this.puffs.length < JIRONES) this.puffs.push(sale(0.36, v0 * (0.75 + random() * 0.65), { vida: 0.8 + random() * 0.7, r: (38 + random() * 50) * (0.55 + 0.45 * fuerza), giro: (random() - 0.5) * 7, i: (random() * 3) | 0 }));
    }
    for (this.debeG[k] += dt * 130 * fuerza; this.debeG[k] >= 1; this.debeG[k]--) {
      if (this.gotas.length < GOTAS) this.gotas.push(sale(0.62, v0 * (0.8 + random() * 1.5), { vida: 0.5 + random() * 1.1, r: 7 + random() * random() * 17, giro: 0, chispa: random() < 0.42 }));
    }
  }

  /** Fondo, neblina y frascos: van por detrás de las partículas. */
  draw(c, dpr) {
    if (!this.on || !this.bg) return;
    const { P, fondo, t, fase, reloj } = this, W = P.w * dpr, H = P.h * dpr;
    c.globalAlpha = fondo; c.drawImage(this.bg, 0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const k = i & 1, z = (190 + (i % 3) * 40) * dpr, x = (k ? 0.8 : 0.2) + 0.13 * sin(reloj * 0.16 + i * 2.1), y = 0.34 + 0.13 * i / 2 + 0.03 * sin(reloj * 0.21 + i);
      c.globalAlpha = fondo * (0.2 + 0.07 * sin(reloj * 0.4 + i * 1.7)); c.drawImage(this.niebla[k], x * W - z / 2, y * H * 0.9 - z / 2, z, z);
    }
    for (const m of this.motas) {
      const a = sin(reloj * m.w + m.f) * fondo * sin(m.y * PI);
      if (a < 0.05) continue;
      const z = m.s * dpr * (0.7 + 0.3 * a); c.globalAlpha = a * 0.8;
      c.drawImage(this.chispa[m.lado], (m.lado ? 0.53 + m.x * 0.47 : m.x * 0.47) * W - z / 2, (0.14 + m.y * 0.62) * H - z / 2, z, z);
    }
    c.globalCompositeOperation = 'source-over';
    if (fase === 'niebla' || (fase === 'real' && t < 0.5)) this.auras(c, dpr, fase === 'niebla' ? smooth(t / 2.2) : 1 - smooth(t / 0.5));
    if (this.listo && (fase === 'real' || fase === 'spray')) this.b.forEach((b, k) => this.frasco(c, dpr, b, k));
    c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0);
    if (fase === 'real' && t < 1.1) { // fogonazo del estallido
      c.globalCompositeOperation = 'lighter';
      this.centros().forEach((q, k) => { const z = (160 + 320 * out(t / 0.8)) * dpr; c.globalAlpha = 0.9 * (1 - smooth(t / 1.1)); c.drawImage(this.glow[k], q.x * dpr - z / 2, q.y * dpr - z / 2, z, z); });
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
  }

  /** Cada aura: jirones de niebla que giran a distinto ritmo alrededor de un corazón de luz que respira. */
  auras(c, dpr, fuerza) {
    const { reloj, P } = this, R = P.w * 0.2;
    c.globalCompositeOperation = 'lighter';
    this.centros().forEach((q, k) => {
      const s = k ? -1 : 1, cx = q.x + sin(reloj * 0.37 + k * 2) * 7, cy = q.y + cos(reloj * 0.45 + k * 3) * 10;
      for (let i = 0; i < 7; i++) {
        const an = s * reloj * (0.22 + (i % 3) * 0.09) + (i / 7) * TAU, d = R * (0.34 + 0.2 * sin(reloj * 0.5 + i * 1.9)), z = R * (1.5 + 0.35 * sin(reloj * 0.4 + i)) * dpr;
        c.globalAlpha = fuerza * (0.5 + 0.2 * sin(reloj * 0.7 + i * 2.3));
        c.drawImage(this.niebla[i === 6 ? 1 - k : k], (cx + cos(an) * d) * dpr - z / 2, (cy + sin(an) * d * 1.25) * dpr - z / 2, z, z);
      }
      const z = R * (1.15 + 0.12 * sin(reloj * 1.3 + k * 1.7)) * dpr;
      c.globalAlpha = fuerza * (0.34 + 0.1 * sin(reloj * 1.3 + k * 1.7)); c.drawImage(this.glow[k], cx * dpr - z / 2, cy * dpr - z / 2, z, z);
    });
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  frasco(c, dpr, b, k) {
    const { t, fase } = this, s = b.s * (b.pop || 1) * dpr, w = b.w * s, h = b.h * s;
    const cs = cos(b.rot), sn = sin(b.rot);
    c.setTransform(cs, sn, -sn, cs, b.x * dpr, (b.y + b.dy) * dpr);
    const a = (fase === 'real' ? smooth((t - 0.1) / 0.5) : 1) * b.a;
    if (a < 0.01) return;
    // Luz que rebota detrás del frasco: lo separa del fondo
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.34; c.drawImage(this.niebla[k], -w * 1.05, -h * 1.12, w * 2.1, h * 1.24); c.globalCompositeOperation = 'source-over';
    c.globalAlpha = a;
    girado(c, b.img, b, w, h);
    const ciclo = (t + (k ? 2.1 : 3.9)) % 5, u = ciclo / 1.5;
    if (u < 1) { c.globalCompositeOperation = 'lighter'; if (!b.rot) c.setTransform(1, 0, 0, 1, Math.round(b.x * dpr), Math.round((b.y + b.dy) * dpr)); girado(c, b.brillo[min(DESTELLOS - 1, (u * DESTELLOS) | 0)], b, w, h, true); c.globalCompositeOperation = 'source-over'; }
  }

  /** Bruma de los dos chorros, por delante. Se llama ya en modo 'lighter'. */
  drawFront(c, dpr) {
    if (!this.puffs.length && !this.gotas.length) return;
    for (const q of this.puffs) {
      const u = q.t / q.vida, z = (12 + q.r * 2.1 * out(u)) * dpr, cs = cos(q.an), sn = sin(q.an);
      c.globalAlpha = 0.95 * (1 - u) * (1 - u);
      c.setTransform(cs, sn, -sn, cs, q.x * dpr, q.y * dpr); c.drawImage(this.jiron[q.k][q.i], -z / 2, -z / 2, z, z);
    }
    for (const q of this.gotas) {
      const u = q.t / q.vida, a = (1 - u) * (q.chispa ? 0.35 + 0.65 * Math.abs(sin(q.t * 15 + q.z)) : 0.9);
      if (a < 0.05) continue;
      c.globalAlpha = a;
      if (q.chispa) { const z = q.r * 1.5 * dpr; c.setTransform(1, 0, 0, 1, q.x * dpr, q.y * dpr); c.drawImage(this.chispa[q.k], -z / 2, -z / 2, z, z); continue; }
      const v = Math.hypot(q.vx, q.vy) || 1, cs = q.vx / v, sn = q.vy / v, l = min(34, 4 + v * 0.055) * dpr, g = (1.6 + q.r * 0.1) * dpr;
      c.setTransform(cs, sn, -sn, cs, q.x * dpr, q.y * dpr); c.drawImage(this.gota[q.k], -l, -g / 2, l, g);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    // Fogonazo en la boquilla al arrancar cada ráfaga
    if (this.fase === 'spray') for (const p of RAFAGAS) {
      const u = this.t - 1.5 - p.t;
      if (u < 0 || u > 0.45) continue;
      const n = this.boquilla(p.k), z = (36 + 150 * out(u / 0.45)) * p.f * dpr;
      c.globalAlpha = 0.8 * (1 - u / 0.45); c.drawImage(this.glow[p.k], n.x * dpr - z / 2, n.y * dpr - z / 2, z, z);
    }
  }
}
