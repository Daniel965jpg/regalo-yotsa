// Motor de partículas ASCII. Una única población vive toda la sesión: cambiar de escena
// solo cambia sus objetivos, así que todo es siempre un morphing.
// Regla de rendimiento: dentro del bucle solo hay aritmética y drawImage de sprites ya pintados.
import { Fireworks } from './fireworks.js';
import { Castle } from './castle.js';
import { Perfumes, RAFAGAS, REMATE, TONOS } from './perfumes.js';
import { Bolsos } from './bolsos.js';
import { Glifos } from './glifos.js';

export const GLYPHS = '|!:.+*#';
export const G = Object.fromEntries([...GLYPHS].map((c, i) => [c, i]));
const CELL = 16, COLS = 64, LR = 8, LG = 8, LB = 6;
const { sin, cos, min, max, abs, random, PI } = Math;
const TAU = PI * 2;
const rnd = (a = 1, b = 0) => b + random() * (a - b);
const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const canvas = (w, h, fn) => {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  fn(cv.getContext('2d'), w, h);
  return cv;
};

/** Todos los glifos en todos los colores, pintados una sola vez durante la precarga. */
const buildAtlas = () => canvas(COLS * CELL, Math.ceil((GLYPHS.length * LR * LG * LB) / COLS) * CELL, (c) => {
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `700 ${CELL - 1}px "Space Mono", monospace`;
  let k = 0;
  for (let g = 0; g < GLYPHS.length; g++) for (let r = 0; r < LR; r++) for (let q = 0; q < LG; q++) for (let b = 0; b < LB; b++, k++) {
    c.fillStyle = `rgb(${(r / (LR - 1)) * 255},${(q / (LG - 1)) * 255},${(b / (LB - 1)) * 255})`;
    const dy = GLYPHS[g] === '*' ? 3 : GLYPHS[g] === '.' ? -4 : 0;
    c.fillText(GLYPHS[g], ((k % COLS) + 0.5) * CELL, (((k / COLS) | 0) + 0.5) * CELL + dy);
  }
});

/** Destello de diamante: núcleo nítido y cuatro puntas finas. */
const buildSpark = () => canvas(48, 48, (c) => {
  c.translate(24, 24);
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, 15);
  halo.addColorStop(0, 'rgba(225,238,255,.75)'); halo.addColorStop(0.35, 'rgba(200,222,255,.16)'); halo.addColorStop(1, 'rgba(200,220,255,0)');
  c.fillStyle = halo; c.fillRect(-24, -24, 48, 48);
  c.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(-1.7, 0); c.lineTo(0, -22); c.lineTo(1.7, 0); c.fill(); }
  c.beginPath(); c.arc(0, 0, 3.4, 0, TAU); c.fill();
});

/** Haz del faro: cono azul-blanco que se desvanece con la distancia. */
const buildBeam = () => canvas(512, 128, (c) => {
  for (let i = 0; i < 26; i++) {
    const g = c.createLinearGradient(0, 0, 512, 0);
    g.addColorStop(0, 'rgba(226,238,255,.085)'); g.addColorStop(0.35, 'rgba(170,203,255,.034)'); g.addColorStop(1, 'rgba(140,180,255,0)');
    const s = 4 + i * 2.3;
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 62); c.lineTo(512, 64 - s); c.lineTo(512, 64 + s); c.lineTo(0, 66); c.fill();
  }
});

const TIERS = [2, 1.6, 1.25];

export class Particles {
  constructor(cv) {
    this.cv = cv;
    this.c = cv.getContext('2d', { alpha: false });
    this.capa = new Glifos(cv);
    this.n = 4300;
    for (const k of ['x', 'y', 'vx', 'vy', 'tx', 'ty', 'tz', 'r', 'g', 'b', 'tr', 'tg', 'tb', 'a', 'ta', 's', 'ts', 'delay', 'seed', 'flash', 'm'])
      this[k] = new Float32Array(this.n);
    this.ch = new Uint8Array(this.n);
    this.on = new Uint8Array(this.n); // 1 = forma parte de la figura
    this.mode = 'float';
    this.ritmo = 16; this.aligera = 0;
    this.t = this.since = this.sparkle = this.energy = this.tier = 0;
    this.veil = this.veilTo = 1;
    this.pointer = { x: -999, y: -999, f: 0 };
    this.bins = this.casc = this.beam = this.spin = null;
    this.fireworks = new Fireworks(this);
    this.castle = new Castle(this);
    this.perfumes = new Perfumes(this);
    this.bolsos = new Bolsos(this);
    this.viaja = null;
    this.jet = new Uint8Array(this.n); // spray: 1-2 espera en su boquilla, 3-4 ya ha salido
    this.night = this.nightTo = this.trails = 0; this.lines = null;
    this.resize();
    for (let i = 0; i < this.n; i++) {
      this.seed[i] = random(); this.x[i] = rnd(this.w); this.y[i] = rnd(this.h); this.s[i] = 7;
    }
  }

  /** Pinta todos los sprites, una vez y con las fuentes ya cargadas. Por pasos: la barra de carga respira entre uno y otro. */
  prerender() {
    return [
      () => { this.atlas = buildAtlas(); },
      () => { this.spark = buildSpark(); this.cone = buildBeam(); this.fireworks.prerender(); },
      ...this.castle.prerender(),
      () => this.reunirLuces(),
    ];
  }

