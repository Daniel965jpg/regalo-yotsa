// Fuegos artificiales. Todo son sprites pintados una vez (glifo + halo) y objetos reciclados:
// cohete con chispas -> flash central -> figura. Tres figuras principales y dos de relleno:
//   doble     rayos finos de color cuyas puntas se abren en racimos blanco-dorado que titilan
//   kamuro    cohete lento y altísimo -> cúpula gigante de hilos dorados que caen despacio
//   corazon   corazón limpio rosa con otro dorado dentro
//   crisantemo / mini   esfera dorada con núcleo multicolor
const { sin, cos, min, max, random, PI } = Math;
const TAU = PI * 2;
const PAL = { blanco: [255, 246, 226], oro: [255, 205, 112], ambar: [236, 150, 60], rosa: [255, 84, 140], turquesa: [84, 232, 205], azul: [104, 150, 255], violeta: [190, 116, 255], verde: [150, 236, 110] };
const NAMES = Object.keys(PAL);
const COL = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const CORES = [['rosa', 'turquesa'], ['azul', 'violeta'], ['turquesa', 'oro'], ['violeta', 'rosa'], ['verde', 'azul']];
const H = 10; // posiciones guardadas por estrella
const S = 40;
const MAX = 620;
const SHOW = ['doble', 'crisantemo', 'kamuro', 'doble', 'corazon', 'mini', 'doble', 'kamuro', 'corazon'];
const PAUSE = { doble: 2.5, crisantemo: 2.3, kamuro: 4.4, corazon: 2.3, mini: 1.3 };
const RAYS = [['rosa', 'violeta'], ['turquesa', 'azul'], ['verde', 'turquesa'], ['azul', 'violeta'], ['rosa', 'ambar']];
// Cúpula: K = resistencia del aire, GRAV = peso; el hilo se calcula con la fórmula exacta, sin guardar historial
const K = 1.05, GRAV = 50, THREADS = 108, LINKS = 30, LAG = 0.037, DOME = 5.6;

/** Contorno de corazón con puntos equidistantes, en -1..1. */
const heart = (n) => {
  const at = (t) => [(16 * sin(t) ** 3) / 16, -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16];
  const pts = Array.from({ length: 721 }, (_, i) => at((i / 720) * TAU)), len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const out = [];
  for (let k = 0, i = 0; k < n; k++) { while (len[i] < (k / n) * len[720]) i++; out.push(pts[i]); }
  return out;
};
const HEART = heart(54), HEART_IN = heart(30);

export class Fireworks {
  constructor(engine) {
    this.e = engine;
    this.live = []; this.free = []; this.rockets = []; this.flashes = []; this.paper = []; this.tufts = []; this.domes = [];
    this.running = false; this.next = 0; this.count = 0;
  }

