// Capa WebGL para lo que hay a miles: letras de las partículas, chispas, drones y gotas. Son los mismos sprites, tamaños y
// colores que pintaría el lienzo 2D, pero cada grupo sale en UNA llamada de dibujo en vez de en miles de drawImage.
// Si no hay WebGL (o se pierde el contexto), `activo` es false y quien la usa sigue pintando en 2D.
const LETRA = 16, NL = 7, ZONAS = 56, BYTES = 20; // por punto: x, y, tamaño, zona (float) + rgba (bytes)

const VS = `#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec4 color;
uniform vec2 lienzo; uniform vec4 zonas[${ZONAS}]; out vec4 tinte; flat out vec4 zona;
void main() {
  gl_Position = vec4(p.x / lienzo.x * 2. - 1., 1. - p.y / lienzo.y * 2., 0., 1.);
  gl_PointSize = p.z; tinte = color; zona = vec4(zonas[int(p.w)].xyz, p.w < ${NL - 1}.5 ? -8. : 0.);
}`;
// Las letras tapan. Las luces suman: su opacidad es la de su canal más vivo, así el color premultiplicado siempre es válido
const FS = `#version 300 es
precision highp float;
uniform sampler2D hoja; uniform vec2 medida; uniform float suma; in vec4 tinte; flat in vec4 zona; out vec4 col;
void main() {
  vec4 t = texture(hoja, (zona.xy + clamp(gl_PointCoord * zona.z, .5, zona.z - .5)) / medida, zona.w) * tinte.a;
  t.rgb *= tinte.rgb; col = vec4(t.rgb, mix(t.a, max(t.r, max(t.g, t.b)), suma));
}`;
const VS_M = `#version 300 es
uniform vec4 caja; out vec2 uv;
void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 q = caja.xy + uv * caja.zw; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.); }`;
const FS_M = `#version 300 es
precision mediump float;
uniform sampler2D forma; uniform float a; in vec2 uv; out vec4 col;
void main() { col = vec4(0., 0., 0., texture(forma, uv).a * a); }`;

class Lista {
  constructor(max) { this.max = max; this.n = 0; this.f = new Float32Array(max * 5); this.b = new Uint8Array(this.f.buffer); }
  /** Centro (x, y) y lado z en píxeles reales; color 0-255 y opacidad 0-1. */
  pon(zona, r, g, b, x, y, z, a) {
    if (this.n >= this.max) return;
    const i = this.n++ * 5, k = i * 4 + 16, f = this.f, q = this.b;
    f[i] = x; f[i + 1] = y; f[i + 2] = z; f[i + 3] = zona;
    q[k] = r; q[k + 1] = g; q[k + 2] = b; q[k + 3] = a * 255;
  }
}