  /** Sprites de luz que salen a cientos: a cada uno le toca un número, y `luz` los pinta en la capa WebGL (o en 2D si no la hay). */
  reunirLuces() {
    const F = this.fireworks, { live: L, dots } = this.castle, luces = [], grupo = (n, fn) => { const i = luces.length; for (let k = 0; k < n; k++) luces.push(fn(k)); return i; };
    this.LUZ = {
      destello: grupo(1, () => [this.spark, 0, 0, 48]), punto: grupo(dots.length, (k) => [dots[k], 0, 0, dots[k].width]),
      gota: grupo(4, (k) => [L.drop, k * 24, 0, 24]), dron: grupo(L.dot.width / 48, (k) => [L.dot, k * 48, 0, 48]), ...F.luces(grupo),
    };
    this.luces = luces;
    this.capa.preparar(GLYPHS, luces, this.castle.mask);
  }

  /** Luz k centrada en (x, y), lado z, en píxeles reales. `detras`: la tapa la silueta del castillo. */
  luz(c, k, x, y, z, a, detras) {
    if (this.capa.activo) { (detras ? this.capa.fondo : this.capa.frente).pon(GLYPHS.length + k, 255, 255, 255, x, y, z, a > 1 ? 1 : a); return; }
    const [img, sx, sy, s] = this.luces[k];
    c.globalAlpha = a > 1 ? 1 : a; c.drawImage(img, sx, sy, s, s, x - z / 2, y - z / 2, z, z);
  }

  /** Regulador: si el móvil no llega, mientras las partículas se mueven se dibujan menos (la figura quieta siempre está entera). */
  regular(ms) {
    this.ritmo += (min(ms, 50) - this.ritmo) * 0.12;
    if (this.ritmo > 19) this.aligera = min(0.5, this.aligera + 0.012);
    else if (this.ritmo < 17.4) this.aligera = max(0, this.aligera - 0.003);
  }

