// Yoshi articulado 100 % procedural en Canvas 2D (drop-in para src/kerno.js).
const TAU = Math.PI * 2;
const C = {
  body: '#4ec93b',
  deep: '#1e6b1b',
  belly: '#ffffff',
  crest: '#ff5226',
  shell: '#e53928',
  boot: '#eb6c18',
  sole: '#f5cb42',
  ink: '#18181b',
  cheek: '#ff6b81',
};

const v = (a, l = 1) => [Math.sin(a) * l, Math.cos(a) * l]; // ángulo desde "abajo", + = derecha
const LIMBS = ['lu', 'lf', 'ru', 'rf'];
const NUMS = ['x', 'y', 'lean', 'head', 'lx', 'ly', 'rx', 'ry', 'hop', 'smile', 'shut'];

const pose = (o) => ({
  x: 0, y: 0, lean: 0, head: 0, lx: 0, ly: 0, rx: 0, ry: 0, hop: 0, smile: 0.45, shut: 0,
  lu: v(-0.55), lf: v(-0.15), ru: v(0.55), rf: v(0.15), ...o,
});
const { sin, cos, abs, max, min, PI } = Math;

// Animaciones propias exageradas: t en segundos, e = energía de la música (0..1)
export const MOVES = {
  idle: (t) => pose({
    y: 0.03 * sin(t * 2.4),
    head: 0.07 * sin(t * 1.1),
    lu: v(-0.5 + 0.08 * sin(t * 2.4)),
    ru: v(0.5 - 0.08 * sin(t * 2.4)),
  }),
  hola: (t) => pose({
    y: 0.04 * sin(t * 3.5),
    lean: 0.08,
    head: 0.16 * sin(t * 2),
    smile: 1,
    ru: v(2.25),
    rf: v(PI - 0.15 + 0.75 * sin(t * 11)),
    lu: v(-0.8),
    lf: v(0.5),
  }),
  pista: (t) => pose({
    head: 0.2 + 0.06 * sin(t * 1.6),
    y: 0.03 * sin(t * 2.2),
    lu: v(-0.8),
    lf: v(1.0),
    ru: v(0.85),
    rf: v(2.8 + 0.1 * sin(t * 2.6)),
    smile: 0.7,
  }),
  no: (t) => pose({
    head: 0.3 * sin(t * 16),
    x: 0.1 * sin(t * 16),
    smile: -0.6,
    lu: v(-1.1),
    lf: v(0.45),
    ru: v(1.1),
    rf: v(-0.45),
  }),
  yupi: (t) => {
    const b = abs(sin(t * 6.5));
    return pose({
      hop: b * 0.75,
      y: 0.18 * (1 - b),
      smile: 1,
      shut: 0.9,
      lu: v(-2.6 - 0.3 * b),
      lf: v(-3.0),
      ru: v(2.6 + 0.3 * b),
      rf: v(3.0),
      head: 0.16 * sin(t * 6.5),
      ly: -0.15 * b,
      ry: -0.15 * b,
    });
  },
  suspiro: (t) => pose({
    shut: 1,
    smile: 0.85,
    head: 0.18 * sin(t * 1.0),
    lean: 0.08 * sin(t * 1.0),
    y: 0.03 * sin(t * 2.0),
    lu: v(-0.4),
    lf: v(2.0, 0.85),
    ru: v(0.4),
    rf: v(-2.0, 0.85),
  }),
  // Reguetón (Bad Bunny): 96 BPM, cadera muy marcada, hombro y mano al frente
  perreo: (t) => {
    const b = t * (96 / 60) * TAU, h = sin(b / 2), d = max(0, sin(b));
    return pose({
      x: 0.32 * h,
      y: 0.14 + 0.14 * d,
      lean: -0.28 * h,
      head: 0.24 * sin(b / 2 + 0.6),
      smile: 1,
      shut: sin(b / 8) > 0.6 ? 1 : 0,
      lu: v(-0.9 - 0.35 * h),
      lf: v(0.4 + 0.85 * d),
      ru: v(1.65 + 0.3 * h),
      rf: v(2.65 - 1.1 * d),
      ly: -0.16 * max(0, h),
      ry: -0.16 * max(0, -h),
    });
  },
  // Deslizamiento nocturno (The Weeknd)
  nocturno: (t) => {
    const b = t * (86 / 60) * TAU, s = sin(b / 4), q = sin(b / 2);
    return pose({
      x: 0.48 * s,
      y: 0.07 + 0.08 * abs(q),
      lean: 0.24 * cos(b / 4),
      head: -0.2 * cos(b / 4),
      smile: 0.75,
      lu: v(-1.5 + 0.5 * s),
      lf: v(-2.2 + 0.9 * s),
      ru: v(1.5 + 0.5 * s),
      rf: v(2.2 + 0.9 * s),
      lx: 0.45 * s + 0.14 * q,
      rx: 0.45 * s - 0.14 * q,
      ly: -0.09 * max(0, q),
      ry: -0.09 * max(0, -q),
    });
  },
  pulso: (t, e) => {
    const b = t * 7.6;
    return pose({
      x: 0.22 * sin(b / 2),
      y: 0.06 + e * 0.42,
      hop: e * 0.35,
      lean: 0.2 * sin(b / 2),
      head: 0.28 * sin(b / 2 + 0.5),
      smile: 1,
      shut: e > 0.45 ? 1 : 0,
      lu: v(-1.2 - e * 1.6),
      lf: v(-2.3 - 0.7 * sin(b)),
      ru: v(1.2 + e * 1.6),
      rf: v(2.3 + 0.7 * sin(b)),
    });
  },
};

