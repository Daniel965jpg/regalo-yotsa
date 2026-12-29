// Ella: chibi original 100 % procedural en Canvas 2D, pareja de baile de Yotsi.
// Hereda de Kerno solo el motor (poses, JSON de baile, sincronía y colocación); el dibujo es todo suyo.
import { Kerno } from './kerno.js';

const TAU = Math.PI * 2;
const { sin, cos, abs, min, max, hypot, atan2, PI } = Math;
const C = {
  ink: '#2a1714', skin: '#e9b48e', skinDeep: '#b5754f', blush: '#f0857c', lip: '#c4545a',
  hair: '#3a2520', hairDeep: '#1e120f', rim: '#6e4a3d', shine: '#7a5244',
  tee: '#fbfaf5', teeShade: '#d5d6dc', teeInk: '#8b8e9c',
  jean: '#86acd9', jeanShade: '#6189bd', jeanDeep: '#34557f',
  shoe: '#ffffff', sole: '#c9ccd6', silver: '#f3f6ff', silverDeep: '#8d93a6', frame: '#17120f', tattoo: '#54382f', glass: '#10141c',
};
const TORSO = 50, UPPER = 34, FORE = 33;

/** Destellito de strass, pintado una sola vez. */
const glint = () => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const c = cv.getContext('2d');
  c.translate(16, 16);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 13);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.3, 'rgba(220,238,255,.3)'); g.addColorStop(1, 'rgba(210,230,255,0)');
  c.fillStyle = g; c.fillRect(-16, -16, 32, 32);
  c.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { c.rotate(PI / 2); c.beginPath(); c.moveTo(-1.8, 0); c.lineTo(0, -15); c.lineTo(1.8, 0); c.fill(); }
  return cv;
};

/** Misma pose, reflejada: los dos bailan como delante de un espejo. */
const mirror = (p) => ({
  ...p, x: -p.x, lean: -p.lean, head: -p.head,
  lx: -p.rx, ly: p.ry, rx: -p.lx, ry: p.ly,
  lu: [-p.ru[0], p.ru[1]], lf: [-p.rf[0], p.rf[1]], ru: [-p.lu[0], p.lu[1]], rf: [-p.lf[0], p.lf[1]],
});

export class Ella extends Kerno {
  /** peinado: 'suelto' | 'semirecogido' */
  constructor(canvas, { peinado = 'suelto', espejo = true } = {}) {
    super(canvas);
    this.peinado = peinado;
    this.espejo = espejo;
    this.glint = glint();
    this.lag = 0; // la melena llega un poco después que la cabeza
  }

  /** La interpolación de la pose (1 - exp(-dt * 11), suave) es la de Kerno: así los dos se mueven con la misma inercia. */
  step(dt, o) {
    super.step(dt, o);
    const to = (this.espejo ? -1 : 1) * (this.p.head * 0.9 + this.p.lean * 0.7) + this.tail * 0.55 * (this.espejo ? -1 : 1);
    this.lag += (to - this.lag) * (1 - Math.exp(-dt * 9));
  }

  draw() {
    const c = this.c, p = this.espejo ? mirror(this.p) : this.p, T = 72;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.W, this.H);
    const gx = this.W / 2, gy = this.H - 22, hopY = p.hop * 64;

    c.globalAlpha = 0.5 - p.hop * 0.3;
    this.blob((x) => x.ellipse(gx + p.x * T * 0.5, gy + 6, 50 - p.hop * 20, 7.5, 0, 0, TAU), 'rgba(255,255,255,.16)', null);
    c.globalAlpha = 1;

    const hip = [gx + p.x * T, gy - 58 + p.y * T * 0.9 - hopY];
    hip[1] = min(hip[1], gy - 34 - hopY);
    const up = [sin(p.lean), -cos(p.lean)];
    const neck = [hip[0] + up[0] * TORSO, hip[1] + up[1] * TORSO];
    const tilt = p.lean * 0.5 + p.head * 0.85;