  resize() {
    this.w = innerWidth; this.h = innerHeight;
    this.dpr = min(window.devicePixelRatio || 1, TIERS[this.tier]);
    const W = Math.round(this.w * this.dpr), H = Math.round(this.h * this.dpr);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; this.baked = false; }
  }
  setTier(k) { this.tier = max(0, min(TIERS.length - 1, k)); this.resize(); }

  begin(mode) {
    this.mode = mode;
    this.since = this.sparkle = 0;
    this.casc = this.beam = this.spin = this.viaja = null;
    this.veilTo = 1; this.nightTo = this.trails = 0; this.lines = null;
    this.castle.hide();
    this.petals = this.baked = this.spraying = false;
    this.doneAt = Infinity;
  }

  tint(i, c, k = 1) { this.tr[i] = min(255, c[0] * k); this.tg[i] = min(255, c[1] * k); this.tb[i] = min(255, c[2] * k); }

  dust(i, colors, alpha, share = 0.15) {
    this.on[i] = 0;
    this.tint(i, colors[(random() * colors.length) | 0]);
    this.ta[i] = random() < share ? rnd(alpha, alpha * 0.3) : 0;
    this.ts[i] = rnd(9, 5);
    this.delay[i] = rnd(0.5);
  }

  float(colors, alpha = 0.7) {
    this.begin('float');
    for (let i = 0; i < this.n; i++) { this.dust(i, colors, alpha, 0.19); this.ch[i] = (random() * 7) | 0; }
  }

  /** Hojas de otoño más estelas de perfume que bajan ondulando. */
  leaves(colors, aroma) {
    this.begin('leaves');
    const L = 80 * 26;
    for (let i = 0; i < this.n; i++) {
      this.on[i] = 0; this.delay[i] = rnd(0.6);
      if (i < L) {
        this.tint(i, colors[((i / 26) | 0) % colors.length], rnd(1.15, 0.75));
        this.ta[i] = 0.95; this.ts[i] = 7;
        this.ch[i] = [G['*'], G['+'], G['#'], G['|'], G['!']][(random() * 5) | 0];
      } else {
        const j = i - L, live = j < 14 * 90;
        this.tint(i, aroma[((j / 90) | 0) % aroma.length], rnd(1.1, 0.8));
        this.ta[i] = live ? 0.8 : 0; this.ts[i] = rnd(7, 5);
        this.ch[i] = [G['.'], G[':'], G['.'], G['+']][(random() * 4) | 0];
      }
    }
  }

  /** Dos nebulosas que giran despacio, cada una con sus colores; algún hilo de polvo cruza de una a otra. */
  auras(centros, radio, colores) {
    this.begin('auras');
    this.focos = centros; this.radius = radio;
    for (let i = 0; i < this.n; i++) {
      const live = i < 2900, k = i & 1, q = (i * 0.7548776) % 1;
      this.on[i] = live ? 1 : 0;
      this.tint(i, colores[k][(random() * colores[k].length) | 0], rnd(1.15, 0.55 + 0.4 * (1 - q)));
      this.ta[i] = live ? 0.95 * (1 - q * 0.62) : random() < 0.1 ? rnd(0.6, 0.2) : 0;
      this.ts[i] = rnd(8.5, 5); this.delay[i] = rnd(0.8);
      this.ch[i] = [G['.'], G['+'], G['*'], G[':'], G['.'], G['#']][(random() * 6) | 0];
    }
  }

  /** Alrededor del ramo 3D: las partículas que lo formaron se sueltan en cintas de sus colores y giran con él. */
  estela(ramo, colores) {
    this.begin('estela');
    this.ramo = ramo; this.foco = ramo.foco();
    for (let i = 0; i < this.n; i++) {
      const live = i < 800, q = (i * 0.6180339) % 1;
      this.on[i] = live ? 1 : 0;
      if (!live) { this.dust(i, colores, 0.8, 0.06); this.ch[i] = [G['.'], G['+'], G['*']][i % 3]; continue; }
      this.tint(i, colores[random() < 0.16 ? (random() * colores.length) | 0 : i % 6], rnd(1.1, 0.85));
      this.ta[i] = 0.95 * Math.pow(1 - q, 1.1); this.ts[i] = 10 - q * 4.5; this.delay[i] = rnd(1.2);
      this.ch[i] = [G['*'], G['+'], G['.'], G[':'], G['#'], G['.']][(random() * 6) | 0];
    }
  }

  /** La figura entera arranca y se va por la izquierda, cada vez más deprisa. */
  arranca() { this.viaja = { x: 0, v: 0, t: 0 }; this.baked = false; this.spin = null; }

  swirl(cx, cy) {
    this.begin('swirl');
    this.cx = cx; this.cy = cy;
  }

  /** Radar: ondas concéntricas con barrido y un eco que late donde está el dispositivo. */
  radar(cx, cy, color) {
    this.begin('radar');
    Object.assign(this, { cx, cy, radius: Math.hypot(this.w, this.h) * 0.5 });
    for (let i = 0; i < this.n; i++) {
      const live = i < 3000;
      this.on[i] = live ? 1 : 0;
      this.tint(i, color, rnd(1.1, 0.7));
      this.ta[i] = 0; this.ts[i] = 7.5; this.delay[i] = 0;
      this.ch[i] = [G['|'], G[':'], G['!'], G['+'], G['.']][i % 5];
    }
  }

  /** Órbitas inclinadas alrededor de un punto. */
  orbit(cx, cy, rx, ry, color) {
    this.begin('orbit');
    Object.assign(this, { cx, cy, rx, ry });
    for (let i = 0; i < this.n; i++) {
      if (i < 900) {
        this.on[i] = 1; this.tint(i, color, rnd(1.25, 0.55));
        this.ta[i] = 0.9; this.ts[i] = 7; this.delay[i] = 0; this.ch[i] = [G['.'], G['+'], G[':'], G['*']][i % 4];
      } else this.dust(i, [color, [244, 244, 240]], 0.6, 0.12);
    }
  }

  viz(cx, cy, radius, color, count = 3000) {
    this.begin('viz');
    Object.assign(this, { cx, cy, radius, count });
    for (let i = 0; i < this.n; i++) {
      const live = i < count, layer = i % 17;
      this.on[i] = live ? 1 : 0;
      const k = 0.45 + 0.75 * (layer / 17);
      this.tr[i] = min(255, color[0] * k + layer * 5); this.tg[i] = min(255, color[1] * k + layer * 5); this.tb[i] = min(255, color[2] * k + layer * 5);
      this.ta[i] = live ? 0.95 : 0; this.ts[i] = 7.5; this.delay[i] = rnd(0.5);
      this.ch[i] = [G['.'], G[':'], G['!'], G['|'], G['+'], G['*']][min(5, (layer / 3) | 0)];
    }
  }

  /**
   * Morphing hacia una figura.
   * spread: segundos que tarda en completarse · order: 'random' | 'up' (crece desde abajo) | 'down' (se dibuja desde arriba)
   * organic: irregularidad del crecimiento · spin: balanceo 3D (radianes) · petals: el polvo cae como pétalos
   */
  shape(points, { spread = 0.9, order = 'random', organic = 0, spin = 0, petals = false, dust = [[244, 244, 240]], dustAlpha = 0.35, dustShare = 0.15, lines = null } = {}) {
    this.begin('shape');
    if (lines) this.lines = { ...lines, spread, baja: order === 'down' };
    this.petals = petals;
    const pts = points.slice();
    for (let i = pts.length - 1; i > 0; i--) { const j = (random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9;
    for (const p of pts) { y0 = min(y0, p.y); y1 = max(y1, p.y); x0 = min(x0, p.x); x1 = max(x1, p.x); }
    this.y0 = y0; this.y1 = y1; this.x1 = x1;
    this.doneAt = spread + 3.4;
    const mid = (x0 + x1) / 2, hw = (x1 - x0) / 2 || 1;
    if (spin) this.spin = { amp: spin, cx: mid, hw, sa: 0 };
    for (let i = 0; i < this.n; i++) {
      const p = pts[i];
      if (!p) { this.dust(i, dust, dustAlpha, dustShare); if (petals) this.ch[i] = [G['*'], G['+'], G['*']][i % 3]; continue; }
      const u = (p.x - mid) / hw;
      this.on[i] = 1;
      this.tx[i] = p.x; this.ty[i] = p.y;
      this.tz[i] = Math.sqrt(max(0, 1 - u * u)) * hw * 0.5;
      this.tr[i] = p.r; this.tg[i] = p.g; this.tb[i] = p.b;
      this.ta[i] = p.a ?? 1; this.ts[i] = p.s; this.ch[i] = p.ch;
      const h = (y1 - p.y) / (y1 - y0 || 1);
      const wob = organic ? organic * (sin(p.x * 0.045 + 1) * 0.5 + sin(p.x * 0.021 + p.y * 0.03) * 0.5) * h : 0;
      this.delay[i] = (order === 'up' ? min(1, max(0, h + wob)) : order === 'down' ? 1 - h : random()) * spread + rnd(0.3);
    }
  }

  /** Entrada: las partículas llegan en espiral desde fuera de la pantalla, con estela, y forman la figura. */
  converge(points, color, opts = {}) {
    this.shape(points, { spread: 1.5, dustShare: 0.05, ...opts });
    this.trails = 1;
    const cx = this.w / 2, cy = this.h / 2, R = Math.hypot(this.w, this.h) * 0.5;
    for (let i = 0; i < this.n; i++) {
      if (!this.on[i]) continue;
      const an = random() * TAU, r = R * (0.75 + random() * 0.6), v = 240 + random() * 260, k = 0.6 + random() * 0.6;
      this.x[i] = cx + cos(an) * r; this.y[i] = cy + sin(an) * r;
      this.vx[i] = -sin(an) * v - cos(an) * v * 0.7; this.vy[i] = cos(an) * v - sin(an) * v * 0.7;
      this.r[i] = color[0] * k; this.g[i] = min(255, color[1] * k); this.b[i] = color[2] * k;
      this.a[i] = 0.9; this.s[i] = 7;
      this.delay[i] = 0.1 + 1.5 * random();
    }
  }

  /** Onda expansiva desde un punto: la figura se deshace hacia fuera. */
  scatter(cx, cy, force = 5) {
    for (let i = 0; i < this.n; i++) {
      const dx = this.x[i] - cx, dy = this.y[i] - cy, d = Math.hypot(dx, dy) + 8, v = force * (60 + random() * 90);
      this.vx[i] = (dx / d) * v; this.vy[i] = (dy / d) * v;
    }
  }

  /** Cada partícula sale despedida desde el centro que tiene más cerca. */
  explode(centers, force = 5) {
    for (let i = 0; i < this.n; i++) {
      let q = centers[0], m = 1e9;
      for (const c of centers) { const d = Math.hypot(this.x[i] - c.x, this.y[i] - c.y); if (d < m) { m = d; q = c; } }
      const dx = this.x[i] - q.x, dy = this.y[i] - q.y, v = force * (50 + random() * 110) * (1 + 60 / (m + 40));
      this.vx[i] = (dx / (m + 8)) * v; this.vy[i] = (dy / (m + 8)) * v;
    }
  }

  /** Dos chorros salen de las boquillas, se cruzan y lo que queda en el aire es la figura. */
  spray(points, opts) {
    const fin = REMATE, chorros = [0, 1].map((k) => RAFAGAS.filter((r) => r.k === k));
    this.shape(points, { spread: fin, ...opts });
    this.spraying = true;
    this.doneAt = fin + 4.6;
    for (let i = 0; i < this.n; i++) {
      this.jet[i] = 0;
      if (!this.on[i]) continue;
      const suyas = chorros[i & 1], q = this.delay[i] / (fin + 0.3), k = min(suyas.length - 1, max(0, Math.round(q * suyas.length - 0.5 + (random() - 0.5) * 0.9)));
      this.jet[i] = 1 + (i & 1);
      this.delay[i] = suyas[k].t + random() * suyas[k].d * 0.95;
      this.a[i] = 0;
    }
  }

  /** Suelta una partícula en la boquilla: gota de color vainilla/oro o púrpura/dorado. */
  soltar(i) {
    const k = this.jet[i] - 1, P = this.perfumes, n = P.boquilla(k), tono = TONOS[k][(random() * 3) | 0];
    const an = P.rumbo(k, n) + (random() + random() - 1) * 0.36, v = (this.w * 1.15) * (0.75 + random() * 0.75);
    this.jet[i] += 2;
    this.x[i] = n.x; this.y[i] = n.y; this.vx[i] = cos(an) * v; this.vy[i] = sin(an) * v;
    this.r[i] = tono[0]; this.g[i] = tono[1]; this.b[i] = tono[2]; this.s[i] = 5; this.a[i] = 0.95;
    if (random() < 0.1) { this.flash[i] = 1; this.m[i] = 1.2 + random() * 1.8; } // unas cuantas salen encendidas
  }

  burst(x, y, colors, n = 260) { this.fireworks.confetti(x, y, colors, n); }

  /** Las luces de la figura cambian de intensidad en cascada, de arriba abajo. */
  cascade(to, dur) {
    const from = this.casc ? this.casc.to : 1;
    this.casc = { t: 0, dur, from, to };
  }

  lighthouse(x, y) { this.beam = { x, y, a: 0, ang: 0.6 }; }

  /** La figura ya está quieta: se funde en una imagen y pintarla cuesta un solo drawImage. */
  bake() {
    this.layer ??= document.createElement('canvas');
    this.layer.width = this.cv.width; this.layer.height = this.cv.height;
    const c = this.layer.getContext('2d');
    for (let i = 0; i < this.n; i++) {
      if (!this.on[i]) continue;
      this.x[i] = this.tx[i]; this.y[i] = this.ty[i]; this.a[i] = this.ta[i];
      c.globalAlpha = this.ta[i];
      this.blit(this.ch[i], this.tr[i], this.tg[i], this.tb[i], this.x[i], this.y[i], this.ts[i], c);
    }
    this.baked = true;
  }

  step(dt) {
    dt = min(dt, 1 / 30);
    this.t += dt; this.since += dt;
    const { t, since, mode, w, h, pointer: P, x, y, vx, vy, on, seed, spin } = this;
    P.f *= Math.exp(-dt * 2.5);
    if (P.f < 0.02) P.f = 0;
    this.veil += (this.veilTo - this.veil) * (1 - Math.exp(-dt * 1.8));
    if (this.casc) this.casc.t += dt;
    this.night += (this.nightTo - this.night) * (1 - Math.exp(-dt * 1.6));
    this.castle.step(dt);
    this.perfumes.step(dt);
    this.bolsos.step(dt);
    const J = this.viaja;
    if (J) { J.t += dt; J.v += (60 + J.t * 520) * dt; J.x -= J.v * dt; this.bolsos.frente = this.x1 + J.x; }
    const calm = mode === 'shape' && !J && since > this.doneAt && !P.f && (!this.casc || this.casc.t > this.casc.dur + 0.7);
    if (!calm) this.baked = false; else if (!this.baked) this.bake();
    const baked = this.baked;
    if (this.beam) { this.beam.a = min(1, this.beam.a + dt * 0.5); this.beam.ang += dt * 0.95; }
    const kc = 1 - Math.exp(-dt * 3.2);
    const ease = min(1, since / 1.1), join = ease >= 1 ? 1 : ease * ease * 0.35;
    const sa = spin ? sin((since - 1) * 0.5) * spin.amp * smooth(since / 6) : 0, sc = cos(sa), ss = sin(sa);
    if (spin) spin.sa = sa;

    const remolino = this.spraying ? this.perfumes.cruce() : null;
    for (let i = 0; i < this.n; i++) {
      if (this.flash[i] > 0) this.flash[i] -= dt * this.m[i];
      if (baked && on[i]) continue;
      const live = since > this.delay[i];
      if (this.spraying && this.jet[i]) {
        if (!live) { this.a[i] = 0; continue; }
        if (this.jet[i] < 3) this.soltar(i);
        const age = since - this.delay[i];
        if (age < 0.4 + seed[i] * 0.45) { // vuelo libre: aún es bruma, y donde se cruzan los chorros se arremolina
          const e = 1 / (1 + 1.7 * dt), z = seed[i] * 40, dx = x[i] - remolino.x, dy = y[i] - remolino.y, d = Math.hypot(dx, dy) + 12, g = Math.exp(-(d * d) / 24000) * 2600;
          this.vx[i] = this.vx[i] * e + (sin(t * 9 + z) * 460 - (dy / d) * g - (dx / d) * g * 0.35) * dt; this.vy[i] = this.vy[i] * e + (cos(t * 8 + z) * 460 + 60 + (dx / d) * g - (dy / d) * g * 0.35) * dt;
          x[i] += this.vx[i] * dt; y[i] += this.vy[i] * dt;
          continue;
        }
      }
      if (live && since < this.delay[i] + 3) {
        this.r[i] += (this.tr[i] - this.r[i]) * kc; this.g[i] += (this.tg[i] - this.g[i]) * kc; this.b[i] += (this.tb[i] - this.b[i]) * kc;
        this.s[i] += (this.ts[i] - this.s[i]) * kc;
        if (mode !== 'radar') this.a[i] += (this.ta[i] - this.a[i]) * kc;
      }
      if (!on[i] && this.ta[i] === 0 && this.a[i] < 0.03 && mode !== 'swirl') { this.a[i] = 0; continue; }
      const sd = seed[i];
      let gx, gy;

      if (on[i] && mode === 'shape' && live) {
        const age = since - this.delay[i] - (this.spraying ? 0.4 + sd * 0.45 : 0);
        gx = this.tx[i]; gy = this.ty[i];
        if (spin) { gx = spin.cx + (gx - spin.cx) * sc + this.tz[i] * ss; gy += sa * (this.tx[i] - spin.cx) * 0.05; }
        if (J) { gx += J.x; gy += sin((J.x + this.tx[i] * 0.4) * 0.06) * min(1.6, J.v * 0.01); x[i] += (gx - x[i]) * 0.45; y[i] += (gy - y[i]) * 0.3; continue; }
        if (age > 2 && !P.f) { x[i] += (gx - x[i]) * 0.3; y[i] += (gy - y[i]) * 0.3; vx[i] = vy[i] = 0; continue; }
        const k = 30 * min(1, age / 0.9), dx = gx - x[i], dy = gy - y[i], curl = max(0, 1 - age / 1.1) * 7;
        this.push(i, dx * k - dy * curl, dy * k + dx * curl, 9, dt, P);
        continue;
      }
      if (on[i] && mode === 'radar') {
        const ring = i % 5, q = (since * 0.24 + ring / 5) % 1, an = sd * TAU;
        const r = q * this.radius + (i % 7) * 0.9;
        const sweep = (((an - t * 1.5) % TAU) + TAU) % TAU / TAU;
        let al = min(1, q * 9) * (1 - q) * (0.3 + 0.7 * sweep * sweep * sweep * sweep);
        gx = this.cx + cos(an) * r; gy = this.cy + sin(an) * r;
        if (i > 2700) { // eco
          const e = 5 + 13 * Math.sqrt(sd); gx = this.cx + cos(i) * e; gy = this.cy + sin(i) * e; al = 0.35 + 0.65 * abs(sin(t * 3.2));
        }
        this.a[i] += (al - this.a[i]) * (ease >= 1 ? 1 : 0.12);
        x[i] += (gx - x[i]) * join; y[i] += (gy - y[i]) * join;
        continue;
      }
      if (on[i] && mode === 'auras' && live) {
        const k = i & 1, q = (i * 0.7548776) % 1, giro = (k ? -1 : 1) * (0.5 - 0.34 * q), an = sd * TAU + t * giro, f = this.focos[k];
        const R = this.radius * (0.1 + 1.0 * Math.sqrt(q)) * (1 + 0.16 * sin(an * 3 + t * 0.6 + k * 2) + 0.09 * sin(an * 5 - t * 0.9) + 0.05 * sin(t * 1.3 + k));
        gx = f.x + cos(an) * R; gy = f.y + sin(an) * R * 1.22;
        if (i % 23 === 0) { const u = 0.5 + 0.5 * sin(t * 0.4 + sd * TAU), z = this.focos[1 - k]; gx += (z.x - f.x) * u; gy += sin(u * PI) * this.radius * (sd - 0.5) * 2.4; } // hilos que cruzan
        this.a[i] = this.ta[i] * ease * (0.62 + 0.38 * sin(t * (1 + sd * 2) + i));
        this.push(i, (gx - x[i]) * 26, (gy - y[i]) * 26, 9, dt, P);
        continue;
      }
      if (on[i] && mode === 'estela' && live) {
        // Por fuera de las cintas del propio ramo, más anchas y sueltas
        const R = this.ramo, k = i % 6, q = (i * 0.6180339) % 1, an = R.cola * (0.62 + 0.09 * k) + k * 1.047 - q * R.largo * 1.25;
        const rad = R.z * (1.22 + 0.13 * k + (sd - 0.5) * (0.05 + 0.3 * q)), sz = sin(an) * rad, alto = R.z * (0.34 * sin(an * 0.5 + k * 1.9) + ((sd * 17) % 1 - 0.5) * 0.22 * q);
        gx = this.foco.x + cos(an) * rad; gy = this.foco.y + sz * sin(R.elev) - alto * cos(R.elev);
        this.a[i] += (this.ta[i] * (0.6 + 0.4 * sin(t * (2 + sd * 4) + i)) * (sz > 0 ? 0.75 : 1) - this.a[i]) * kc;
        this.push(i, (gx - x[i]) * 30, (gy - y[i]) * 30, 9, dt, P);
        continue;
      }
      if (on[i] && mode === 'orbit') {
        const o = i % 3, an = sd * TAU + t * (0.5 + o * 0.16) * (o === 1 ? -1 : 1), spreadR = 1 + ((i * 7) % 11) * 0.008;
        const ox = cos(an) * this.rx * spreadR * (1 + o * 0.1), oy = sin(an) * this.ry * spreadR, til = (o - 1) * 0.42;
        gx = this.cx + ox * cos(til) - oy * sin(til); gy = this.cy + ox * sin(til) + oy * cos(til);
        x[i] += (gx - x[i]) * join; y[i] += (gy - y[i]) * join;
        this.s[i] = 6.5 + sin(an) * 2.2; this.a[i] = min(ease, 0.6 + 0.4 * sin(an));
        continue;
      }
      if (on[i] && mode === 'viz' && live) {
        const layer = i % 17, u01 = i / this.count, an = u01 * TAU + t * 0.12, u = abs(((u01 * 2) % 2) - 1);
        const amp = this.bins ? this.bins[min(this.bins.length - 1, (2 + u * 60) | 0)] / 255 : 0;
        const r = this.radius * (0.72 + 0.03 * sin(t * 1.4 + sd * 6) + this.energy * 0.16) + layer * (1.2 + amp * amp * this.radius * 0.055);
        this.push(i, (this.cx + cos(an) * r - x[i]) * 60, (this.cy + sin(an) * r - y[i]) * 60, 13, dt, P);
        continue;
      }
      if (mode === 'leaves') {
        if (i < 2080) {
          const leaf = (i / 26) | 0, j = i % 26, ls = (leaf * 0.6180339) % 1, l2 = (leaf * 0.7548776) % 1;
          const ly = ((l2 * (h + 160) + t * (26 + ls * 34)) % (h + 160)) - 80, lx = ls * w + sin(t * (0.6 + l2) + leaf) * 34;
          const rot = sin(t * (0.7 + ls) + leaf * 2) * 1.3 + leaf, flip = 0.35 + 0.65 * abs(cos(t * (0.8 + l2) + leaf));
          const q = j / 26, L = 13 + l2 * 12;
          let px = 0, py = L * (1 + (q - 0.86) * 4);
          if (q <= 0.86) { const v = ((j % 6) / 5) * 2 - 1, z = (((j / 6) | 0) / 3) * 2 - 1; py = v * L; px = z * L * 0.62 * (1 - v * v * 0.95) * flip; }
          const cs = cos(rot), sn = sin(rot);
          gx = lx + px * cs - py * sn; gy = ly + px * sn + py * cs;
        } else {
          const j = i - 2080, rib = (j / 90) | 0, q = (j % 90) / 90, r1 = (rib * 0.6180339) % 1;
          const len = h * 0.42, head = ((r1 * 1.7 * h + t * (30 + r1 * 16)) % (h + len * 1.4)) - len * 0.2;
          gy = head - q * len;
          gx = ((rib + 0.5) / 14) * w + sin(gy * 0.011 + t * 0.45 + rib * 2) * (18 + 34 * q) + sin(gy * 0.027 - t * 0.6 + rib) * 9 * q + (sd - 0.5) * (3 + q * 16);
          if (live) this.a[i] += (sin(q * PI) * 0.8 - this.a[i]) * kc;
        }
        const far = abs(gy - y[i]) > h * 0.4 && ease >= 1;
        const f = far ? 1 : ease >= 1 ? 0.35 : 0.06;
        x[i] += (gx - x[i]) * f; y[i] += (gy - y[i]) * f; vx[i] = vy[i] = 0;
        continue;
      }
      if (mode === 'swirl') {
        const dx = this.cx - x[i], dy = this.cy - y[i], d = Math.hypot(dx, dy) + 1, want = 30 + sd * 130;
        this.push(i, (dx / d) * (d - want) * 9 - (dy / d) * 760, (dy / d) * (d - want) * 9 + (dx / d) * 760, 2.6, dt, P);
        continue;
      }
      // polvo
      this.push(i, sin(y[i] * 0.011 + t * 0.35 + sd * 9) * 16 - (J ? J.v * 1.5 : 0), cos(x[i] * 0.013 - t * 0.3 + sd * 7) * 16 + (this.petals ? 34 : mode === 'estela' ? 14 : -4), 1.6, dt, P);
      if (x[i] < -12) x[i] = w + 10; else if (x[i] > w + 12) x[i] = -10;
      if (y[i] < -12) y[i] = h + 10; else if (y[i] > h + 12) y[i] = -10;
    }

    if (this.sparkle > 0 && mode === 'shape') {
      // Cada bombilla destella por su cuenta: ~0,1 s, sin patrón
      const k = this.sparkle * dt * 5200;
      for (let q = 0; q < k; q++) {
        const i = (random() * this.n) | 0;
        if (on[i] && this.flash[i] <= 0) { this.flash[i] = 1; this.m[i] = 7 + random() * 7; }
      }
    }
    this.fireworks.step(dt);
  }

  push(i, ax, ay, damp, dt, P) {
    if (P.f) {
      const dx = this.x[i] - P.x, dy = this.y[i] - P.y, d2 = dx * dx + dy * dy;
      if (d2 < 3000) { const q = (P.f * 1800 * (1 - d2 / 3000)) / (Math.sqrt(d2) + 6); ax += dx * q; ay += dy * q; }
    }
    const e = 1 / (1 + damp * dt);
    this.vx[i] = (this.vx[i] + ax * dt) * e; this.vy[i] = (this.vy[i] + ay * dt) * e;
    this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt;
  }

  draw() {
    const { c, dpr, casc, w, h } = this;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.fillStyle = '#000';
    // Estelas de la entrada: en vez de borrar del todo, se oscurece lo anterior
    const borra = this.trails && this.since < 3 ? 0.2 + 0.8 * smooth((this.since - 1.9) / 1.1) : this.viaja ? 0.4 : 1;
    c.globalAlpha = borra;
    c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.globalAlpha = 1;
    const baked = this.baked, castle = this.castle.a > 0.01;
    this.perfumes.draw(c, dpr);
    this.bolsos.draw(c, dpr);
    if (castle) { this.castle.drawSky(c, dpr); this.castle.drawBack(c, dpr); }
    if (this.lines) this.drawLines(c, dpr);
    if (baked) { c.globalAlpha = (casc ? casc.to : 1) * this.veil; if (this.spin) this.drawSpun(c, dpr); else c.drawImage(this.layer, 0, 0); c.globalAlpha = 1; }
    let last = 1;
    const capa = this.capa, gl = capa.activo; // con WebGL las partículas van todas juntas en su capa
    const span = this.y1 - this.y0 || 1, menos = gl ? 0 : this.aligera;
    for (let i = 0; i < this.n; i++) {
      if ((baked && this.on[i]) || this.seed[i] < menos) continue;
      let a = this.a[i] * this.veil;
      const X = this.x[i], Y = this.y[i];
      if (a < 0.04 || X < -9 || Y < -9 || X > w + 9 || Y > h + 9) continue;
      if (!this.on[i]) a *= 1 - this.night;
      else if (casc) a *= casc.from + (casc.to - casc.from) * smooth((casc.t - ((this.ty[i] - this.y0) / span) * casc.dur) / 0.6);
      if (gl) { this.punto(i, X, Y, a); continue; }
      a = ((a * 12 + 0.5) | 0) / 12;
      if (a !== last) { c.globalAlpha = a; last = a; }
      this.blit(this.ch[i], this.r[i], this.g[i], this.b[i], X, Y, this.s[i]);
    }
    c.globalCompositeOperation = 'lighter';
    if (this.beam) this.drawBeam(c, dpr);
    for (let i = 0; i < this.n; i++) {
      const f = this.flash[i];
      if (f <= 0) continue;
      const z = (5 + this.seed[i] * this.seed[i] * 17) * dpr;
      this.luz(c, 0, this.x[i] * dpr, this.y[i] * dpr, z, f > 0.6 ? 1 : f / 0.6);
    }
    this.perfumes.drawFront(c, dpr);
    if (castle) this.castle.drawFront(c, dpr); else this.fireworks.draw(c, dpr);
    capa.pintar(this.cv.width, this.cv.height, castle ? this.castle.tapa(dpr) : null, borra);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  /** Filigrana de la figura (celosía a línea fina, ya pintada): aparece de abajo arriba y sigue a la cascada de luces. */
  drawLines(c, dpr) {
    const { cv, x, y, w, h, spread } = this.lines, { casc } = this, N = casc || !this.baked ? 22 : 1;
    const sh = cv.height / N;
    for (let i = 0; i < N; i++) {
      const v = (i + 0.5) / N;
      let a = N === 1 ? 1 : smooth((this.since - 1.4 - (this.lines.baja ? v : 1 - v) * spread) / 1.6);
      if (casc) a *= casc.from + (casc.to - casc.from) * smooth((casc.t - v * casc.dur) / 0.6);
      a *= this.veil * (1 - this.night * 0.45) * (this.lines.fuerza ?? 1);
      if (a < 0.01) continue;
      c.globalAlpha = a;
      c.drawImage(cv, 0, i * sh, cv.width, sh, (x + (this.viaja?.x || 0)) * dpr, (y + v * h - h / N / 2) * dpr, w * dpr, (h / N) * dpr);
    }
    c.globalAlpha = 1;
  }

  /** Giro 3D de la figura fundida: tiras verticales recolocadas con la misma fórmula que las partículas. */
  drawSpun(c, dpr) {
    const { cx, hw, sa } = this.spin, sc = cos(sa), ss = sin(sa), N = 64, R = hw + 8, st = (R * 2) / N;
    const y = max(0, (this.y0 - 10) * dpr), H = min(this.layer.height - y, (this.y1 - this.y0 + 20) * dpr);
    const map = (d) => cx + d * sc + Math.sqrt(max(0, 1 - (d / hw) * (d / hw))) * hw * 0.5 * ss;
    let l = map(-R);
    for (let i = 0; i < N; i++) {
      const d = -R + i * st, r = map(d + st), sx = (cx + d) * dpr;
      if (r - l > 0.05 && sx >= 0 && sx + st * dpr <= this.layer.width) c.drawImage(this.layer, sx, y, st * dpr, H, l * dpr, y + sa * (d + st / 2) * 0.05 * dpr, (r - l) * dpr + 0.6, H);
      l = r;
    }
  }

  /** El faro real tiene dos haces opuestos: en 2D se alargan y acortan al girar, y deslumbran de frente. */
  drawBeam(c, dpr) {
    const { x, y, a, ang } = this.beam;
    for (const s of [0, PI]) {
      const q = cos(ang + s), front = sin(ang + s), len = max(0.05, abs(q)) * max(this.w, 380) * 1.05 * dpr;
      c.globalAlpha = a * (0.45 + 0.55 * abs(q));
      c.setTransform(q < 0 ? -1 : 1, 0, 0, 1, x * dpr, y * dpr);
      c.rotate(-0.07 - front * 0.05);
      const th = (70 + 30 * max(0, front)) * dpr;
      c.drawImage(this.cone, 0, -th / 2, len, th);
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (front > 0.8) { const z = (14 + 60 * (front - 0.8) * 5) * dpr; c.globalAlpha = a * (front - 0.8) * 5; c.drawImage(this.spark, x * dpr - z / 2, y * dpr - z / 2, z, z); }
    }
    c.globalAlpha = a;
    const z = 18 * dpr;
    c.drawImage(this.spark, x * dpr - z / 2, y * dpr - z / 2, z, z);
  }

  /** Lo mismo que blit (misma rejilla de píxeles y de colores), pero apuntado para la capa WebGL. */
  punto(i, x, y, a) {
    const z = this.s[i] * this.dpr, R = 255 / (LR - 1), V = 255 / (LG - 1), B = 255 / (LB - 1);
    this.capa.letras.pon(this.ch[i], (this.r[i] / R + 0.5 | 0) * R, (this.g[i] / V + 0.5 | 0) * V, (this.b[i] / B + 0.5 | 0) * B,
      ((x * this.dpr - z / 2) | 0) + z / 2, ((y * this.dpr - z / 2) | 0) + z / 2, z, a);
  }

  blit(ch, r, g, b, x, y, s, c = this.c) {
    const k = ((ch * LR + ((r * (LR - 1)) / 255 + 0.5 | 0)) * LG + ((g * (LG - 1)) / 255 + 0.5 | 0)) * LB + ((b * (LB - 1)) / 255 + 0.5 | 0);
    const z = s * this.dpr;
    c.drawImage(this.atlas, (k % COLS) * CELL, ((k / COLS) | 0) * CELL, CELL, CELL, (x * this.dpr - z / 2) | 0, (y * this.dpr - z / 2) | 0, z, z);
  }
}

/** Convierte una imagen o un dibujo procedural en puntos ASCII encajados en `box`. */
export function sample(src, box, { max: top = 3900, boost = 1.3 } = {}) {
  const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
  const k = min(box.w / sw, box.h / sh), W = sw * k, H = sh * k;
  const ox = box.x + (box.w - W) / 2, oy = box.y + (box.h - H) / 2;
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d', { willReadFrequently: true });
  const read = (cw, chh) => {
    cv.width = max(1, Math.round(W / cw)); cv.height = max(1, Math.round(H / chh));
    c.imageSmoothingQuality = 'high';
    c.drawImage(src, 0, 0, cv.width, cv.height);
    return c.getImageData(0, 0, cv.width, cv.height).data;
  };
  const solid = (d, i) => d[i + 3] > 110 && d[i] + d[i + 1] + d[i + 2] > 36;
  let d = read(4, 4), fill = 0;
  for (let i = 0; i < d.length; i += 4) if (solid(d, i)) fill++;
  const cell = max(3.1, Math.sqrt((fill * 16) / top) * 1.01), cw = cell * 0.88, chh = cell / 0.88;
  d = read(cw, chh);
  const out = [], f = (v) => min(255, v * boost + 14);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const i = (y * cv.width + x) * 4;
    if (!solid(d, i)) continue;
    const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, q = l + (random() - 0.5) * 0.22;
    const ch = q > 0.72 ? G['#'] : q > 0.52 ? G['*'] : q > 0.36 ? G['+'] : q > 0.2 ? G['|'] : q > 0.1 ? G['!'] : G[':'];
    out.push({ x: ox + (x + 0.5) * cw, y: oy + (y + 0.5) * chh, r: f(d[i]), g: f(d[i + 1]), b: f(d[i + 2]), ch, s: cell * 1.75 });
  }
  return out;
}