export class Kerno {
  constructor(canvas) {
    this.cv = canvas;
    this.c = canvas.getContext('2d');
    this.dpr = min(devicePixelRatio || 1, 2);
    this.W = 300;
    this.H = 340;
    canvas.width = this.W * this.dpr;
    canvas.height = this.H * this.dpr;
    this.p = MOVES.idle(0);
    this.move = 'idle';
    this.dances = {};
    this.t = 0;
    this.t0 = 0;
    this.blink = 2;
    this.tail = 0;
    this.tv = 0;
    this.rect = null;
    this.fly = 1;
    this.after = null;
    this.pointer = null;
  }

  /** Hacia dónde mira y señala en reposo: -1..1 desde su centro (+x derecha, +y abajo). null = nada. */
  setPointer(nx, ny) {
    this.pointer = nx == null ? null : { x: max(-1, min(1, nx)), y: max(-1, min(1, ny)) };
  }

  register(id, data) {
    const K = Object.fromEntries(data.keys.map((k, i) => [k, i]));
    this.dances[id] = { ...data, K };
  }

  play(move, secs = 0, then = 'idle') {
    if (move !== this.move) {
      this.move = move;
      this.t0 = this.t;
    }
    this.after = secs ? { at: this.t + secs, move: then } : null;
  }

  // Amplificación de poses de MediaPipe para que cada baile se note muchísimo más
  sampleDance(d, sec) {
    const n = d.frames.length;
    const f = (((sec % d.duration) + d.duration) % d.duration) * d.fps;
    const i = min(n - 1, f | 0);
    const a = d.frames[i], b = d.frames[(i + 1) % n];
    const u = f - i, K = d.K;
    const at = (k) => a[K[k]] + (b[K[k]] - a[K[k]]) * u;
    const limb = (k) => {
      const p = v(a[K[k]], min(1.35, a[K[k + 's']] * 1.15));
      const q = v(b[K[k]], min(1.35, b[K[k + 's']] * 1.15));
      return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    };
    const rawY = at('y');
    return pose({
      x: at('x') * 1.45,
      y: rawY * 1.35 + 0.06,
      hop: max(0, -rawY * 0.55),
      lean: at('lean') * 1.6,
      head: at('head') * 1.5,
      lx: at('lx') * 1.4,
      ly: at('ly') * 1.4,
      rx: at('rx') * 1.4,
      ry: at('ry') * 1.4,
      lu: limb('lu'),
      lf: limb('lf'),
      ru: limb('ru'),
      rf: limb('rf'),
      smile: 0.95,
      shut: (sec % 4) > 3.25 ? 1 : 0,
    });
  }

