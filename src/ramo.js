// Ramo 360º: malla real (cada pétalo es geometría) con texturas de las fotos y la luz ya horneada por vértice.
// Se genera con scripts/prepare_ramo.py. Aquí solo se gira: una llamada de dibujo por fotograma, sin sombras ni filtros.
const { sin, cos, min, max, abs, exp, PI } = Math;
const TAU = PI * 2;
const ELEV = 0.60, ELEV_MIN = 0.16, ELEV_MAX = 1.25; // inclinación de la cámara (rad)
const AUTO = 0.30;                                   // giro lento cuando nadie lo toca (rad/s)
const ALTO = 2.52, ANCHO = 2.70, CENTRO = -0.44;     // encuadre, en unidades de la malla

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 t; layout(location=2) in vec4 l; layout(location=3) in vec3 n;
uniform vec4 giro; uniform vec4 marco; uniform float esc;
out vec2 uv; out vec3 luz; out vec3 nor; out float bri;
void main() {
  vec3 q = p * esc; q.y -= marco.z;
  vec3 a = vec3(q.x * giro.x + q.z * giro.y, q.y, q.z * giro.x - q.x * giro.y);
  vec3 b = vec3(a.x, a.y * giro.z - a.z * giro.w, a.y * giro.w + a.z * giro.z);
  vec3 m = vec3(n.x * giro.x + n.z * giro.y, n.y, n.z * giro.x - n.x * giro.y);
  nor = vec3(m.x, m.y * giro.z - m.z * giro.w, m.y * giro.w + m.z * giro.z);
  uv = t; luz = l.rgb * l.rgb * 4.; bri = l.a;
  float w = 1. - b.z / 9.;
  gl_Position = vec4(b.x * marco.x, b.y * marco.y, -b.z * .22 * w, w);
}`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D tex; uniform float ver;
in vec2 uv; in vec3 luz; in vec3 nor; in float bri; out vec4 col;
void main() {
  vec3 c = texture(tex, uv, -.6).rgb; c *= c * (c * .305306 + .682171) + .0125;
  vec3 n = normalize(nor); if (n.z < 0.) n = -n;
  float borde = 1. - n.z, h = max(dot(n, normalize(vec3(-.32, .62, .72))), 0.);
  vec3 q = c * luz * 1.06 + luz * (bri * .22 * pow(h, 26.) + .035 * borde * borde * borde);
  q = q * (2.51 * q + .03) / (q * (2.43 * q + .59) + .14) * 1.06;
  col = vec4(pow(clamp(q, 0., 1.), vec3(1. / 2.2)), 1.) * ver;
}`;