  prerender() {
    const mk = (w, fn, h = w) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); return cv; };
    // Una sola hoja: 8 colores x (estrella, cruz, chispa). Un único origen = la GPU agrupa todos los drawImage
    this.sheet = mk(S * NAMES.length, (c) => {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      NAMES.forEach((n, i) => {
        const [r, g, b] = PAL[n], rgba = (a) => `rgba(${r},${g},${b},${a})`;
        const halo = (R, a) => { const q = c.createRadialGradient(0, 0, 0, 0, 0, R); q.addColorStop(0, rgba(a)); q.addColorStop(0.3, rgba(a * 0.28)); q.addColorStop(1, rgba(0)); c.fillStyle = q; c.fillRect(-R, -R, R * 2, R * 2); };
        [['*', 26, 5], ['+', 20, 0], null].forEach((k, row) => {
          c.setTransform(1, 0, 0, 1, (i + 0.5) * S, (row + 0.5) * S);
          if (k) { halo(S / 2, 0.8); c.font = `700 ${k[1]}px "Space Mono", monospace`; c.fillStyle = `rgb(${(r + 510) / 3},${(g + 510) / 3},${(b + 510) / 3})`; c.fillText(k[0], 0, k[2]); } else { halo(8, 0.5); c.fillStyle = rgba(1); c.fillRect(-1.6, -2.6, 3.2, 5.2); }
        });
      });
    }, S * 3);
    this.boom = mk(256, (c) => { c.translate(128, 128); const q = c.createRadialGradient(0, 0, 0, 0, 0, 128); q.addColorStop(0, 'rgba(255,252,240,1)'); q.addColorStop(0.12, 'rgba(255,236,190,.55)'); q.addColorStop(0.45, 'rgba(255,190,110,.12)'); q.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = q; c.fillRect(-128, -128, 256, 256); });
    this.prerenderTufts(mk);
  }

  /** Racimos: diente de león blanco-dorado. Tres variantes que se alternan para que titile. */
  prerenderTufts(mk) {
    const T = 96;
    this.tuft = mk(T * 3, (c) => {
      for (let v = 0; v < 3; v++) {
        c.setTransform(1, 0, 0, 1, T * (v + 0.5), T / 2);
        const q = c.createRadialGradient(0, 0, 0, 0, 0, T / 2);
        q.addColorStop(0, 'rgba(255,248,226,.7)'); q.addColorStop(0.16, 'rgba(255,226,160,.22)'); q.addColorStop(1, 'rgba(255,200,110,0)');
        c.fillStyle = q; c.fillRect(-T / 2, -T / 2, T, T);
        const n = 17;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU + v * 0.37 + (random() - 0.5) * 0.16, r = T * (0.3 + random() * 0.15);
          for (let k = 0.22; k < 0.95; k += 0.16) { c.fillStyle = `rgba(255,214,136,${0.35 + k * 0.4})`; c.fillRect(cos(a) * r * k - 0.8, sin(a) * r * k - 0.8, 1.6, 1.6); }
          const z = 1.5 + ((i + v) % 3) * 0.75, x = cos(a) * r, y = sin(a) * r;
          c.fillStyle = 'rgba(255,238,196,.35)'; c.beginPath(); c.arc(x, y, z * 2, 0, TAU); c.fill();
          c.fillStyle = '#fffdf4'; c.fillRect(x - z, y - 0.6, z * 2, 1.2); c.fillRect(x - 0.6, y - z, 1.2, z * 2);
        }
      }
    }, T);
  }

  /** tempo < 1 acelera la cadencia. */
  start(area, show = SHOW, tempo = 1) { this.running = true; this.area = area; this.show = show; this.tempo = tempo; this.next = 0; this.count = 0; }
  stop() { this.running = false; }
  clear() {
    this.stop();
    for (const p of this.live) this.free.push(p);
    this.live.length = this.rockets.length = this.flashes.length = this.paper.length = this.tufts.length = this.domes.length = 0;
  }

  star(x, y, vx, vy, life, drag, g, size, col, kind, trail, crackle = 0, wait = 0) {
    if (this.live.length >= MAX) return;
    const p = this.free.pop() || { h: new Float32Array(H * 2) };
    Object.assign(p, { x, y, vx, vy, life, max: life, drag, g, size, col, kind, trail, crackle, wait, n: 0, tick: 0, split: 0 });
    this.live.push(p);
    return p;
  }

  sphere(x, y, n, v, jitter, o) {
    const off = random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU + (random() - 0.5) * 0.07, q = v * (1 - jitter * random());
      this.star(x, y, cos(a) * q, sin(a) * q, o.life * (0.85 + random() * 0.3), o.drag, o.g, o.size, o.col[i % o.col.length], o.kind, o.trail, o.crackle);
    }
  }

  explode(x, y, type) {
    const R = min(this.e.w, 460);
    this.flashes.push({ x, y, t: 0, z: type === 'mini' ? 0.5 : 1 });
    if (type === 'doble') {
      const col = RAYS[(random() * RAYS.length) | 0], n = 46, off = random() * TAU;
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * TAU + (random() - 0.5) * 0.08, q = R * (i % 3 ? 1.12 : 0.74) * (0.9 + random() * 0.16);
        const p = this.star(x, y, cos(a) * q, sin(a) * q, 0.95 + random() * 0.4, 2, 20, 10, col[i % 2], 'plus', 10);
        if (p) p.split = i % 3 ? 1 : 0.7;
      }
      this.sphere(x, y, 16, R * 0.26, 0.3, { life: 1.1, drag: 2, g: 20, size: 10, col: ['blanco'], kind: 'star', trail: 0 });
      return;
    }
    if (type === 'kamuro') {
      const vx = new Float32Array(THREADS), vy = new Float32Array(THREADS), ph = new Float32Array(THREADS);
      for (let i = 0; i < THREADS; i++) { // direcciones repartidas por una esfera y vistas de frente
        const z = 1 - (2 * (i + 0.5)) / THREADS, r = Math.sqrt(1 - z * z), a = i * 2.39996, v = R * 0.5 * K * (0.93 + random() * 0.14);
        vx[i] = cos(a) * r * v; vy[i] = z * v - 16; ph[i] = random();
      }
      this.domes.push({ x, y, t: 0, vx, vy, ph });
      this.flashes.push({ x, y, t: -0.05, z: 1.7 });
      return;
    }
    if (type === 'corazon') {
      const D = 2.6, z = R * 0.19 * D, o = { life: 2.5, drag: D, g: 9 };
      for (const [hx, hy] of HEART) this.star(x, y, hx * z, hy * z, o.life, o.drag, o.g, 14, 'rosa', 'star', 3);
      for (const [hx, hy] of HEART_IN) this.star(x, y, hx * z * 0.6, hy * z * 0.6, o.life * 0.9, o.drag, o.g, 10, 'oro', 'plus', 0);
      return;
    }
    const k = type === 'mini' ? 0.55 : 1, core = CORES[(random() * CORES.length) | 0];
    this.sphere(x, y, k < 1 ? 26 : 58, R * 1.25 * k, 0.1, { life: 2.5, drag: 2.1, g: 26, size: 17 * (0.7 + k * 0.3), col: ['blanco'], kind: 'star', trail: k < 1 ? 5 : 9, crackle: 0.5 });
    this.sphere(x, y, k < 1 ? 14 : 36, R * 0.86 * k, 0.16, { life: 2.2, drag: 2.1, g: 28, size: 11, col: ['oro'], kind: 'plus', trail: 6, crackle: 0.2 });
    // núcleo: racimos de color, como en la referencia
    const n = k < 1 ? 3 : 7;
    for (let q = 0; q < n; q++) {
      const a = (q / n) * TAU + random() * 0.6, d = R * 0.34 * k * (q ? 1 : 0), col = [core[q % 2]];
      for (let i = 0; i < 15; i++) {
        const b = random() * TAU, z = Math.sqrt(random()) * R * 0.22 * k;
        this.star(x, y, cos(a) * d + cos(b) * z, sin(a) * d + sin(b) * z, 1.7 + random() * 0.9, 2, 22, 9.5, col[0], i % 3 ? 'plus' : 'star', 0);
      }
    }
  }

  confetti(x, y, colors, n) {
    for (let i = 0; i < n && this.paper.length < 420; i++) {
      const a = random() * TAU, v = 120 + random() * 460, life = 1.4 + random() * 1.5;
      this.paper.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 120, c: colors[i % colors.length], ch: (random() * 7) | 0, s: 8 + random() * 5, life, max: life });
    }
  }

  step(dt) {
    if (this.running && (this.next -= dt) <= 0) {
      const A = this.area, type = this.show[this.count % this.show.length], big = type === 'kamuro';
      this.count++;
      this.next = PAUSE[type] * this.tempo;
      const side = big ? 0.5 : this.count % 2 ? 0.32 : 0.68;
      const x = A.x + A.w * (side + (random() - 0.5) * 0.24), ty = A.y + A.h * (big ? 0.2 : 0.18 + random() * 0.3);
      this.rockets.push({ x, y: this.e.h + 10, x0: x, ty, from: this.e.h + 10, t: 0, dur: big ? 2.9 : 1.25 + random() * 0.25, type, tick: 0 });
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      const u = min(1, r.t / r.dur), big = r.type === 'kamuro', e = 1 - Math.pow(1 - u, big ? 1.7 : 2.2);
      r.y = r.from + (r.ty - r.from) * e; r.x = r.x0 + sin(u * 5) * 3;
      if ((r.tick += dt) > 0.022) { r.tick = 0; this.star(r.x, r.y + 4, (random() - 0.5) * 26, 34 + random() * 50, 0.35 + random() * 0.4, 1.5, 60, 9, random() < 0.3 ? 'blanco' : 'ambar', 'dot', 0); }
      // La bomba grande sube arrastrando una cola de oro muy densa
      if (big && r.tick === 0) for (let q = 0; q < 3; q++) this.star(r.x + (random() - 0.5) * 3, r.y + 4 + q * 3, (random() - 0.5) * 20, 24 + random() * 46, 0.7 + random() * 0.8, 1.3, 46, q ? 7 : 11, q ? 'oro' : 'blanco', q ? 'dot' : 'plus', 0);
      if (u >= 1) { this.rockets.splice(i, 1); this.explode(r.x, r.y, r.type); }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) if ((this.flashes[i].t += dt) > 0.42) this.flashes.splice(i, 1);
    const L = this.live;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      if (p.wait > 0) { p.wait -= dt; continue; }
      p.life -= dt;
      if (p.life <= 0) {
        const last = L.pop();
        if (last !== p) L[i] = last;
        this.free.push(p);
        if (p.split) this.tufts.push({ x: p.x, y: p.y, vx: p.vx * 0.4, vy: p.vy * 0.4, t: 0, dur: 1.5 + random() * 0.9, z: (34 + random() * 24) * p.split, v: (random() * 3) | 0 });
        if (p.crackle && random() < p.crackle) for (let q = 0; q < 3; q++) this.star(p.x, p.y, (random() - 0.5) * 70, (random() - 0.5) * 70, 0.16 + random() * 0.24, 2, 30, 8, 'blanco', 'dot', 0, 0, random() * 0.35);
        continue;
      }
      if (p.trail && (p.tick += dt) > 0.042) {
        p.tick = 0;
        p.h.copyWithin(2, 0, (H - 1) * 2); p.h[0] = p.x; p.h[1] = p.y;
        if (p.n < H) p.n++;
      }
      const e = 1 / (1 + p.drag * dt);
      p.vx *= e; p.vy = p.vy * e + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = this.tufts.length - 1; i >= 0; i--) {
      const f = this.tufts[i];
      if ((f.t += dt) > f.dur) { this.tufts[i] = this.tufts[this.tufts.length - 1]; this.tufts.pop(); continue; }
      f.vx *= 1 - 1.6 * dt; f.vy = f.vy * (1 - 1.6 * dt) + 20 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
    }
    for (let i = this.domes.length - 1; i >= 0; i--) if ((this.domes[i].t += dt) > DOME) this.domes.splice(i, 1);
    for (let i = this.paper.length - 1; i >= 0; i--) {
      const p = this.paper[i], e = 1 / (1 + 2 * dt);
      if ((p.life -= dt) <= 0) { this.paper[i] = this.paper[this.paper.length - 1]; this.paper.pop(); continue; }
      p.vx *= e; p.vy = p.vy * e + 230 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }

  /** Sus sprites para la hoja común: por color, estrella / cruz / chispa; y los tres racimos. */
  luces(grupo) {
    const n = NAMES.length;
    return { estrella: grupo(n, (k) => [this.sheet, k * S, 0, S]), cruz: grupo(n, (k) => [this.sheet, k * S, S, S]), chispa: grupo(n, (k) => [this.sheet, k * S + 12, S * 2 + 12, 16]), racimo: grupo(3, (k) => [this.tuft, k * 96, 0, 96]) };
  }

  /** `detras`: el castillo los tapa. */
  draw(c, dpr, detras) {
    for (const f of this.flashes) {
      if (f.t < 0) continue;
      const u = f.t / 0.42, z = 300 * f.z * (0.5 + u * 0.7) * dpr;
      c.globalAlpha = (1 - u) * (1 - u);
      c.drawImage(this.boom, f.x * dpr - z / 2, f.y * dpr - z / 2, z, z);
    }
    const E = this.e, L = E.LUZ, zt = Math.round(6.5 * dpr), en = (v, z) => ((v - z / 2) | 0) + z / 2; // en: encaja a píxel entero
    for (const d of this.domes) this.drawDome(c, dpr, d, detras);
    // Primero todas las estelas y luego todas las cabezas
    for (const p of this.live) {
      const k = min(p.n, p.trail);
      if (!k || p.wait > 0) continue;
      const a = min(1, (p.life / p.max) * 2.2) * 0.72, luz = L.chispa + COL[p.col === 'blanco' ? 'oro' : p.col];
      for (let i = 0; i < k; i++) {
        E.luz(c, luz, en(p.h[i * 2] * dpr, zt), en(p.h[i * 2 + 1] * dpr, zt), zt, a * (1 - i / k), detras);
      }
    }
    for (const p of this.live) {
      if (p.wait > 0) continue;
      const u = p.life / p.max, tw = p.kind === 'star' && u < 0.45 ? 0.45 + random() * 0.55 : 1, a = min(1, u * 2.2) * tw, k = COL[p.col];
      if (p.kind === 'dot') E.luz(c, L.chispa + k, en(p.x * dpr, zt), en(p.y * dpr, zt), zt, a, detras);
      else E.luz(c, (p.kind === 'star' ? L.estrella : L.cruz) + k, p.x * dpr, p.y * dpr, p.size * dpr * 1.35, a, detras);
    }
    for (const f of this.tufts) {
      const u = f.t / f.dur, dim = u > 0.4 && random() < u * 0.75;
      const z = f.z * (0.25 + 0.75 * (1 - Math.exp(-f.t * 7))) * dpr, v = (f.v + ((f.t * 14) | 0)) % 3;
      E.luz(c, L.racimo + v, f.x * dpr, f.y * dpr, z, min(1, (1 - u) * 1.7) * (dim ? 0.18 : 0.8 + random() * 0.2), detras);
    }
    for (const p of this.paper) { c.globalAlpha = min(1, (p.life / p.max) * 1.8); this.e.blit(p.ch, p.c[0], p.c[1], p.c[2], p.x, p.y, p.s); }
  }

  /** Kamuro: cada hilo son LINKS puntos de su propia trayectoria exacta, del más nuevo al más viejo. */
  drawDome(c, dpr, d, detras) {
    const E = this.e, q0 = E.LUZ.chispa, gold = q0 + COL.oro, amber = q0 + COL.ambar, white = q0 + COL.blanco, step = this.e.tier ? 2 : 1;
    const fade = min(1, (DOME - d.t) / 2.2), late = max(0, d.t / DOME - 0.45), vt = GRAV / K;
    for (let j = LINKS - 1; j >= 0; j -= step) {
      const t = d.t - j * LAG;
      if (t <= 0) continue;
      const q = (1 - Math.exp(-K * t)) / K, fall = vt * (t - q), k = 1 - j / LINKS;
      const z = Math.round((j ? 5.5 + k * 2.4 : 11) * dpr), luz = j === 0 ? white : k > 0.4 ? gold : amber, a = fade * (0.16 + 0.84 * k);
      for (let i = 0; i < THREADS; i++) {
        if (late && (((d.ph[i] * 97 + j * 13 + ((d.t * 16) | 0) * 7) | 0) % 10) / 10 < late * 1.5) continue; // al apagarse titila
        E.luz(c, luz, (((d.x + d.vx[i] * q) * dpr - z / 2) | 0) + z / 2, (((d.y + d.vy[i] * q + fall) * dpr - z / 2) | 0) + z / 2, z, a, detras);
      }
    }
  }
}