  step(dt, { audioTime = null, energy = 0 } = {}) {
    this.t += dt;
    if (this.after && this.t > this.after.at) this.play(this.after.move);
    const local = this.t - this.t0;
    const d = this.dances[this.move];
    const q = d ? this.sampleDance(d, audioTime ?? local) : (MOVES[this.move] || MOVES.idle)(local, energy);
    if (this.pointer && this.move === 'idle') {
      const { x, y } = this.pointer, w = min(1, Math.hypot(x, y) * 5), a = Math.atan2(x, y), s = x < 0 ? 'l' : 'r';
      q.head += x * 0.36;
      q.lean += x * 0.15;
      if (w > 0.35) { q[s + 'u'] = v(a, 0.6 + 0.4 * w); q[s + 'f'] = v(a, 0.6 + 0.4 * w); }
    }
    // Interpolación suave: persigue la pose sin sacudidas
    const k = 1 - Math.exp(-dt * 11);
    const p = this.p;
    const px = p.x;
    for (const n of NUMS) p[n] += (q[n] - p[n]) * k;
    for (const n of LIMBS) for (const i of [0, 1]) p[n][i] += (q[n][i] - p[n][i]) * k;

    this.tv += ((-(p.x - px) / max(dt, 0.004)) * 0.65 + sin(this.t * 2.2) * 0.14 - this.tail) * dt * 45;
    this.tv *= Math.exp(-dt * 6);
    this.tail = min(0.95, max(-0.95, this.tail + this.tv * dt));
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 3;
  }

  follow(slot, dt) {
    if (!slot) {
      this.cv.style.opacity = 0;
      this.slot = null;
      return;
    }
    const r = slot.getBoundingClientRect();
    const s = min(r.width / this.W, r.height / this.H);
    const to = { x: r.left + (r.width - this.W * s) / 2, y: r.bottom - this.H * s, s };
    if (slot !== this.slot) {
      this.slot = slot;
      this.from = this.rect || to;
      this.fly = 0;
    }
    this.fly = min(1, this.fly + dt / 0.8);
    const e = 1 - Math.pow(1 - this.fly, 4), f = this.from;
    this.rect = { x: f.x + (to.x - f.x) * e, y: f.y + (to.y - f.y) * e, s: f.s + (to.s - f.s) * e };
    this.cv.style.opacity = 1;
    this.cv.style.transform = `translate3d(${this.rect.x}px,${this.rect.y}px,0) scale(${this.rect.s})`;
  }

  limb(a, b, c, w, col = C.body) {
    const x = this.c;
    x.lineCap = x.lineJoin = 'round';
    for (const [lw, s] of [[w + 6, C.deep], [w, col]]) {
      x.lineWidth = lw;
      x.strokeStyle = s;
      x.beginPath();
      x.moveTo(...a);
      x.quadraticCurveTo(b[0], b[1], c[0], c[1]);
      x.stroke();
    }
  }

  blob(path, fill = C.body, stroke = C.deep, w = 3) {
    const x = this.c;
    x.beginPath();
    path(x);
    x.fillStyle = fill;
    x.fill();
    if (stroke) {
      x.lineWidth = w;
      x.strokeStyle = stroke;
      x.lineJoin = 'round';
      x.stroke();
    }
  }