// Estela: cintas de puntitos con los colores de las flores que rodean el ramo en 3D de verdad (pasan por detrás y por delante).
// Todo el movimiento se calcula en la GPU: el bucle solo manda tres números.
export const COLORES = ['#FF6FA6', '#CB80E6', '#F6E67E', '#FFF6EA', '#E59AEE', '#9CCB45']; // gerbera, margaritas, rosa, clavel, malva claro, tallos
const CINTAS = COLORES.length, POR_CINTA = 230, GLIFOS = '.+*:.*#+';
const VS_E = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec3 color;
uniform vec4 giro; uniform vec4 marco; uniform vec4 cola; uniform float ver;
out vec4 tinte; flat out float glifo;
void main() {
  float q = a.x, r = a.y, s = a.z, s2 = a.w, u = r / ${CINTAS}.;
  float an = cola.x * (.86 + .3 * fract(r * .618)) + u * 6.2832 - q * cola.y * (.8 + .5 * fract(r * .37));
  float y = .02 + (.3 + .2 * u) * sin(an * .43 + r * 2.1), suelta = .03 + q * .2;
  float radio = 1.02 + .19 * cos(y * 1.9) + .1 * sin(an * .7 + r * 3.) + (s - .5) * suelta;
  y += (s2 - .5) * suelta * 1.5 + .025 * sin(cola.z * 2. + s * 40.) - q * q * .12;
  vec3 b = vec3(cos(an) * radio, 0., sin(an) * radio); y -= marco.z;
  b = vec3(b.x, y * giro.z - b.z * giro.w, y * giro.w + b.z * giro.z);
  float w = 1. - b.z / 9., brillo = .55 + .45 * sin(cola.z * (2. + s2 * 5.) + s * 50.);
  gl_Position = vec4(b.x * marco.x, b.y * marco.y, -b.z * .22 * w, w);
  float borde = smoothstep(1., .82, abs(gl_Position.y / w));
  tinte = vec4(mix(color, vec3(1.), .3 * smoothstep(.04, 0., q)), pow(1. - q, .85) * mix(brillo, 1., .35) * borde * ver);
  glifo = floor(s2 * 8.);
  gl_PointSize = cola.w * mix(1.2, .75, q) * (.75 + .5 * s) * (1. + b.z * .16);
}`;
const FS_E = `#version 300 es
precision mediump float;
uniform sampler2D letras; in vec4 tinte; flat in float glifo; out vec4 col;
void main() { float a = texture(letras, vec2((gl_PointCoord.x + glifo) / 8., gl_PointCoord.y)).a * tinte.a; if (a < .02) discard; col = vec4(tinte.rgb * a, a * .8); }`;

const programa = (g, vs, fs) => {
  const pr = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) {
    const sh = g.createShader(t); g.shaderSource(sh, s); g.compileShader(sh);
    if (!g.getShaderParameter(sh, g.COMPILE_STATUS) && !g.isContextLost()) { console.error(g.getShaderInfoLog(sh)); return null; }
    g.attachShader(pr, sh);
  }
  g.linkProgram(pr);
  return pr;
};

export class Ramo {
  constructor() {
    this.cv = document.createElement('canvas');
    this.cv.className = 'ramo3d'; this.cv.tabIndex = 0;
    this.cv.setAttribute('role', 'img');
    this.cv.setAttribute('aria-label', 'Tu ramo en 360 grados: arrastra para girarlo');
    this.yaw = 0; this.vel = 0; this.elev = ELEV; this.dir = 1; this.auto = 0; this.listo = false; this.activo = false; this.agarre = null;
    this.cola = this.largo = this.reloj = this.verE = 0; // estela: por dónde va, cuánto se estira y cuánto se ve
    this.quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.gestos();
  }

  async cargar(bin, img) {
    if (!bin || !img) return false;
    this.buf = await fetch(bin).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    this.img = img;
    this.cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.listo = false; });
    this.cv.addEventListener('webglcontextrestored', () => this.montarGL());
    return this.montarGL();
  }

  montarGL() {
    const g = (this.gl = this.cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }));
    if (!g) return false;
    const d = new DataView(this.buf), nv = d.getUint32(4, true), nt = d.getUint32(8, true), esc = d.getFloat32(12, true), P = 20, A = 16 + nt * 8;
    this.tramos = Array.from({ length: nt }, (_, i) => [d.getUint32(16 + i * 8, true), d.getUint32(20 + i * 8, true)]);
    const pr = (this.pr = programa(g, VS, FS));
    if (!pr) return false;
    this.montarEstela(g);
    g.useProgram(pr);
    const vb = g.createBuffer(), ib = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(this.buf, A, nv * P), g.STATIC_DRAW);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(this.buf, A + nv * P), g.STATIC_DRAW);
    // Índices de 16 bits: la malla va en tramos y cada uno recuerda dónde empiezan sus vértices
    this.vaos = this.tramos.map(([v0]) => {
      const a = g.createVertexArray(); g.bindVertexArray(a);
      g.bindBuffer(g.ARRAY_BUFFER, vb); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib);
      for (const [i, n, t, o] of [[0, 3, g.SHORT, 0], [1, 2, g.UNSIGNED_SHORT, 8], [2, 4, g.UNSIGNED_BYTE, 12], [3, 3, g.BYTE, 16]]) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, t, true, P, v0 * P + o); }
      return a;
    });
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, this.img);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAX_LEVEL, 3); // más allá se mezclarían unos pétalos con otros
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    const an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    g.enable(g.DEPTH_TEST); g.clearColor(0, 0, 0, 0);
    this.u = Object.fromEntries(['giro', 'marco', 'esc', 'ver'].map((k) => [k, g.getUniformLocation(pr, k)]));
    g.uniform1f(this.u.esc, esc); g.uniform1f(this.u.ver, 1);
    return (this.listo = true);
  }

  montarEstela(g) {
    this.pe = programa(g, VS_E, FS_E);
    if (!this.pe) return; // sin estela, el ramo sigue igual
    const N = CINTAS * POR_CINTA, d = new Float32Array(N * 7), rgb = COLORES.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
    for (let i = 0; i < N; i++) {
      const r = i % CINTAS, q = Math.pow(((i / CINTAS) | 0) / POR_CINTA, 1.05), c = rgb[Math.random() < 0.16 ? (Math.random() * CINTAS) | 0 : r];
      d.set([q, r, Math.random(), Math.random() * 0.999, ...c], i * 7);
    }
    this.va = g.createVertexArray(); g.bindVertexArray(this.va);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 28, 0);
    g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.FLOAT, false, 28, 16);
    g.bindVertexArray(null);
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 256; cv.height = 32;
    c.fillStyle = '#fff'; c.font = '700 30px "Space Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    [...GLIFOS].forEach((l, i) => c.fillText(l, i * 32 + 16, 16 + (l === '*' ? 6 : l === '.' ? -8 : 0)));
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, cv); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.activeTexture(g.TEXTURE0);
    this.ue = Object.fromEntries(['giro', 'marco', 'cola', 'ver', 'letras'].map((k) => [k, g.getUniformLocation(this.pe, k)]));
    g.useProgram(this.pe); g.uniform1i(this.ue.letras, 1);
  }

  medida(w, h) {
    this.w = w; this.h = h;
    const k = min(window.devicePixelRatio || 1, 2), W = Math.round(w * k), H = Math.round(h * k);
    if (this.cv.width !== W || this.cv.height !== H) { this.cv.width = W; this.cv.height = H; }
    this.z = min(w / ANCHO, h / ALTO); // px por unidad
  }

  draw() {
    if (!this.listo) return;
    const g = this.gl, { yaw, elev, z, w, h } = this;
    g.viewport(0, 0, this.cv.width, this.cv.height);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.uniform4f(this.u.giro, cos(yaw), sin(yaw), cos(elev), sin(elev));
    g.uniform4f(this.u.marco, (2 * z) / w, (2 * z) / h, CENTRO, 0);
    let o = 0;
    this.tramos.forEach(([, n], i) => { g.bindVertexArray(this.vaos[i]); g.drawElements(g.TRIANGLES, n, g.UNSIGNED_SHORT, o); o += n * 2; });
    if (!this.pe || this.verE < 0.01) return;
    g.useProgram(this.pe); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false);
    g.uniform4f(this.ue.giro, 0, 0, cos(elev), sin(elev)); g.uniform4f(this.ue.marco, (2 * z) / w, (2 * z) / h, CENTRO, 0);
    g.uniform4f(this.ue.cola, this.cola, this.largo, this.reloj, (this.cv.width / w) * min(11, z * 0.068)); g.uniform1f(this.ue.ver, this.verE);
    g.bindVertexArray(this.va); g.drawArrays(g.POINTS, 0, CINTAS * POR_CINTA);
    g.depthMask(true); g.disable(g.BLEND); g.useProgram(this.pr);
  }

  /** Copia fija del ramo de frente: es la figura que dibujan las partículas del spray antes de aparecer el real. */
  foto(w, h) {
    this.yaw = 0; this.vel = 0; this.elev = ELEV; this.verE = 0;
    this.medida(w, h); this.draw();
    const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height;
    c.getContext('2d').drawImage(this.cv, 0, 0);
    return c;
  }

  /** Aparece dentro de `el`, ocupándolo entero, y se queda girando. */
  mostrar(el) {
    const r = el.getBoundingClientRect();
    this.cv.classList.remove('ve'); el.append(this.cv);
    this.medida(r.width, r.height); this.auto = 0; this.activo = true; this.verE = 0; this.cola = 0; this.largo = 0.2; this.caja = r; this.draw();
    requestAnimationFrame(() => this.cv.classList.add('ve'));
  }
  ajustar() { const r = this.activo && this.cv.parentElement?.getBoundingClientRect(); if (r) { this.medida(r.width, r.height); this.caja = r; } }
  ocultar() { this.activo = false; this.agarre = null; this.vel = 0; this.alMover = null; }

  gestos() {
    const cv = this.cv, soltar = (e) => { if (this.agarre?.id === e.pointerId) { if (performance.now() - this.agarre.t > 90) this.vel = 0; this.agarre = null; this.auto = 0; } };
    cv.addEventListener('pointerdown', (e) => { if (this.agarre) return; this.agarre = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; this.vel = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ } });
    cv.addEventListener('pointermove', (e) => {
      const a = this.agarre;
      if (!a || a.id !== e.pointerId) return;
      const now = performance.now(), dt = max(0.004, (now - a.t) / 1000), dx = (e.clientX - a.x) / (this.z * 1.05), dy = (e.clientY - a.y) / (this.z * 1.9);
      this.yaw += dx; this.elev = max(ELEV_MIN, min(ELEV_MAX, this.elev + dy));
      this.vel += (max(-9, min(9, dx / dt)) - this.vel) * 0.45;
      if (abs(dx) > 0.002) this.dir = dx > 0 ? 1 : -1;
      a.x = e.clientX; a.y = e.clientY; a.t = now; if (abs(dx) > 0.004) { this.alMover?.(); this.alMover = null; }
    });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, soltar);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); this.vel = k * 2.2; this.dir = k; } });
  }

  step(dt) {
    if (!this.activo || !this.listo || !this.cv.isConnected) return;
    if (!this.agarre) {
      this.auto = min(1, this.auto + dt / 1.6);
      const meta = this.quieto ? 0 : AUTO * this.dir * this.auto;
      this.vel += (meta - this.vel) * (1 - exp(-dt * 1.7));
      this.yaw = (this.yaw + this.vel * dt) % TAU;
      this.elev += (ELEV - this.elev) * (1 - exp(-dt * 0.9));
    }
    // La estela persigue al giro: gira con el ramo, se estira si lo lanzas y se recoge y se da la vuelta si cambias de sentido
    const lento = this.quieto ? 0.25 : 1;
    this.reloj += dt * lento;
    this.cola -= (this.vel * 1.1 + this.dir * 0.62 * lento) * dt;
    this.largo += (-this.dir * (1.9 + min(2.4, abs(this.vel) * 0.55)) - this.largo) * (1 - exp(-dt * 1.5));
    this.verE += (1 - this.verE) * (1 - exp(-dt * 0.9));
    this.draw();
  }

  /** Centro de las flores en pantalla: lo usan las partículas de fuera para acompañar a la estela. */
  foco() { const { caja: r, z } = this; return { x: r.left + r.width / 2, y: r.top + r.height / 2 + CENTRO * z * cos(this.elev) }; }
}
