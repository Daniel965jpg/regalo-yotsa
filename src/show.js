// Espectáculo nocturno sobre el castillo: láseres, traca (ráfagas, abanicos y palmeras), drones y fuentes.
// Todo son sprites pintados una vez en la precarga; en el bucle solo hay aritmética y drawImage.
// Una explosión entera es un sprite que crece y se apaga (3 drawImage), por eso puede haber muchísimas a la vez.
const { sin, cos, min, max, abs, random, PI, exp, hypot, atan2 } = Math;
const TAU = PI * 2;
const clamp = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u);
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const make = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return cv; };

/* ---------- Guion ---------- */
const START = 8.5;                    // segundos de castillo antes de que despeguen los drones
const FLY = 2.6;                      // vuelo de una figura a otra
const ACTS = [['rosa', 11], ['emblema', 10], ['reloj', 10.5], ['halo', 12]]; // el halo es la traca final
const LOOP = ACTS.reduce((t, a) => t + a[1], 0);

/* ---------- Colores ---------- */
const INK = { rojo: [255, 46, 74], verde: [84, 255, 120], cian: [120, 226, 255], rosa: [255, 104, 188], morado: [184, 96, 255], oro: [255, 206, 104], blanco: [255, 250, 236] };
const KEYS = Object.keys(INK), ID = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const WATER = [[84, 156, 255], [255, 96, 176], [170, 96, 255], [255, 198, 92]];
const BLOOM = ['oro', 'rosa', 'cian', 'morado', 'verde', 'rojo', 'blanco'];
const rgba = ([r, g, b], a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const light = (c, k = 0.6) => c.map((v) => v + (255 - v) * k);

/* ---------- Figuras de los drones ---------- */
const N = 210;
/** Reparte n puntos a distancias iguales sobre varios trazos SVG [d, color]. Coordenadas en -1..1. */
function trace(list, n) {
  const paths = list.map(([d, c]) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); return [p, c, p.getTotalLength()]; });
  const gap = paths.reduce((t, p) => t + p[2], 0) / n, out = [];
  let carry = gap / 2;
  for (const [p, c, L] of paths) { let q = carry; for (; q < L; q += gap) { const o = p.getPointAtLength(q); out.push([o.x, o.y, 0, ID[c]]); } carry = q - L; }
  while (out.length < n) out.push([...out[(random() * out.length) | 0]]);
  return out.slice(0, n);
}
const circle = (x, y, r) => `M${x - r},${y}a${r},${r} 0 1 0 ${r * 2},0a${r},${r} 0 1 0 ${-r * 2},0`;
const heart = (x, y, s) => `M${x},${y + s * 0.95}C${x - s * 1.7},${y - s * 0.2} ${x - s * 0.85},${y - s * 1.35} ${x},${y - s * 0.4}C${x + s * 0.85},${y - s * 1.35} ${x + s * 1.7},${y - s * 0.2} ${x},${y + s * 0.95}`;