    this.inHead(neck, tilt, () => this.hairBack());
    for (const s of [-1, 1]) this.leg(hip, s, gx + s * 20 + (s < 0 ? p.lx : p.rx) * T, gy - 4 + (s < 0 ? p.ly : p.ry) * T - hopY);
    this.torso(hip, p.lean);
    this.limb([neck[0], neck[1] + 6], [neck[0], neck[1]], [neck[0] + sin(tilt) * 9, neck[1] - 10], 13, C.skin);
    this.inHead(neck, tilt, () => this.face(p));
    for (const s of [-1, 1]) this.arm(neck, up, s, s < 0 ? p.lu : p.ru, s < 0 ? p.lf : p.rf);
  }

  inHead(neck, tilt, fn) {
    const c = this.c;
    c.save(); c.translate(neck[0], neck[1] + 2); c.rotate(tilt); fn(); c.restore();
  }

  limb(a, b, d, w, col, deep = C.ink) {
    const x = this.c;
    x.lineCap = x.lineJoin = 'round';
    for (const [lw, s] of [[w + 5, deep], [w, col]]) {
      x.lineWidth = lw; x.strokeStyle = s;
      x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(b[0], b[1], d[0], d[1]); x.stroke();
    }
  }

  spark(x, y, z, phase) {
    const k = sin(this.t * 3.1 + phase);
    if (k < 0.05) return;
    this.c.globalAlpha = k;
    this.c.drawImage(this.glint, x - z / 2, y - z / 2, z, z);
    this.c.globalAlpha = 1;
  }

  leg(hip, s, fx, fy) {
    const c = this.c, a = [hip[0] + s * 13, hip[1] + 4], d = hypot(fx - a[0], fy - a[1]);
    const knee = [(a[0] + fx) / 2 + s * max(0, 56 - d) * 0.8, (a[1] + fy) / 2];
    this.sneaker(fx, fy, s);
    // Vaquero ancho con el bajo un poco acampanado
    this.limb(a, knee, [fx, fy - 13], 23, C.jean, C.jeanDeep);
    // El bajo sigue el ángulo real de la pantorrilla
    c.save(); c.translate(fx, fy - 13); c.rotate(max(-0.6, min(0.6, atan2(knee[0] - fx, fy - 13 - knee[1]))) * 0.8);
    this.blob((x) => { x.moveTo(-12.6, -11); x.quadraticCurveTo(-13, 0, -16, 8); x.quadraticCurveTo(0, 13, 16, 8); x.quadraticCurveTo(13, 0, 12.6, -11); }, C.jean, C.jeanDeep, 2.5);
    this.blob((x) => x.ellipse(0, -9, 11.4, 6, 0, 0, TAU), C.jean, null);
    c.restore();
    // Costura exterior y luz
    c.strokeStyle = C.jeanShade; c.lineWidth = 2; c.beginPath();
    c.moveTo(a[0] + s * 7, a[1] + 6); c.quadraticCurveTo(knee[0] + s * 7, knee[1], fx + s * 9, fy - 9); c.stroke();
    this.spark((a[0] + knee[0]) / 2 - s * 3, (a[1] + knee[1]) / 2 + 3, 15, s * 1.7);
    this.spark(knee[0] + s * 2, knee[1] + 9, 11, s * 2.6 + 2);
  }

  /** Bamba blanca de caña baja, en tres cuartos: suela gruesa, puntera, cordones y talonera. */
  sneaker(fx, fy, s) {
    const c = this.c;
    c.save(); c.translate(fx, fy); c.scale(s, 1);
    this.blob((x) => { x.moveTo(-12, 0); x.bezierCurveTo(-14, -8, -12, -15, -8, -16); x.lineTo(7, -16); x.quadraticCurveTo(12, -9, 19, -6.5); x.quadraticCurveTo(25, -4, 24.5, 3); x.lineTo(-12, 3); x.closePath(); }, C.shoe, C.ink, 2.3);
    this.blob((x) => { x.moveTo(-12.4, -1); x.bezierCurveTo(-14, -8, -12, -13, -9, -15); x.quadraticCurveTo(-5, -8, -6.5, 2); x.lineTo(-12.4, 2); x.closePath(); }, C.sole, null); // talonera
    c.lineCap = 'round'; c.strokeStyle = C.sole; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(15.5, 2); c.quadraticCurveTo(14.5, -4, 18.5, -6.2); c.moveTo(-5, 1); c.quadraticCurveTo(2, -1, 5, -8); c.stroke(); // puntera y costura
    c.strokeStyle = C.silverDeep; c.lineWidth = 1.5;
    c.beginPath(); for (const [x, y] of [[6.5, -11], [9.6, -8.4], [13, -6.2]]) { c.moveTo(x - 3.4, y + 2.6); c.lineTo(x + 1.6, y - 0.6); } c.stroke(); // cordones
    this.blob((x) => { x.moveTo(-13.5, 1.5); x.lineTo(24.5, 1.5); x.quadraticCurveTo(27.5, 2.5, 26, 6); x.quadraticCurveTo(25, 8.6, 21, 8.6); x.lineTo(-10.5, 8.6); x.quadraticCurveTo(-15, 8, -13.5, 1.5); x.closePath(); }, C.shoe, C.ink, 2.1);
    c.strokeStyle = C.sole; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-11, 5.6); c.lineTo(23.5, 5.6); c.stroke();
    c.restore();
  }

  torso(hip, lean) {
    const c = this.c;
    c.save(); c.translate(hip[0], hip[1]); c.rotate(lean);
    // Cadera del vaquero, botón y bolsillos
    this.blob((x) => { x.moveTo(-21, -10); x.bezierCurveTo(-27, 2, -26, 12, -22, 15); x.quadraticCurveTo(0, 21, 22, 15); x.bezierCurveTo(26, 12, 27, 2, 21, -10); x.closePath(); }, C.jean, C.jeanDeep, 2.6);
    c.strokeStyle = C.jeanShade; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, -4); c.lineTo(0, 13); c.moveTo(-20, 3); c.quadraticCurveTo(-13, 5, -11, -4); c.moveTo(20, 3); c.quadraticCurveTo(13, 5, 11, -4); c.stroke();
    // Camiseta blanca entallada
    this.blob((x) => {
      x.moveTo(-13, -TORSO + 1); x.quadraticCurveTo(-25, -TORSO + 3, -24, -TORSO + 15);
      x.quadraticCurveTo(-16, -24, -23, -3); x.quadraticCurveTo(0, 4, 23, -3);
      x.quadraticCurveTo(16, -24, 24, -TORSO + 15); x.quadraticCurveTo(25, -TORSO + 3, 13, -TORSO + 1);
      x.quadraticCurveTo(0, -TORSO + 9, -13, -TORSO + 1); x.closePath();
    }, C.tee, C.teeInk, 2.4);
    c.strokeStyle = C.teeShade; c.lineWidth = 2; c.lineCap = 'round'; // pliegues de la cintura, como en su camiseta
    c.beginPath(); c.moveTo(17, -23); c.quadraticCurveTo(4, -18, -9, -20); c.moveTo(18, -16); c.quadraticCurveTo(4, -10, -12, -13); c.moveTo(19, -9); c.quadraticCurveTo(8, -5, -4, -6); c.stroke();
    c.restore();
  }

  arm(neck, up, s, u, f) {
    const a = [neck[0] + s * 19 - up[0] * 9, neck[1] - up[1] * 9];
    const e = [a[0] + u[0] * UPPER, a[1] + u[1] * UPPER], h = [e[0] + f[0] * FORE, e[1] + f[1] * FORE];
    const bend = (k) => [e[0] + (e[0] - (a[0] + h[0]) / 2) * k, e[1] + (e[1] - (a[1] + h[1]) / 2) * k];
    this.limb(a, bend(0.5), h, 11, C.skin);
    this.inked(a, bend(0.5), h, s);
    // Manga corta y ancha
    const m = [a[0] + u[0] * 17, a[1] + u[1] * 17];
    this.limb(a, a, m, 17, C.tee, C.teeInk);
    this.blob((x) => x.arc(a[0] - s * 3, a[1] + 1, 7.5, 0, TAU), C.tee, null);
    // Mano con pulgar
    const r = atan2(h[1] - e[1], h[0] - e[0]);
    this.blob((x) => x.ellipse(h[0] + cos(r - s * 0.9) * 7, h[1] + sin(r - s * 0.9) * 7, 3.6, 3.6, 0, 0, TAU), C.skin, C.ink, 2);
    this.blob((x) => x.arc(h[0] + cos(r) * 2, h[1] + sin(r) * 2, 7.4, 0, TAU), C.skin, C.ink, 2.4);
    this.blob((x) => x.arc(h[0] - cos(r) * 1, h[1] - sin(r) * 1, 5.4, 0, TAU), C.skin, null);
  }

  /** Coloca el lienzo sobre el brazo (que es una curva): x hacia la mano, y a lo ancho. t = 0 hombro … 1 mano. */
  onArm(a, b, d, t, fn) {
    const u = 1 - t, c = this.c, at = (k) => u * u * a[k] + 2 * u * t * b[k] + t * t * d[k], dv = (k) => 2 * u * (b[k] - a[k]) + 2 * t * (d[k] - b[k]);
    const r = atan2(dv(1), dv(0));
    c.save(); c.translate(at(0), at(1)); c.rotate(r); fn(c, r); c.restore();
  }

  /** Tatuajes finos y joyas. s < 0 es su brazo derecho (a la izquierda de quien mira). */
  inked(a, b, d, s) {
    const ink = (c) => { c.strokeStyle = c.fillStyle = C.tattoo; c.lineWidth = 0.95; c.lineCap = 'round'; c.globalAlpha = 0.82; };
    const leaf = (c, x, y, an, l) => { c.save(); c.translate(x, y); c.rotate(an); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.5, -l * 0.36, l, 0); c.quadraticCurveTo(l * 0.5, l * 0.36, 0, 0); c.stroke(); c.restore(); };
    if (s < 0) {
      this.onArm(a, b, d, 0.66, (c) => { // ramita del antebrazo
        ink(c); c.beginPath(); c.moveTo(-10, 2.4); c.quadraticCurveTo(-1, -1.4, 9, 0.8); c.stroke();
        for (const [x, y, an, l] of [[-7, 1.2, -0.7, 4.6], [-4.6, 0.4, 0.75, 4.4], [-1.6, -0.3, -0.7, 4.6], [1.4, -0.3, 0.75, 4.4], [4.4, 0, -0.7, 4.2]]) leaf(c, x, y, an, l);
      });
      this.onArm(a, b, d, 0.9, (c) => { ink(c); c.beginPath(); c.moveTo(-2.4, 2); c.quadraticCurveTo(1, 0, 4, -1.4); c.stroke(); leaf(c, 0, 0.6, -0.9, 4); leaf(c, 1.6, 0, 0.7, 3.8); }); // hojas de la muñeca
      this.onArm(a, b, d, 0.825, (c, r) => { // pulsera de plata con charms que cuelgan hacia el suelo
        for (const [w, col] of [[3.8, C.silverDeep], [2.1, C.silver]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-0.6, -6.4); c.quadraticCurveTo(1.6, 0, -0.6, 6.4); c.stroke(); }
        const gx = sin(r), gy = cos(r), sw = sin(this.t * 5) * 0.8 + this.tail * 2;
        for (const [y, l, z] of [[-4.6, 3.4, 1.7], [-1.4, 4.8, 2], [1.9, 3.8, 1.6], [4.9, 4.6, 1.9]]) {
          const x0 = 0.8 - abs(y) * 0.16, x = x0 + gx * l + gy * sw, q = y + gy * l - gx * sw;
          c.lineWidth = 1; c.strokeStyle = C.silver; c.beginPath(); c.moveTo(x0, y); c.lineTo(x, q); c.stroke();
          this.blob((k) => k.arc(x, q, z, 0, TAU), C.silver, C.silverDeep, 0.9);
        }
        this.spark(1, 0, 13, 1.2);
      });
    } else {
      this.onArm(a, b, d, 0.5, (c) => { // florecilla junto al codo
        ink(c); c.beginPath(); c.moveTo(-6.4, 1.8); c.quadraticCurveTo(-1, 1.6, 2, -0.6); c.stroke();
        for (let i = 0; i < 5; i++) leaf(c, 2.6, -0.8, (i / 5) * TAU, 3.4);
        leaf(c, -4.4, 1.8, -0.9, 3.8); leaf(c, -2.4, 1.6, 0.8, 3.4);
      });
      this.onArm(a, b, d, 0.82, (c) => { // Apple Watch: correa plateada y pantalla oscura
        for (const [w, col] of [[7.4, C.silverDeep], [5.4, '#dfe3ee']]) { c.lineCap = 'butt'; c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(0, -7.2); c.lineTo(0, 7.2); c.stroke(); }
        this.blob((x) => x.roundRect(-5.2, -4.7, 10.4, 9.4, 3), C.glass, C.silver, 1.5);
        c.lineCap = 'round'; c.lineWidth = 1.1; c.strokeStyle = '#8be04e'; c.beginPath(); c.arc(0, 0, 2.5, -PI / 2, PI * 0.8); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.moveTo(-3.4, -2.8); c.lineTo(-1.4, -2.8); c.stroke();
      });
    }
    this.c.globalAlpha = 1;
  }

  /** Melena larga y lisa por detrás del cuerpo; las puntas se balancean con retraso. */
  hairBack() {
    const w = this.lag * 30;
    if (this.peinado === 'semirecogido') { // coleta alta que asoma por detrás
      this.blob((x) => { x.moveTo(8, -100); x.bezierCurveTo(26, -128, 60 - w * 0.3, -112, 56 - w * 0.6, -62); x.quadraticCurveTo(46, -78, 30, -84); x.closePath(); }, C.hair, C.rim, 2.4);
    }
    this.blob((x) => {
      x.moveTo(-50, -52);
      x.bezierCurveTo(-56, -20, -55 - w * 0.4, 16, -50 - w, 50);
      x.quadraticCurveTo(-26 - w, 59, 0 - w, 55);
      x.quadraticCurveTo(26 - w, 59, 50 - w, 50);
      x.bezierCurveTo(55 - w * 0.4, 16, 56, -20, 50, -52);
      x.closePath();
    }, C.hair, C.rim, 2.4);
  }

  /** Gafas de pasta negra, redondeadas y finas, con cristal transparente y un reflejo leve. */
  glasses(dx) {
    const c = this.c, y = -38;
    c.lineCap = c.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const x = dx + s * 17.2, lens = (k) => { k.moveTo(x - s * 11.4, y - 7.5); k.bezierCurveTo(x - s * 8, y - 12.6, x + s * 9, y - 13.4, x + s * 13.2, y - 9.4); k.bezierCurveTo(x + s * 14.6, y + 4, x + s * 9, y + 12.6, x, y + 12.4); k.bezierCurveTo(x - s * 9.4, y + 12.2, x - s * 12.6, y + 3, x - s * 11.4, y - 7.5); k.closePath(); };
      this.blob(lens, 'rgba(190,214,255,.1)', C.frame, 2.7);
      c.strokeStyle = C.frame; c.lineWidth = 3.6; c.beginPath(); c.moveTo(x - s * 9.6, y - 10); c.quadraticCurveTo(x + s * 3, y - 13.4, x + s * 13.2, y - 9.6); c.stroke(); // ceja de la montura
      c.lineWidth = 2.8; c.beginPath(); c.moveTo(x + s * 13.4, y - 8.4); c.lineTo(s * 40, y - 7); c.stroke(); // patilla
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 5, y - 8.4); c.lineTo(x + 8.6, y - 4.4); c.stroke();
    }
    c.strokeStyle = C.frame; c.lineWidth = 2.7; c.beginPath(); c.moveTo(dx - 6, y - 4.6); c.quadraticCurveTo(dx, y - 8.4, dx + 6, y - 4.6); c.stroke();
  }

  face(p) {
    const c = this.c, look = p.head * 13 + p.x * 7, w = this.lag * 26;
    // Casco de pelo
    this.blob((x) => { x.moveTo(-51, -40); x.bezierCurveTo(-60, -118, 60, -118, 51, -40); x.closePath(); }, C.hair, C.rim, 2.4);
    // Cara: mofletes redondos y barbilla suave
    this.blob((x) => {
      x.moveTo(-40, -50); x.bezierCurveTo(-42, -22, -26, -5, 0, -4);
      x.bezierCurveTo(26, -5, 42, -22, 40, -50); x.bezierCurveTo(38, -84, -38, -84, -40, -50); x.closePath();
    }, C.skin, C.skinDeep, 2.2);

    // Colorete
    c.globalAlpha = 0.4;
    for (const s of [-1, 1]) this.blob((x) => x.ellipse(s * 25 + look * 0.5, -25, 7.5, 4.6, 0, 0, TAU), C.blush, null);
    c.globalAlpha = 1;

    // Ojos, pestañas y cejas
    const closed = p.shut > 0.5 || this.blink < 0;
    c.lineCap = 'round';
    for (const s of [-1, 1]) {
      const ex = s * 17 + look * 0.7, ey = -38;
      c.strokeStyle = C.ink;
      if (closed) {
        c.lineWidth = 3.2; c.beginPath(); c.arc(ex, ey + 4, 7.5, PI * 1.12, PI * 1.88); c.stroke();
      } else {
        this.blob((x) => x.ellipse(ex, ey, 7.6, 10, 0, 0, TAU), '#fffdf9', null);
        this.blob((x) => x.ellipse(ex + look * 0.12, ey + 0.6, 6.4, 9, 0, 0, TAU), '#3d211a', null);
        this.blob((x) => x.ellipse(ex + look * 0.12, ey + 4.6, 4.2, 3.6, 0, 0, TAU), '#8a5238', null);
        this.blob((x) => x.arc(ex + 2.3, ey - 3.6, 2.7, 0, TAU), '#fff', null);
        this.blob((x) => x.arc(ex - 2.4, ey + 4, 1.3, 0, TAU), '#fff', null);
        c.lineWidth = 3; c.beginPath(); c.arc(ex, ey + 1, 9.2, PI * 1.13, PI * 1.87); c.stroke();
      }
      c.lineWidth = 2.1; c.beginPath(); c.moveTo(ex + s * 8, ey - 5); c.lineTo(ex + s * 11.6, ey - 8.4); c.stroke();
      c.lineWidth = 2.8; c.strokeStyle = C.hair; c.beginPath(); c.moveTo(ex - s * 7, ey - 18); c.quadraticCurveTo(ex + s * 2, ey - 22.5, ex + s * 10, ey - 17.5); c.stroke();
    }

    this.glasses(look * 0.7);

    // Nariz y arito de plata
    const nx = look * 0.95;
    c.strokeStyle = C.skinDeep; c.lineWidth = 2; c.beginPath(); c.moveTo(nx - 3, -24.5); c.quadraticCurveTo(nx, -22, nx + 3, -24.5); c.stroke();
    for (const [lw, col] of [[2.1, C.silverDeep], [1.1, C.silver]]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.arc(nx - 3.8, -23.2, 2.1, PI * 0.05, PI * 1.45); c.stroke(); }
    this.spark(nx - 6, -24, 7, 0.6);

    // Boca
    const mx = look * 0.85;
    c.strokeStyle = C.ink; c.lineWidth = 2.4; c.beginPath();
    if (p.smile > 0.75) {
      c.moveTo(mx - 7.5, -16.5); c.quadraticCurveTo(mx, -14, mx + 7.5, -16.5); c.quadraticCurveTo(mx + 5.5, -8, mx, -8); c.quadraticCurveTo(mx - 5.5, -8, mx - 7.5, -16.5); c.closePath();
      c.fillStyle = '#8f2f3a'; c.fill(); c.stroke();
      this.blob((x) => x.ellipse(mx, -10.2, 3.4, 1.7, 0, 0, TAU), '#f08a8a', null);
    } else {
      c.strokeStyle = C.lip; c.lineWidth = 3; c.moveTo(mx - 7, -14); c.quadraticCurveTo(mx, -13 + p.smile * 7, mx + 7, -14); c.stroke();
    }

    // Raya en medio: dos cortinas lisas que enmarcan la cara y caen por delante de los hombros
    const part = look * 0.25, half = this.peinado === 'semirecogido';
    for (const s of [-1, 1]) {
      const tip = half ? 6 : 34;
      this.blob((x) => {
        x.moveTo(part, -97);
        x.bezierCurveTo(part + s * 12, -84, s * 33, -76, s * 36, -46);
        x.bezierCurveTo(s * 38, -24, s * 35 - w * 0.3, 0, s * 35 - w * 0.8, tip);
        x.quadraticCurveTo(s * 44 - w * 0.8, tip + 9, s * 52 - w * 0.8, tip + 4);
        x.bezierCurveTo(s * 57 - w * 0.3, -4, s * 58, -30, s * 53, -50);
        x.bezierCurveTo(s * 50, -92, s * 24, -101, part, -97); x.closePath();
      }, C.hair, C.hairDeep, 2.6);
      c.strokeStyle = C.shine; c.lineWidth = 3; c.beginPath(); // brillo del liso
      c.moveTo(s * 30, -85); c.quadraticCurveTo(s * 45, -72, s * 46, -48); c.stroke();
      c.lineWidth = 1.8; c.beginPath(); c.moveTo(s * 47, -40); c.quadraticCurveTo(s * 48, -18, s * 45 - w * 0.4, 6); c.stroke();
    }
    c.strokeStyle = C.skinDeep; c.lineWidth = 1.6; c.beginPath(); c.moveTo(part, -97); c.lineTo(part, -84); c.stroke();
  }
}
