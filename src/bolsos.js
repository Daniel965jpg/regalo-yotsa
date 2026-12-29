// Capítulos 4 y 5: pistas doradas y productos reales (assets/bolso-*, cinturon-*) sobre el lienzo de partículas.
// Como todo lo demás, se pinta una vez en la precarga; en el bucle solo hay aritmética y drawImage.
import { girado, reflejos } from './perfumes.js';
const { sin, cos, min, max, PI, random, exp } = Math;
const TAU = PI * 2;
const clamp = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u);
const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const make = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); return cv; };
const TIRAS = 84;               // tramos en los que se dobla el cinturón
const FUERA = 2.7, POSA = 1.5;  // segundos que tarda en salir del bolso y en estirarse

/** La «C» alargada del estampado: un anillo ovalado, más grueso por los lados y abierto por la derecha. */
const letraC = (relleno) => make(88, 160, (c) => {
  c.translate(44, 80);
  const C = new Path2D(); C.ellipse(0, 0, 36, 68, 0, 0, TAU); C.ellipse(0, 0, 17, 46, 0, 0, TAU);
  const g = c.createLinearGradient(-36, -68, 20, 68); g.addColorStop(0, '#ffe7b8'); g.addColorStop(0.5, '#e9a75c'); g.addColorStop(1, '#a8622c');
  c.save(); c.beginPath(); c.rect(-44, -80, 88, 160); c.moveTo(4, 0); c.lineTo(60, -40); c.lineTo(60, 40); c.closePath(); c.clip('evenodd');
  if (relleno) { c.globalAlpha = 0.55; c.fillStyle = g; c.fill(C, 'evenodd'); }
  c.globalAlpha = 0.95; c.strokeStyle = g; c.lineWidth = 2.2; c.stroke(C); c.restore();
});

export class Bolsos {
  constructor(P) { this.P = P; this.fase = 'off'; this.t = this.reloj = 0; this.patron = []; this.patronA = this.patronTo = 0; }
  get on() { return this.fase !== 'off' || this.patronA > 0.01; }