export class Glifos {
  constructor(debajo) {
    this.activo = this.sucio = false;
    this.fondo = new Lista(11000); this.letras = new Lista(4600); this.frente = new Lista(11000); // en este orden, de detrás a delante
    const cv = (this.cv = document.createElement('canvas'));
    cv.id = 'glifos'; cv.setAttribute('aria-hidden', 'true'); debajo.after(cv);
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.activo = false; });
    cv.addEventListener('webglcontextrestored', () => this.montar());
  }

  /** Reúne todos los sprites en una hoja. `luces`: [imagen, x, y, lado]. `forma`: silueta que tapa lo de `fondo`. Una vez, en la precarga. */
  preparar(letras, luces, forma) {
    const h = document.createElement('canvas'), M = 8; h.width = 512; h.height = 512;
    const c = h.getContext('2d'); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${LETRA - 1}px "Space Mono", monospace`;
    this.zonas = new Float32Array(ZONAS * 4);
    let x = 0, y = 0, fila = 0;
    const hueco = (i, s) => { if (x + s > 512) { x = 0; y += fila + M; fila = 0; } this.zonas.set([x, y, s, 0], i * 4); const q = [x, y]; x += s + M; fila = Math.max(fila, s); return q; };
    [...letras].forEach((l, i) => { const [a, b] = hueco(i, LETRA); c.fillText(l, a + LETRA / 2, b + LETRA / 2 + (l === '*' ? 3 : l === '.' ? -4 : 0)); });
    luces.map((l, i) => [i, l]).sort((a, b) => b[1][3] - a[1][3]).forEach(([i, [img, sx, sy, s]]) => { const [a, b] = hueco(NL + i, s); c.drawImage(img, sx, sy, s, s, a, b, s, s); });
    this.hoja = h; this.forma = forma; this.montar();
  }

  montar() {
    const g = (this.g ??= this.cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true }));
    if (!g || !this.hoja || g.isContextLost()) return;
    const programa = (vs, fs, ...us) => {
      const pr = g.createProgram();
      for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]]) { const sh = g.createShader(t); g.shaderSource(sh, s); g.compileShader(sh); g.attachShader(pr, sh); }
      g.linkProgram(pr);
      return g.getProgramParameter(pr, g.LINK_STATUS) && { pr, ...Object.fromEntries(us.map((u) => [u, g.getUniformLocation(pr, u)])) };
    };
    const textura = (n, img, mip) => {
      g.activeTexture(g.TEXTURE0 + n); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, img);
      for (const e of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, e, g.CLAMP_TO_EDGE);
      if (mip) { g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAX_LEVEL, 3); g.generateMipmap(g.TEXTURE_2D); }
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
    };
    const p = (this.p = programa(VS, FS, 'lienzo', 'zonas', 'medida', 'suma')), m = (this.m = programa(VS_M, FS_M, 'caja', 'forma', 'a'));
    if (!p || !m) return;
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    textura(1, this.forma); textura(0, this.hoja, true);
    g.useProgram(m.pr); g.uniform1i(m.forma, 1);
    g.useProgram(p.pr); g.uniform4fv(p.zonas, this.zonas); g.uniform2f(p.medida, this.hoja.width, this.hoja.height);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, BYTES, 0);
    g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.UNSIGNED_BYTE, true, BYTES, 16);
    g.enable(g.BLEND); g.clearColor(0, 0, 0, 0);
    this.mem = null; this.activo = true;
  }

  /** Lienzo aparte que recuerda el fotograma anterior: solo existe mientras hay estelas. */
  memoria(W, H) {
    const { g } = this;
    if (this.mem?.W === W && this.mem.H === H) return this.mem.fb;
    this.olvida();
    const t = g.createTexture(), fb = g.createFramebuffer();
    g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, W, H); g.activeTexture(g.TEXTURE0);
    g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.clear(g.COLOR_BUFFER_BIT);
    this.mem = { W, H, t, fb };
    return fb;
  }
  olvida() { if (this.mem) { this.g.deleteFramebuffer(this.mem.fb); this.g.deleteTexture(this.mem.t); this.mem = null; } }

  puntos(l, suma) {
    const { g, p } = this;
    if (!l.n) return;
    g.blendFunc(g.ONE, suma ? g.ONE : g.ONE_MINUS_SRC_ALPHA); g.uniform1f(p.suma, suma);
    g.bufferData(g.ARRAY_BUFFER, l.b.subarray(0, l.n * BYTES), g.STREAM_DRAW);
    g.drawArrays(g.POINTS, 0, l.n);
    l.n = 0;
  }

  /** Vuelca lo apuntado en este fotograma. `tapa` = { x, y, w, h, a } en píxeles reales: dónde está la silueta que oculta el fondo. `borra` < 1 deja estela: solo oscurece lo anterior. */
  pintar(W, H, tapa, borra = 1) {
    const { g, cv, fondo, letras, frente } = this, n = fondo.n + letras.n + frente.n;
    if (!this.activo) { fondo.n = letras.n = frente.n = 0; return; }
    if (!n && !this.sucio) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.viewport(0, 0, W, H);
    const estela = borra < 1 && this.memoria(W, H);
    if (estela) {
      g.bindFramebuffer(g.FRAMEBUFFER, estela);
      g.useProgram(this.m.pr); g.uniform4f(this.m.caja, 0, 0, 1, 1); g.blendColor(0, 0, 0, 1 - borra); g.blendFunc(g.ZERO, g.CONSTANT_ALPHA); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    } else { this.olvida(); g.clear(g.COLOR_BUFFER_BIT); }
    this.sucio = n > 0 || !!estela;
    g.useProgram(this.p.pr); g.uniform2f(this.p.lienzo, W, H);
    if (fondo.n) {
      this.puntos(fondo, 1);
      if (tapa) {
        g.useProgram(this.m.pr); g.uniform4f(this.m.caja, tapa.x / W, tapa.y / H, tapa.w / W, tapa.h / H); g.uniform1f(this.m.a, tapa.a);
        g.blendFunc(g.ZERO, g.ONE_MINUS_SRC_ALPHA); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.useProgram(this.p.pr);
      }
    }
    this.puntos(letras, 0); this.puntos(frente, 1);
    if (estela) {
      g.bindFramebuffer(g.READ_FRAMEBUFFER, estela); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null);
      g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, null);
    }
  }
}