  draw() {
    const c = this.c, p = this.p, T = 72;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    const gx = this.W / 2, gy = this.H - 22;
    const hopY = p.hop * 64;

    // Sombra en el suelo
    c.globalAlpha = 0.5 - p.hop * 0.3;
    this.blob((x) => x.ellipse(gx + p.x * T * 0.5, gy + 6, 56 - p.hop * 22, 8, 0, 0, TAU), 'rgba(255,255,255,.16)', null);
    c.globalAlpha = 1;

    const hip = [gx + p.x * T, gy - 52 + p.y * T * 0.9 - hopY];
    hip[1] = min(hip[1], gy - 26 - hopY);

    // Cola clásica de Yoshi (verde arriba, blanca abajo)
    const tx = hip[0] - 66 - this.tail * 26, ty = hip[1] - 4 + this.tail * 28;
    this.blob((x) => {
      x.moveTo(hip[0] - 10, hip[1] - 22);
      x.quadraticCurveTo(hip[0] - 44, hip[1] + 2, tx, ty);
      x.quadraticCurveTo(hip[0] - 38, hip[1] + 28, hip[0] + 6, hip[1] + 16);
      x.closePath();
    }, C.body, C.deep, 3);
    this.blob((x) => {
      x.moveTo(hip[0] - 14, hip[1] + 4);
      x.quadraticCurveTo(hip[0] - 40, hip[1] + 14, tx + 6, ty + 2);
      x.quadraticCurveTo(hip[0] - 36, hip[1] + 24, hip[0] + 2, hip[1] + 14);
      x.closePath();
    }, C.belly, null);

    // Piernas + Botas naranjas de Yoshi
    for (const s of [-1, 1]) {
      const fx = gx + s * 25 + (s < 0 ? p.lx : p.rx) * T;
      const fy = gy - 4 + (s < 0 ? p.ly : p.ry) * T - hopY;
      const a = [hip[0] + s * 18, hip[1] + 2];
      const d = Math.hypot(fx - a[0], fy - a[1]);
      this.limb(a, [(a[0] + fx) / 2 + s * max(0, 62 - d) * 0.75, (a[1] + fy) / 2], [fx, fy - 7], 22);
      // Suela
      this.blob((x) => x.ellipse(fx + s * 5, fy + 4, 21, 7, 0, 0, TAU), C.sole, C.ink, 2.2);
      // Bota naranja
      this.blob((x) => x.ellipse(fx + s * 5, fy - 2, 20, 11.5, 0, 0, TAU), C.boot, C.ink, 2.5);
      // Ribete blanco del tobillo
      this.blob((x) => x.ellipse(fx, fy - 11, 12, 4.5, 0, 0, TAU), C.belly, C.ink, 2);
    }

    // Torso + Caparazón rojo en la espalda
    c.save();
    c.translate(...hip);
    c.rotate(p.lean);
    // Caparazón / silla roja de Yoshi
    this.blob((x) => x.ellipse(-28, -32, 18, 22, -0.35, 0, TAU), C.belly, C.ink, 2.5);
    this.blob((x) => x.ellipse(-31, -33, 14, 17, -0.35, 0, TAU), C.shell, C.ink, 2);
    // Cuerpo verde
    this.blob((x) => {
      x.moveTo(-22, -T);
      x.bezierCurveTo(-36, -46, -46, -10, -33, 10);
      x.quadraticCurveTo(0, 28, 33, 10);
      x.bezierCurveTo(46, -10, 36, -46, 22, -T);
      x.closePath();
    });
    // Barriga blanca
    this.blob((x) => {
      x.moveTo(-14, -T + 14);
      x.bezierCurveTo(-24, -40, -31, -8, -20, 8);
      x.quadraticCurveTo(0, 19, 20, 8);
      x.bezierCurveTo(31, -8, 24, -40, 14, -T + 14);
      x.closePath();
    }, C.belly, null);
    c.restore();

    const up = [sin(p.lean), -cos(p.lean)];
    const neck = [hip[0] + up[0] * T, hip[1] + up[1] * T];
    this.head(neck, p);

    // Brazos más largos y visibles para que se note cada paso de baile
    for (const s of [-1, 1]) {
      const [u, f] = s < 0 ? [p.lu, p.lf] : [p.ru, p.rf];
      const a = [neck[0] + s * 24 - up[0] * 14, neck[1] - up[1] * 14];
      const e = [a[0] + u[0] * 43, a[1] + u[1] * 43];
      const h = [e[0] + f[0] * 43, e[1] + f[1] * 43];
      this.limb(a, [e[0] + (e[0] - (a[0] + h[0]) / 2) * 0.55, e[1] + (e[1] - (a[1] + h[1]) / 2) * 0.55], h, 15);
      const r = Math.atan2(h[1] - e[1], h[0] - e[0]);
      for (let i = -1; i < 2; i++) {
        this.blob((x) => x.arc(h[0] + cos(r + i * 0.75) * 9.5, h[1] + sin(r + i * 0.75) * 9.5, 5, 0, TAU), C.body, C.deep, 2.5);
      }
      this.blob((x) => x.arc(h[0], h[1], 9.5, 0, TAU), C.body, null);
    }
  }