const FIGURES = {
  rosa: () => trace([
    ['M-.42,-.6C-.5,-.2 -.24,-.03 0,-.01C.24,-.03 .5,-.2 .42,-.6', 'rojo'],
    ['M-.42,-.6C-.3,-.7 -.14,-.6 -.05,-.42C0,-.3 0,-.14 0,-.01', 'rojo'],
    ['M.42,-.6C.28,-.66 .1,-.56 -.04,-.4', 'rojo'],
    ['M-.36,-.64C-.36,-.9 -.12,-1 .02,-.9C.16,-1 .38,-.9 .37,-.64', 'rojo'],
    ['M-.22,-.6C-.24,-.82 .2,-.86 .2,-.64C.2,-.5 -.06,-.48 -.09,-.62C-.1,-.74 .08,-.76 .08,-.64', 'rosa'],
    ['M-.18,-.06C-.22,.06 -.3,.1 -.36,.12M.18,-.06C.22,.06 .3,.1 .36,.12', 'verde'],
    ['M0,.02C.07,.3 -.07,.62 .03,1', 'verde'],
    ['M.01,.5C-.14,.26 -.4,.24 -.54,.36C-.4,.54 -.16,.6 .01,.5', 'verde'],
    ['M-.01,.74C.14,.5 .38,.48 .5,.58C.38,.76 .16,.84 -.01,.74', 'verde'],
  ], N),
  emblema: () => trace([
    [circle(0, 0.22, 0.5), 'cian'], [circle(-0.52, -0.42, 0.3), 'cian'], [circle(0.52, -0.42, 0.3), 'cian'],
    [heart(0, 0.24, 0.24), 'rosa'], [heart(-0.84, 0.42, 0.13), 'rojo'], [heart(0.84, 0.42, 0.13), 'rojo'], [heart(0, -0.72, 0.12), 'rosa'],
  ], N),
  reloj: () => { // superficie de revolución: gira de verdad
    const out = [], ring = (n, y, r, c) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push([cos(a) * r, y, sin(a) * r, ID[c]]); } };
    ring(26, -0.9, 0.56, 'morado'); ring(26, 0.9, 0.56, 'morado'); ring(20, -0.79, 0.5, 'morado'); ring(20, 0.79, 0.5, 'morado');
    for (let m = 0; m < 6; m++) for (let k = 0; k < 15; k++) { const y = -0.72 + (k / 14) * 1.44, r = 0.055 + 0.42 * Math.pow(abs(y) / 0.72, 0.8), a = (m / 6) * TAU; out.push([cos(a) * r, y, sin(a) * r, ID.verde]); }
    for (let i = out.length; i < N; i++) { const q = i % 4; if (q === 0) out.push([0, NaN, i / N, ID.blanco]); else { const y = q === 1 ? -0.5 + random() * 0.24 : 0.72 - random() * random() * 0.42, r = (q === 1 ? abs(y) * 0.5 : (y - 0.24) * 0.75) * Math.sqrt(random()), a = random() * TAU; out.push([cos(a) * r, y, sin(a) * r, ID.rosa]); } }
    return out;
  },
  halo: () => Array.from({ length: N }, (_, i) => [((i / 3) | 0) / (N / 3 - 1), i % 3, 0, i % 3 === 1 ? ID.blanco : ID.oro]),
};

export class Show {
  constructor(castle) {
    this.k = castle; this.e = castle.e;
    this.bursts = []; this.comets = []; this.petals = [];
    this.seed = Array.from({ length: N }, () => [random(), random(), random()]);
    this.reset();
  }

  reset() { this.on = false; this.t = 0; this.calm = false; this.act = -1; this.bursts.length = this.comets.length = this.petals.length = 0; this.tb = 0; this.tf = 1.5; this.tp = 2; this.tl = 0; }