  prerender({ coach, ysl, cinturon }) {
    this.C = letraC(true);
    this.brillo = make(160, 160, (c) => { const g = c.createRadialGradient(80, 80, 0, 80, 80, 80); g.addColorStop(0, 'rgba(255,196,110,.62)'); g.addColorStop(0.4, 'rgba(214,132,56,.26)'); g.addColorStop(1, 'rgba(160,80,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 160, 160); });
    this.suelo = make(200, 40, (c) => { c.scale(1, 0.2); const g = c.createRadialGradient(100, 100, 0, 100, 100, 100); g.addColorStop(0, 'rgba(255,206,130,.5)'); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 200, 200); });
    const pieza = (img) => img && { img, w: img.naturalWidth, h: img.naturalHeight, reflejos: reflejos(img), borde: silueta(img) };
    this.piezas = { coach: pieza(coach), ysl: pieza(ysl) };
    this.cinta = cinturon && { img: cinturon, w: cinturon.naturalWidth, h: cinturon.naturalHeight };
  }

  /** Estampado de «C» enfrentadas en el aire. `x` dice por dónde va el tren: cada letra se enciende cuando ya ha pasado. */
  estampar(caja) {
    const lado = min(92, this.P.w / 4.6), cols = Math.ceil(this.P.w / lado), filas = Math.max(3, Math.round(caja.h / lado)), x0 = (this.P.w - cols * lado) / 2, y0 = caja.y + (caja.h - filas * lado) / 2;
    this.patron = [];
    for (let f = 0; f < filas; f++) for (let k = 0; k < cols; k++) for (const s of [-1, 1]) {
      const tumbada = (f + k) & 1; // bloques alternos: dos C de pie, dos C tumbadas
      this.patron.push({ x: x0 + (k + 0.5) * lado + (tumbada ? 0 : s * lado * 0.25), y: y0 + (f + 0.5) * lado + (tumbada ? s * lado * 0.25 : 0), rot: tumbada ? (s < 0 ? PI / 2 : -PI / 2) : s < 0 ? 0 : PI, h: lado * 0.9, nace: Infinity, f: random() * TAU, v: 0.7 + random() * 0.9 });
    }
    this.caja = caja; this.fase = 'estampado'; this.t = 0; this.patronTo = this.patronA = 1; this.frente = Infinity;
  }

  /** De las pistas al producto. */
  mostrar(cual, caja) {
    const p = this.piezas[cual];
    this.fase = 'producto'; this.t = 0; this.patronTo = 0; this.sale = null;
    if (!p) return;
    const abajo = cual === 'ysl' ? 74 : 26, s = min((caja.h - abajo - 14) / p.h, (this.P.w * (cual === 'ysl' ? 0.56 : 0.74)) / p.w);
    this.p = p; this.cual = cual; this.s = s; this.x = this.P.w / 2; this.y = caja.y + caja.h - abajo - max(0, caja.h - abajo - 14 - p.h * s) * 0.4;
  }
  /** Puntos del contorno real, para que las partículas lo dibujen antes de que aparezca. */
  puntos(tonos) {
    const { p, s, x, y } = this;
    return p ? p.borde.map(([u, q], i) => { const c = tonos[i % tonos.length]; return { x: x + (u - p.w / 2) * s, y: y + (q - p.h) * s, r: c[0], g: c[1], b: c[2], ch: [6, 4, 5, 0, 2][i % 5], s: 7 }; }) : [];
  }
  centro() { return { x: this.x ?? this.P.w / 2, y: this.p ? this.y - this.p.h * this.s * 0.42 : this.P.h * 0.45 }; }

  /** El cinturón sale de dentro del bolso. */
  sacar() { if (this.cinta && this.p) { this.sale = 0; this.cs = (min(this.P.w - 36, 440)) / this.cinta.w; } }
  boca() { return { x: this.x, y: this.y - this.p.h * this.s * 0.37 }; }

  hide() { this.fase = 'off'; this.patronTo = 0; this.patronA = 0; this.sale = null; this.p = null; }

  step(dt) {
    if (!this.on) return;
    this.t += dt; this.reloj += dt;
    this.patronA += (this.patronTo - this.patronA) * (1 - exp(-dt * (this.patronTo ? 3 : 2.6)));
    for (const q of this.patron) if (q.nace === Infinity && q.x > this.frente) q.nace = this.reloj + random() * 0.35;
    if (this.sale !== null && this.sale !== undefined) this.sale += dt;
  }

  /** Por detrás de las partículas. */
  draw(c, dpr) {
    if (!this.on) return;
    const { reloj, t, fase } = this;
    if (this.patronA > 0.01) {
      const cx = this.P.w / 2, cy = this.caja.y + this.caja.h / 2, u = this.patronTo ? 0 : 1 - this.patronA; // al revelar, se recogen hacia el centro
      for (const q of this.patron) {
        const vida = smooth((reloj - q.nace) / 0.9);
        if (vida < 0.01) continue;
        const ola = max(0, sin(reloj * 0.9 - (q.x + q.y) * 0.011)) ** 6, a = vida * this.patronA * (0.13 + 0.13 * sin(reloj * q.v + q.f) ** 2 + 0.5 * ola) + 0.5 * vida * (1 - vida) * 2;
        const x = (q.x + (cx - q.x) * u * u) * dpr, y = (q.y + (cy - q.y) * u * u) * dpr, h = q.h * (0.86 + 0.14 * vida) * (1 - 0.6 * u) * dpr, w = h * 0.55;
        c.globalAlpha = min(1, a);
        const cs = cos(q.rot), sn = sin(q.rot);
        c.setTransform(cs, sn, -sn, cs, x, y); c.drawImage(this.C, -w / 2, -h / 2, w, h);
      }
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    }
    if (fase === 'producto' && this.p) this.producto(c, dpr, t, reloj);
  }

  producto(c, dpr, t, reloj) {
    const { p } = this, a = smooth((t - 1.1) / 0.9), s = this.s * dpr * (1 + 0.05 * exp(-max(0, t - 1.1) * 4) * cos(max(0, t - 1.1) * 9)), w = p.w * s, h = p.h * s;
    const flota = -4 * smooth((t - 2) / 1.5) * (1 + sin(reloj * 1.2)), x = this.x * dpr, y = (this.y + flota) * dpr;
    // Luz por detrás: sin ella, piel negra sobre fondo negro
    c.globalCompositeOperation = 'lighter';
    const luz = smooth((t - 0.5) / 1.4) * (0.92 + 0.08 * sin(reloj * 1.4)), z = max(w, h) * 2;
    c.globalAlpha = luz; c.drawImage(this.brillo, x - z / 2, y - h * 0.42 - z / 2, z, z);
    c.globalAlpha = luz * 0.8; c.drawImage(this.suelo, x - w * 0.62, (this.y + 2) * dpr - w * 0.09, w * 1.24, w * 0.2);
    c.globalCompositeOperation = 'source-over';
    if (a < 0.01) { c.globalAlpha = 1; return; }
    const saliendo = this.sale !== null && this.sale !== undefined, posado = saliendo && this.sale > FUERA + 0.15;
    if (saliendo && !posado) this.cinturon(c, dpr);          // mientras sale va por detrás de la piel de delante
    c.globalAlpha = a;
    const yaw = saliendo ? 0 : 0.26 * smooth((t - 2.4) / 1.5) * sin((t - 2.4) * 0.8); // para sacar el cinturón se queda de frente
    this.yaw = (this.yaw || 0) + (yaw - (this.yaw || 0)) * 0.08;
    const b = { yaw: this.yaw };
    c.setTransform(1, 0, 0, 1, Math.round(x), Math.round(y));
    girado(c, p.img, b, w, h);
    const u = ((t + 2.2) % 5.4) / 1.5;
    if (u < 1) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.7; girado(c, p.reflejos[min(p.reflejos.length - 1, (u * p.reflejos.length) | 0)], b, w, h, true); c.globalCompositeOperation = 'source-over'; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
    if (posado) this.cinturon(c, dpr);
  }

  /** Cinta doblada en tramos: asoma por la boca del bolso, se enrosca en el aire y acaba recta delante. */
  cinturon(c, dpr) {
    const { img, w: iw, h: ih } = this.cinta, k = this.cs, L = iw * k, H = ih * k, t = this.sale, O = this.boca();
    const fin = { x: this.P.w / 2, y: this.y + 38 }, posa = (i) => smooth((t - FUERA - 0.15 - (i / TIRAS) * 0.35) / (POSA - 0.35));
    if (t > FUERA + POSA + 0.3) { // ya quieto: una sola imagen
      const y = fin.y + 1.6 * sin(this.reloj * 1.2 + 1);
      c.globalAlpha = 1; c.drawImage(img, (fin.x - L / 2) * dpr, (y - H / 2) * dpr, L * dpr, H * dpr); return;
    }
    // Camino por el aire, medido desde la boca: sube recto y se curva a la izquierda en una espiral ancha
    const asoma = (L + 40) * smooth(t / FUERA), paso = L / TIRAS, camino = [];
    let x = 0, y = 26, an = -PI / 2;
    const R = max(74, this.p.h * this.s * 0.27);
    for (let d = -26; d <= L + 60; d += paso) { camino.push([x, y, an]); an = -PI / 2 - max(0, d - R * 0.75) / R + 0.12 * sin(t * 3 + d * 0.02); x += cos(an) * paso; y += sin(an) * paso; }
    c.globalAlpha = 1;
    for (let i = 0; i < TIRAS; i++) {
      const s = (i + 0.5) * paso, d = asoma - 20 - (L - s); // la punta derecha (i alto) sale primero
      const u = posa(i), q = camino[max(0, min(camino.length - 1, Math.round((d + 26) / paso)))];
      if (d < -26 && u <= 0) continue;
      const fx = fin.x - L / 2 + s, X = O.x + q[0] + (fx - O.x - q[0]) * u, Y = O.y + q[1] + (fin.y - O.y - q[1]) * u - 18 * sin(PI * u), g = q[2] * (1 - u); // se desenrosca hasta quedar horizontal
      const cs = cos(g), sn = sin(g);
      c.setTransform(cs, sn, -sn, cs, X * dpr, Y * dpr);
      c.drawImage(img, (i / TIRAS) * iw, 0, iw / TIRAS, ih, (-paso / 2 - 0.6) * dpr, (-H / 2) * dpr, (paso + 1.2) * dpr, H * dpr);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
}

/** Contorno de una imagen con transparencia, en píxeles de la imagen. */
function silueta(img, paso = 7) {
  const w = img.naturalWidth, h = img.naturalHeight, pts = [], visto = new Set();
  const cv = make(w, h, () => {}), x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, a = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : d[(j * w + i) * 4 + 3]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (a(i, j) < 128 || (a(i - 1, j) > 127 && a(i + 1, j) > 127 && a(i, j - 1) > 127 && a(i, j + 1) > 127)) continue;
    const k = ((j / paso) | 0) * 4096 + ((i / paso) | 0);
    if (!visto.has(k)) { visto.add(k); pts.push([i, j]); }
  }
  return pts;
}