  head(neck, p) {
    const c = this.c;
    c.save();
    c.translate(neck[0], neck[1] + 10);
    c.rotate(p.lean * 0.5 + p.head);

    const look = p.head * 16 + p.x * 8;

    // 3 crestas naranja-rojo detrás de la cabeza
    const spikes = [
      [-18, -82, -0.55],
      [-32, -62, -1.05],
      [-34, -40, -1.45],
    ];
    for (const [sx, sy, rot] of spikes) {
      c.save();
      c.translate(sx, sy);
      c.rotate(rot);
      this.blob((x) => {
        x.moveTo(-10, 8);
        x.quadraticCurveTo(0, -16, 10, 8);
        x.closePath();
      }, C.crest, C.ink, 2.4);
      c.restore();
    }

    // Parte superior verde (cuencas de los ojos)
    this.blob((x) => x.ellipse(look * 0.4 - 14, -76, 18, 24, -0.1, 0, TAU));
    this.blob((x) => x.ellipse(look * 0.4 + 14, -76, 18, 24, 0.1, 0, TAU));

    // Base blanca de la cara y mofletes redondos de Yoshi
    this.blob((x) => {
      x.ellipse(0, -28, 44, 30, 0, 0, TAU);
    }, C.belly, C.deep, 3);

    // Mofletes laterales blancos
    this.blob((x) => x.ellipse(-34, -22, 20, 17, 0, 0, TAU), C.belly, C.deep, 2.8);
    this.blob((x) => x.ellipse(34, -22, 20, 17, 0, 0, TAU), C.belly, C.deep, 2.8);
    // Tapar costura interior de mofletes
    this.blob((x) => x.ellipse(0, -26, 38, 24, 0, 0, TAU), C.belly, null);

    // Ojos grandes blancos ovalados de Yoshi
    const closed = p.shut > 0.5 || this.blink < 0;
    for (const s of [-1, 1]) {
      const ex = s * 15 + look * 0.45, ey = -74;
      this.blob((x) => x.ellipse(ex, ey, 13, 20, s * 0.08, 0, TAU), '#ffffff', C.ink, 2.5);
      if (closed) {
        c.strokeStyle = C.ink;
        c.lineWidth = 3.5;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(ex, ey + 3, 7, PI * 1.12, PI * 1.88);
        c.stroke();
      } else {
        this.blob((x) => x.ellipse(ex + look * 0.12, ey + 2, 5.5, 10, 0, 0, TAU), C.ink, null);
        this.blob((x) => x.arc(ex + 2 + look * 0.12, ey - 3, 2.5, 0, TAU), '#ffffff', null);
      }
    }

    // Hocico gigante verde redondeado (seña de identidad de Yoshi)
    this.blob((x) => x.ellipse(look * 0.75, -42, 34, 24, 0, 0, TAU), C.body, C.deep, 3);
    // Orificios nasales
    for (const s of [-1, 1]) {
      this.blob((x) => x.ellipse(look * 0.8 + s * 9, -49, 2.6, 3.8, s * 0.25, 0, TAU), C.deep, null);
    }

    // Sonrisa grande debajo del hocico
    c.strokeStyle = C.ink;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.beginPath();
    if (p.smile > 0.75) {
      c.moveTo(look * 0.6 - 14, -17);
      c.quadraticCurveTo(look * 0.6, -15, look * 0.6 + 14, -17);
      c.quadraticCurveTo(look * 0.6 + 10, -4, look * 0.6, -4);
      c.quadraticCurveTo(look * 0.6 - 10, -4, look * 0.6 - 14, -17);
      c.fillStyle = '#c92a42';
      c.fill();
    } else {
      c.moveTo(look * 0.6 - 12, -15 - p.smile * 2);
      c.quadraticCurveTo(look * 0.6, -14 + p.smile * 9, look * 0.6 + 12, -15 - p.smile * 2);
    }
    c.stroke();

    // Colorete suave en los mofletes
    c.globalAlpha = 0.35;
    for (const s of [-1, 1]) {
      this.blob((x) => x.ellipse(s * 36 + look * 0.3, -22, 8, 5, 0, 0, TAU), C.cheek, null);
    }
    c.globalAlpha = 1;

    c.restore();
  }
}