  prerender() {
    const S = 48;
    // Drones: punto nítido con halo de neón, un color por columna
    this.dot = make(S * KEYS.length, S, (c) => KEYS.forEach((k, i) => {
      c.setTransform(1, 0, 0, 1, (i + 0.5) * S, S / 2);
      const q = c.createRadialGradient(0, 0, 0, 0, 0, S / 2); q.addColorStop(0, rgba(INK[k], 0.95)); q.addColorStop(0.2, rgba(INK[k], 0.55)); q.addColorStop(0.5, rgba(INK[k], 0.13)); q.addColorStop(1, rgba(INK[k], 0));
      c.fillStyle = q; c.fillRect(-S / 2, -S / 2, S, S);
      c.fillStyle = rgba(light(INK[k], 0.72), 1); c.beginPath(); c.arc(0, 0, 4.6, 0, TAU); c.fill();
    }));
    // Explosiones: fila 0 = rayos recién abiertos, fila 1 = puntas que titilan
    const B = this.B = 256;
    this.bloom = make(B * BLOOM.length, B * 2, (c) => BLOOM.forEach((k, i) => {
      const col = INK[k], rays = 46;
      c.lineCap = 'round';
      for (let row = 0; row < 2; row++) {
        c.setTransform(1, 0, 0, 1, (i + 0.5) * B, (row + 0.5) * B);
        for (let r = 0; r < rays; r++) {
          const a = (r / rays) * TAU + (random() - 0.5) * 0.1, L = B * (r % 3 === 0 ? 0.32 : 0.46) * (0.88 + random() * 0.12), x = cos(a), y = sin(a);
          if (row === 0) {
            const g = c.createLinearGradient(x * L * 0.16, y * L * 0.16, x * L, y * L); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.6, rgba(col, 0.55)); g.addColorStop(1, rgba(light(col), 1));
            c.strokeStyle = g; c.lineWidth = 2.1; c.beginPath(); c.moveTo(x * L * 0.16, y * L * 0.16); c.lineTo(x * L, y * L); c.stroke();
          } else for (let d = 0.62; d <= 1.001; d += 0.095) { // estela punteada
            const z = d > 0.98 ? 2.7 : 1.15; c.fillStyle = rgba(d > 0.98 ? light(col, 0.75) : col, d > 0.98 ? 1 : (d - 0.5) * 1.5);
            c.beginPath(); c.arc(x * L * d, y * L * d, z, 0, TAU); c.fill();
          }
        }
      }
    }));
    // Cometa: cabeza blanca y cola que se deshace en chispas
    this.tail = make(256, 24 * 2, (c) => ['oro', 'rosa'].forEach((k, i) => {
      const y = 24 * i + 12, g = c.createLinearGradient(0, 0, 250, 0); g.addColorStop(0, rgba(INK[k], 0)); g.addColorStop(0.55, rgba(INK[k], 0.34)); g.addColorStop(1, rgba(light(INK[k], 0.55), 1));
      c.fillStyle = g; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(170, y - 1.5, 244, y - 3.6); c.arc(246, y, 3.8, -PI / 2, PI / 2); c.quadraticCurveTo(170, y + 1.5, 0, y); c.fill();
      for (let q = 0; q < 70; q++) { const u = random(); c.fillStyle = rgba(light(INK[k], 0.4), u * 0.9); const s = 0.8 + random() * 1.6; c.fillRect(u * 240, y + (random() - 0.5) * 17 * (1 - u * 0.75) - s / 2, s, s); }
    }));
    this.laser = WATER.map((col) => make(16, 512, (c) => {
      for (const [w, a] of [[14, 0.1], [7, 0.2], [2.4, 0.95]]) { const g = c.createLinearGradient(0, 512, 0, 0); g.addColorStop(0, rgba(light(col, 0.5), a)); g.addColorStop(0.5, rgba(light(col, 0.15), a * 0.6)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(8 - w / 2, 0, w, 512); }
    }));
    // Resplandor del halo: arco de neón dorado que se estira hasta su tamaño
    this.halo = make(512, 384, (c) => { c.translate(256, 256); for (const [w, a] of [[64, 0.035], [40, 0.06], [22, 0.11], [9, 0.26], [2.6, 0.75]]) { c.strokeStyle = rgba(light(INK.oro, w < 4 ? 0.7 : 0.1), a); c.lineWidth = w; c.beginPath(); c.arc(0, 0, 200, PI * 0.94, PI * 2.06); c.stroke(); } });
    // Agua: gota y penacho por color
    this.drop = make(24 * 4, 24, (c) => WATER.forEach((col, i) => { c.setTransform(1, 0, 0, 1, i * 24 + 12, 12); const q = c.createRadialGradient(0, 0, 0, 0, 0, 12); q.addColorStop(0, rgba(light(col, 0.8), 1)); q.addColorStop(0.25, rgba(light(col, 0.3), 0.7)); q.addColorStop(1, rgba(col, 0)); c.fillStyle = q; c.fillRect(-12, -12, 24, 24); }));
    this.plume = make(64 * 4, 256, (c) => WATER.forEach((col, i) => {
      c.setTransform(1, 0, 0, 1, i * 64 + 32, 0);
      for (let q = 0; q < 150; q++) { const u = random(), w = 1.4 + (1 - u) * 11, y = 256 * (1 - u * u * 0.4) - 256 * 0.98 * (1 - u) * 0.62, l = 18 + random() * 40; c.strokeStyle = rgba(light(col, 0.5 + random() * 0.4), 0.05 + random() * 0.16); c.lineWidth = 0.8 + random() * 1.6; const x = (random() - 0.5) * w; c.beginPath(); c.moveTo(x * 0.5, y + l); c.lineTo(x, y); c.stroke(); }
      const g = c.createLinearGradient(0, 256, 0, 20); g.addColorStop(0, rgba(light(col, 0.4), 0.5)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(-3, 256); c.quadraticCurveTo(-5, 120, -13, 26); c.lineTo(13, 26); c.quadraticCurveTo(5, 120, 3, 256); c.fill();
    }));
    this.petal = make(32, 32, (c) => { c.translate(16, 16); const q = c.createRadialGradient(0, 0, 0, 0, 0, 16); q.addColorStop(0, 'rgba(255,60,90,.75)'); q.addColorStop(1, 'rgba(255,40,80,0)'); c.fillStyle = q; c.fillRect(-16, -16, 32, 32); c.fillStyle = '#ff8a9c'; c.beginPath(); c.moveTo(0, -7); c.quadraticCurveTo(7, -2, 0, 7); c.quadraticCurveTo(-7, -2, 0, -7); c.fill(); });
    // Figuras: cada una ordenada por ángulo, así las bandadas giran juntas en vez de cruzarse al azar
    this.figs = Object.fromEntries(Object.entries(FIGURES).map(([k, fn]) => [k, k === 'halo' ? fn() : fn().sort((a, b) => atan2(a[1] || 0, a[0]) - atan2(b[1] || 0, b[0]))]));
    this.figs.suelo = Array.from({ length: N }, (_, i) => [i / (N - 1), 0, 0, ID.blanco]);
  }

  start() { this.reset(); this.on = true; }

  /** Zona de cielo libre para las figuras: de debajo de la etiqueta a la aguja del castillo. */
  layout() {
    const K = this.k, w = this.e.w, top = max(64, K.y - 270), low = K.y + K.h * 0.13;
    this.r = min(w * 0.37, (low - top) / 2, 190); this.cx = w / 2; this.cy = low - this.r;
  }

  now() {
    const q = this.t - START;
    if (q < 0) return { act: -1, u: 0, t: 0 };
    let r = q % LOOP, i = 0;
    while (r >= ACTS[i][1]) r -= ACTS[i++][1];
    return { act: i, t: r, first: q < LOOP };
  }

  burst(x, y, R, col, t = 0) { if (this.bursts.length < 40) this.bursts.push({ x, y, R, t, d: 1.5 + random() * 0.7, c: BLOOM.indexOf(col), in: random() < 0.55 ? (random() * BLOOM.length) | 0 : -1, rot: random() * TAU }); }
  comet(x, y, vx, vy, d, c, g, z, boom) { if (this.comets.length < 150) this.comets.push({ x, y, vx, vy, t: 0, d, c, g, z, boom }); }
  /** Abanico: salen a la vez de detrás del castillo y cada punta estalla. */
  fan(side) {
    const K = this.k, n = 9, x = K.x + K.w * (side ? 0.8 : 0.2), v = min(620, K.h * 1.5), c = random() < 0.5 ? 0 : 1;
    for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 1.75 + (side ? 0.1 : -0.1), q = v * (0.86 + 0.18 * cos(a)); this.comet(x, K.y + K.h * 0.62, sin(a) * q, -cos(a) * q, 0.72 + random() * 0.5, i % 2 ? c : 1 - c, v * 0.62, 1, true); }
  }
  /** Palmera: cometas que se abren despacio y caen como un sauce, dorados o rosas. */
  palm(x, y, k = 1) {
    const n = 15, c = random() < 0.6 ? 0 : 1;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + random() * 0.2, q = (70 + random() * 55) * k; this.comet(x, y, cos(a) * q, sin(a) * q - 46, 2 + random() * 0.9, c, 74, 0.85, false); }
    this.burst(x, y, 34 * k, c ? 'rosa' : 'oro');
  }

  step(dt) {
    if (!this.on) return;
    this.t += dt; this.layout();
    const n = this.now(), K = this.k, w = this.e.w, fin = n.act === 3 && n.t > FLY * 0.6, F = this.e.fireworks;
    this.n = n; this.fin = fin;
    // Las bombas grandes de Fireworks marcan cada acto; al leer la tarjeta de embarque, el cielo se calma
    if (n.act !== this.act || this.wasCalm !== this.calm) {
      this.act = n.act; this.wasCalm = this.calm;
      const area = { x: 0, y: 24, w, h: K.y + K.h * 0.4 };
      if (this.calm) F.stop(); else if (n.act === 3) F.start(area, ['doble', 'corazon', 'doble', 'doble', 'corazon'], 0.7); else F.start(area, n.act < 0 ? ['corazon', 'doble'] : ['corazon'], n.act < 0 ? 1 : 2.6);
    }
    if (!this.calm && this.t > 2.4) {
      const pick = () => { // con drones en el cielo, estallan alrededor de la figura y no encima
        if (fin || n.act < 0) return [w * (0.06 + random() * 0.88), 60 + random() * (K.y + K.h * 0.3 - 60)];
        const s = random() < 0.5 ? -1 : 1; return random() < 0.7 ? [w / 2 + s * w * (0.3 + random() * 0.2), K.y + K.h * (0.02 + random() * 0.42)] : [w * random(), 40 + random() * 60];
      };
      if ((this.tb -= dt) < 0) { this.tb = (fin ? 0.11 : 0.3) * (0.6 + random() * 0.8); const [x, y] = pick(); this.burst(x, y, (fin ? 50 : 34) + random() * (fin ? 62 : 40), BLOOM[(random() * BLOOM.length) | 0]); }
      if ((this.tf -= dt) < 0) { this.tf = fin ? 1.5 : 4.2; this.fan(0); this.fan(1); }
      if ((this.tp -= dt) < 0) { this.tp = fin ? 0.75 : 2.3; const [x, y] = pick(); this.palm(x, y - 10, 0.8 + random() * 0.6); }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) if ((this.bursts[i].t += dt) > this.bursts[i].d) { this.bursts[i] = this.bursts[this.bursts.length - 1]; this.bursts.pop(); }
    for (let i = this.comets.length - 1; i >= 0; i--) {
      const p = this.comets[i];
      p.vy += p.g * dt; const e = 1 / (1 + 0.5 * dt); p.vx *= e; p.vy *= e; p.x += p.vx * dt; p.y += p.vy * dt;
      if ((p.t += dt) > p.d) { this.comets[i] = this.comets[this.comets.length - 1]; this.comets.pop(); if (p.boom) this.burst(p.x, p.y, 24 + random() * 16, p.c ? 'rosa' : 'oro'); }
    }
    if (n.act === 0 && n.t > FLY && n.t < ACTS[0][1] - 1 && (this.tl -= dt) < 0) {
      this.tl = 0.16 + random() * 0.16;
      this.petals.push({ x: this.cx + (random() - 0.5) * this.r * 0.8, y: this.cy - this.r * (0.1 + random() * 0.4), t: 0, d: 3.6 + random() * 1.6, p: random() * TAU, s: (random() - 0.5) * 26, z: 13 + random() * 10 });
    }
    for (let i = this.petals.length - 1; i >= 0; i--) if ((this.petals[i].t += dt) > this.petals[i].d) this.petals.splice(i, 1);
  }

  /** Láseres: dos abanicos desde los flancos que se cruzan, más finos y rápidos que los focos. */
  drawLasers(c, dpr) {
    const { k: K, t } = this, on = K.a * smooth((t - 3) / 1.5) * (this.calm ? 0.4 : 1), len = hypot(this.e.w, K.y + K.h) * dpr;
    if (on < 0.02) return;
    const open = 0.55 + 0.45 * sin(t * 0.5), z = 9 * dpr;
    for (let q = 0; q < 12; q++) {
      const s = q < 6 ? -1 : 1, m = q % 6, a = s * (-0.16 + 0.3 * sin(t * 0.62 + s)) + (m - 2.5) * 0.16 * open, x = K.x + K.w * (0.5 + s * 0.44);
      const blink = this.fin ? 0.45 + 0.55 * abs(sin(t * 5 + m)) : 0.55 + 0.25 * sin(t * 1.7 + m * 1.3);
      c.setTransform(cos(a), sin(a), -sin(a), cos(a), x * dpr, (K.y + K.h * 0.86) * dpr);
      const col = (m + ((t / 5) | 0)) % 4;
      c.globalAlpha = on * blink * 0.75; c.drawImage(this.laser[col], -z / 2, -len, z, len);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawSky(c, dpr) {
    if (!this.on) return;
    const B = this.B, a0 = this.k.a, dim = this.n && this.n.act >= 0 && !this.fin ? 0.72 : 1, boom = this.e.fireworks.boom;
    for (const b of this.bursts) {
      const u = b.t / b.d, e = 1 - exp(-b.t * 4.6), R = b.R * (0.12 + 0.88 * e) * 2.1 * dpr, x = b.x * dpr, y = (b.y + 13 * b.t * b.t) * dpr, sx = b.c * B;
      if (b.t < 0.28) { const z = b.R * 1.5 * dpr; c.globalAlpha = a0 * dim * (1 - b.t / 0.28) * 0.8; c.drawImage(boom, x - z / 2, y - z / 2, z, z); }
      const A = (1 - smooth((u - 0.12) / 0.42)) * dim, D = smooth((u - 0.1) / 0.3) * (1 - smooth((u - 0.5) / 0.5)) * dim * (0.75 + 0.25 * sin(b.t * 34 + b.rot));
      if (A > 0.02) { c.globalAlpha = a0 * A; c.drawImage(this.bloom, sx, 0, B, B, x - R / 2, y - R / 2, R, R); }
      if (D > 0.02) { c.globalAlpha = a0 * D; c.drawImage(this.bloom, sx, B, B, B, x - R / 2, y - R / 2, R, R); }
      if (b.in >= 0) { const r = R * 0.52, k = max(A, D); if (k > 0.02) { c.globalAlpha = a0 * k; c.drawImage(this.bloom, b.in * B, A > D ? 0 : B, B, B, x - r / 2, y - r / 2, r, r); } }
    }
    for (const p of this.comets) {
      const v = hypot(p.vx, p.vy) || 1, L = min(150, 44 + v * 0.42) * min(1, p.t * 4 + 0.1) * dpr * p.z, h = 10 * dpr * p.z, q = p.t / p.d, cs = p.vx / v, sn = p.vy / v;
      c.globalAlpha = a0 * dim * min(1, (1 - q) * 2.4);
      c.setTransform(cs, sn, -sn, cs, p.x * dpr, p.y * dpr);
      c.drawImage(this.tail, 0, p.c * 24, 256, 24, -L, -h / 2, L, h);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  arch() { const K = this.k; return { x: K.x + K.w * 0.5, y: K.y + K.h * 0.84, rx: min(K.w * 0.68, this.e.w * 0.465), ry: K.h * 0.84 + 74 * K.s }; }

  /** Dónde está el dron i dentro de una figura en el instante t. Escribe en `o`. */
  place(name, i, t, o) {
    const p = this.figs[name][i], { cx, cy, r, k: K } = this;
    o.k = 1; o.z = 1; o.c = p[3];
    if (name === 'suelo') { o.x = K.x + K.w * p[0]; o.y = K.y + K.h * 0.8; o.k = 0; return; }
    if (name === 'halo') {
      const an = PI * (1.06 - 1.12 * p[0]), R = 1 + (p[1] - 1) * 0.045, H = this.arch();
      o.x = H.x + cos(an) * H.rx * R; o.y = H.y - sin(an) * H.ry * R;
      o.k = 0.72 + 0.28 * Math.pow(0.5 + 0.5 * sin(p[0] * 26 - t * 5 + p[1]), 2); o.z = p[1] === 1 ? 1 : 1.45; return;
    }
    let [x, y, z] = p, an, tilt;
    if (name === 'reloj') {
      if (y !== y) { y = -0.2 + ((t * 0.55 + z * 9) % 1) * 0.8; x = z = 0; } // hilo de arena
      an = t * 0.75; tilt = 0.24;
      const X = x * cos(an) + z * sin(an), Z = -x * sin(an) + z * cos(an), Y = y * cos(tilt) - Z * sin(tilt), q = sin(t * 0.5) * 0.13;
      x = X * cos(q) - Y * sin(q); y = X * sin(q) + Y * cos(q); o.k = 0.62 + 0.38 * (Z + 0.5); o.z = 0.92 + Z * 0.34;
    } else { // balanceo suave en 3D
      an = sin(t * 0.6) * 0.32; const X = x * cos(an); y += x * sin(an) * 0.05; x = X;
      if (name === 'emblema' && p[3] !== ID.cian) o.z = 1.05 + 0.2 * sin(t * 4.4);
    }
    o.x = cx + x * r; o.y = cy + y * r * 0.98 + sin(t * 1.3) * 3;
  }

  drawDrones(c, dpr) {
    const n = this.n;
    if (!this.on || !n || n.act < 0) return;
    const to = ACTS[n.act][0], from = n.act || !n.first ? ACTS[(n.act + ACTS.length - 1) % ACTS.length][0] : 'suelo', A = this.A ??= {}, D = this.D ??= {};
    const moving = n.t < FLY + 0.6, prevT = ACTS[(n.act + ACTS.length - 1) % ACTS.length][1] + n.t, a0 = this.k.a * (this.calm ? 0.75 : 1);
    const lit = to === 'halo' ? smooth((n.t - FLY) / 1.6) : from === 'halo' ? 1 - smooth(n.t / 0.9) : 0;
    if (lit > 0.01) { const H = this.arch(), x = H.rx / 200 * dpr, y = H.ry / 200 * dpr; c.globalAlpha = a0 * lit * (0.8 + 0.2 * sin(this.t * 3)); c.drawImage(this.halo, H.x * dpr - 256 * x, H.y * dpr - 256 * y, 512 * x, 384 * y); }
    for (let i = 0; i < N; i++) {
      const s = this.seed[i];
      this.place(to, i, n.t, A);
      let { x, y, k, z, c: col } = A;
      if (moving) { // en vuelo se atenúan y cambian de color a mitad de camino, como en un show de verdad
        const u = smooth((n.t - s[0] * 0.6) / FLY);
        if (u < 1) {
          this.place(from, i, prevT, D);
          const dx = x - D.x, dy = y - D.y, b = sin(PI * u) * (s[1] - 0.5) * 0.5;
          x = D.x + dx * u - dy * b; y = D.y + dy * u + dx * b;
          k = (D.k + (k - D.k) * u) * (1 - 0.72 * sin(PI * u)); z = D.z + (z - D.z) * u; if (u < 0.5) col = D.c;
        }
      }
      k *= 0.86 + 0.14 * sin(n.t * 7 + s[2] * 40);
      if (k < 0.03) continue;
      const q = 13.5 * z * dpr * (this.r / 150 * 0.35 + 0.65);
      this.e.luz(c, this.e.LUZ.dron + col, x * dpr, y * dpr, q, a0 * min(1, k), true);
    }
    const low = this.k.y + this.k.h * 0.62;
    for (const p of this.petals) {
      const u = p.t / p.d, y = p.y + (low - p.y) * u, x = p.x + p.s * u + sin(p.t * 1.9 + p.p) * 16, an = sin(p.t * 2.3 + p.p) * 1.2, q = p.z * dpr, fl = 0.45 + 0.55 * abs(cos(p.t * 2.7 + p.p));
      c.globalAlpha = a0 * min(1, u * 8) * min(1, (1 - u) * 3);
      c.setTransform(cos(an) * fl, sin(an) * fl, -sin(an), cos(an), x * dpr, y * dpr);
      c.drawImage(this.petal, -q / 2, -q / 2, q, q);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Fuentes a ambos lados y una fila baja delante del foso. Cada gota sigue su parábola exacta. */
  drawWater(c, dpr) {
    if (!this.on) return;
    const { k: K, t } = this, on = K.a * smooth((t - 1.2) / 2), g = 330 * K.s, floor = K.y + K.h * 0.955, energy = this.e.energy || 0;
    if (on < 0.02) return;
    c.globalAlpha = on * 0.55; c.drawImage(K.glow, (K.x - K.w * 0.2) * dpr, (floor - K.h * 0.035) * dpr, K.w * 1.4 * dpr, K.h * 0.075 * dpr); // lámina de agua
    for (let q = 0; q < 20; q++) {
      const tall = q < 12, s = q % 2 ? 1 : -1, m = tall ? q >> 1 : (q - 12) >> 1;
      const x = K.x + K.w * 0.5 + s * K.w * (tall ? 0.33 + m * 0.052 : 0.16 + m * 0.058);
      const wave = 0.5 + 0.5 * sin(t * (tall ? 1.15 : 1.9) + m * 0.75), beat = 1 + energy * 0.5;
      const H = K.h * (tall ? (0.17 + 0.2 * wave) * (m === 2 || m === 3 ? 1.25 : 1) : 0.05 + 0.06 * wave) * beat * smooth((t - 1.2 - m * 0.15) / 1.6);
      if (H < 3) continue;
      const v = Math.sqrt(2 * g * H), life = (2 * v) / g, lean = s * sin(t * 0.8 + m) * (tall ? 15 : 9), cyc = t / 3.2 + m * 0.22 + (tall ? 0 : 0.5), ci = (cyc | 0) % 4, cu = smooth((cyc % 1 - 0.6) / 0.4), cn = (ci + 1) % 4;
      const w = (tall ? 40 : 18) * dpr, h1 = H * dpr;
      c.globalAlpha = on * 0.95 * (1 - cu); c.drawImage(this.plume, ci * 64, 0, 64, 256, x * dpr - w / 2, floor * dpr - h1, w, h1);
      if (cu > 0.02) { c.globalAlpha = on * 0.95 * cu; c.drawImage(this.plume, cn * 64, 0, 64, 256, x * dpr - w / 2, floor * dpr - h1, w, h1); }
      for (let i = 0, d = tall ? 26 : 9; i < d; i++) {
        const r = (i * 0.618) % 1, u = (t / life + i / d + r * 0.2) % 1, y = v * u * life - 0.5 * g * (u * life) ** 2;
        const px = x + (lean + (r - 0.5) * (tall ? 40 : 18)) * u, z = (2.6 + r * 3.4) * (tall ? 1 : 0.8) * dpr;
        this.e.luz(c, this.e.LUZ.gota + (r < cu ? cn : ci), px * dpr, (floor - y) * dpr, z, on * min(1, (1 - u) * 3) * 0.9);
      }
    }
  }
}
