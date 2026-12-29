// Coreografías escritas golpe a golpe y clavadas al compás real de cada audio (tempo y fase medidos sobre el MP3).
// Las cuatro primeras son los pasos reales de los vídeos de ./raw_videos, segundo a segundo; el resto son propias.
// Se registran como un baile más ({ keys, frames, fps, duration }), así kerno.js no se toca:
// Yotsi y Ella las leen con el mismo reloj de audio.
const { sin, cos, max, min, PI, atan2, hypot, floor } = Math;
const TAU = PI * 2, FPS = 30;
const KEYS = 'x y lean head lu lf ru rf lus lfs rus rfs lx ly rx ry'.split(' ');
const clamp = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u);
export const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
export const v = (a, l = 1) => [sin(a) * l, cos(a) * l]; // ángulo desde "abajo", + = hacia fuera en el brazo derecho

/* ---------- Vocabulario de brazos ---------- */
// [hombro, antebrazo, largo]. Escrito para el brazo derecho de la pantalla; el izquierdo es su espejo.
export const BRAZO = {
  caido: [0.45, 0.28], cadera: [1.05, -0.8], muslo: [0.78, -0.3], bolsillo: [0.62, -0.72], barriga: [0.62, -1.75],
  pecho: [0.9, -2.35], pataAlta: [1, -2.75], pataBaja: [0.8, -1.95], ok: [1.3, 2.95], puno: [1.45, 2.8], marco: [1.55, 3.25],
  nuca: [1.92, 3.46], alto: [2.3, 2.95], cielo: [2.5, 3.0], fuera: [1.4, 1.6], abierto: [0.95, 1.15], senal: [1.2, 2.05], tachan: [1.85, 2.3],
  lado: [1.55, 2.95], ladoB: [1.36, 2.62], cruz: [-0.75, -2.5], cruzB: [-0.6, -2.2], ofrece: [0.8, 1.9], jab: [1.05, 1.35],
  maleta: [1, 0.08], suelta: [0.85, 0.3], dentro: [0.72, 0.42], hurga: [0.86, 0.6], punto: [0.5, 0.42], puntoB: [0.4, 0.3], arriba: [2.2, 2.45],
};
const forma = (n) => (Array.isArray(n) ? n : BRAZO[n]);
const giro = (a, b, u) => a + atan2(sin(b - a), cos(b - a)) * u; // siempre por el camino corto

/**
 * Secuencia de poses clave [tiempo, brazo izq, brazo der, cuerpo]: cada una se alcanza EN su tiempo y se sostiene
 * hasta que toca salir hacia la siguiente (`viaje` = cuánto dura el trayecto).
 */
export const secuencia = (claves, largo, { viaje = 0.62, ciclo = true } = {}) => (b) => {
  const t = ciclo ? ((b % largo) + largo) % largo : min(max(b, 0), largo), n = claves.length;
  let i = n - 1;
  while (i > 0 && claves[i][0] > t) i--;
  const A = claves[i], j = ciclo ? (i + 1) % n : min(n - 1, i + 1), B = claves[j];
  const hasta = j > i ? B[0] : largo, tramo = max(1e-3, hasta - A[0]), dura = min(viaje, tramo * 0.92);
  const u = i === j ? 0 : smooth((t - hasta + dura) / dura), out = {};
  for (const [k, q] of [['l', 1], ['r', 2]]) {
    const a = forma(A[q]), z = forma(B[q]), s = k === 'l' ? -1 : 1;
    // Al cruzar de una pose a otra el brazo se recoge un poco: trayectoria en arco, no de aspa
    const l = 1 - 0.14 * sin(PI * u) * min(1, Math.abs(atan2(sin(z[1] - a[1]), cos(z[1] - a[1]))) / 1.6);
    out[k + 'u'] = v(giro(a[0], z[0], u) * s, l); out[k + 'f'] = v(giro(a[1], z[1], u) * s, l);
  }
  for (const k of ['x', 'y', 'lean', 'head', 'hop']) { const a = A[3]?.[k] || 0, z = B[3]?.[k] || 0; out[k] = a + (z - a) * u; }
  return out;
};

/** El peso cambia de pierna en cada tiempo: cadera, rebote, cabeza que compensa y talón libre que se levanta. */
const paso = (b, { ancho = 0.14, bote = 0.07, doble = 0, abre = 0.07, talon = 0.1, base = 0.09 } = {}) => {
  const w = cos(PI * b), k = 0.5 + 0.5 * cos(TAU * b);
  return {
    x: ancho * w, y: base + bote * k + doble * (0.5 + 0.5 * cos(2 * TAU * b)), lean: -0.55 * ancho * w, head: 0.5 * ancho * cos(PI * b - 0.45),
    lx: -abre, rx: abre, ly: -talon * max(0, w) ** 1.6, ry: -talon * max(0, -w) ** 1.6,
  };
};
const suma = (p, q) => { const o = { ...p }; for (const k in q) o[k] = Array.isArray(q[k]) ? q[k] : (o[k] || 0) + q[k]; return o; };

/** De pose a fotograma: deshace las amplificaciones que aplica Kerno al leer un baile. `fase` = segundo del primer golpe. */
const grabar = (fn, bpm, duration, fase = 0) => {
  const n = Math.round(duration * FPS), frames = [], beat = (t) => ((t - fase) * bpm) / 60;
  for (let i = 0; i < n; i++) {
    const p = fn(beat((i / n) * duration)), len = (q) => min(1.17, hypot(...q) / 1.15), ang = (q) => atan2(q[0], q[1]);
    frames.push([p.x / 1.45, (p.y - 0.06) / 1.35, p.lean / 1.6, p.head / 1.5, ang(p.lu), ang(p.lf), ang(p.ru), ang(p.rf),
      len(p.lu), len(p.lf), len(p.ru), len(p.rf), (p.lx || 0) / 1.4, (p.ly || 0) / 1.4, (p.rx || 0) / 1.4, (p.ry || 0) / 1.4]);
  }
  return { keys: KEYS, fps: n / duration, duration, frames };
};
const compases = (beats, bpm) => (beats * 60) / bpm;

/* ---------- Los cuatro bailes de los vídeos ---------- */
// Transcritos fotograma a fotograma: cada pose lleva el SEGUNDO en el que llega en el vídeo (que es el mismo de su MP3).
// Aquí el brazo no va por ángulos sino por [codo x, codo y, mano x, mano y], en píxeles de Yotsi desde el cuello:
// +x hacia fuera de su propio lado (negativo = cruza al otro) y +y hacia arriba. Referencias: ojos 64, boca 5, cadera -72.
const POSE = {
  cae: [40, -54, 44, -96], caeFuera: [52, -48, 66, -92], bolsillo: [54, -46, 38, -84], centro: [42, -52, 10, -88],
  // manos en la cara y la cabeza
  ok: [66, 0, 66, 57], nuca: [76, 10, 58, 62], coronilla: [72, 14, 48, 62], punoAlto: [58, 26, 48, 76], punoHombro: [60, -34, 56, 16],
  menton: [64, -30, 26, 0], marco: [72, -8, 48, 42], empuja: [66, -28, 44, 24], aspa: [18, -20, -30, 12], cara: [58, 0, 62, 54], mejilla: [6, -18, -46, 6],
  // manos delante del pecho
  pata: [70, -26, 40, -12], pataFuera: [74, -20, 68, -46], bajoMenton: [70, -10, 16, -6], vuelca: [64, -14, 16, -42], cruza: [34, -36, -20, -8], reposa: [68, -28, 36, -12],
  plano: [64, -20, 8, -14], sube: [50, -48, 20, -20], palma: [54, -48, 14, -34], bandeja: [56, -46, 74, -34], ofrece: [58, -30, 88, 6], alza: [66, -18, 54, 32],
  opuesto: [12, -26, -38, 0], tripa: [46, -44, -4, -56], barre: [44, -48, -4, -72], rueda: [66, -26, 12, -16], ruedaB: [58, -38, 12, -46], jarra: [56, -46, 50, -80],
  // brazos largos
  fuera: [58, -42, 90, -64], arriba: [62, 24, 66, 74], puno: [64, 8, 62, 58], ingle: [38, -50, 8, -76], esquina: [-2, -14, -56, 14], estira: [52, -44, 84, -74],
};
const HOMBRO = [24, -14], LARGO = 43;
const vector = (n) => { const [ex, ey, hx, hy] = POSE[n]; return [(ex - HOMBRO[0]) / LARGO, (HOMBRO[1] - ey) / LARGO, (hx - ex) / LARGO, (ey - hy) / LARGO]; };

/** [segundo, brazo izq, brazo der, viaje]: como `secuencia`, pero la mano va en línea recta por delante del cuerpo, como en los vídeos. */
const SUAVE = 1.4; // los trayectos duran algo más que en el vídeo: el gesto se marca igual y el brazo no da latigazos
const guion = (lista, viaje = 0.2) => {
  const claves = lista.map(([t, l, r, d]) => [t, vector(l), vector(r), (d || viaje) * SUAVE]);
  return (t) => {
    let i = claves.length - 1; while (i > 0 && claves[i][0] > t) i--;
    const A = claves[i], B = claves[i + 1] || A, d = min(B[3], max(0.01, B[0] - A[0])), u = A === B ? 0 : smooth((t - B[0] + d) / d);
    const brazo = (q, s) => { const z = A[q].map((a, k) => a + (B[q][k] - a) * u); return [[z[0] * s, z[1]], [z[2] * s, z[3]]]; };
    const [lu, lf] = brazo(1, -1), [ru, rf] = brazo(2, 1);
    return { lu, lf, ru, rf };
  };
};
/** Curva por puntos [segundo, a, b, c…]: enlaza unos con otros sin esquinas. */
const curva = (pts) => (t) => {
  let i = pts.length - 1; while (i > 0 && pts[i][0] > t) i--;
  const a = pts[i], z = pts[i + 1] || a, u = a === z ? 0 : smooth((t - a[0]) / (z[0] - a[0]));
  return a.slice(1).map((n, k) => n + (z[k + 1] - n) * u);
};
/** Vaivén de amplitud `a` y periodo `T` que llega a su tope en el segundo `t0`. */
const vaiven = (t, a, T, t0) => a * cos((TAU * (t - t0)) / T);
/** El punto medio: el paso se reconoce por los brazos; cadera, inclinación y cabeza acompañan sin pasarse. */
const medir = ([x, lean, head]) => [x * 0.75, lean * 0.75, head * 0.7];
/** El talón libre se despega al cargar el peso en la otra pierna. */
const talones = (x, k) => ({ ly: -k * smooth(x / 0.16), ry: -k * smooth(-x / 0.16) });

/* 1 · «Choui»: «ok» al ojo, el otro da la vuelta entera, patitas al pecho y barrido cruzado a cada lado. Se repite cada 4,5 s */
const conexion = (() => {
  const brazos = guion([
    [0, 'cae', 'cae'], [0.82, 'cae', 'fuera', 0.3], [1.08, 'cae', 'ok', 0.24], [1.4, 'fuera', 'ok', 0.3], [1.68, 'ok', 'ok', 0.26],
    [2.05, 'alza', 'ofrece'], [2.22, 'alza', 'alza', 0.15], [2.45, 'bandeja', 'pata'], [2.72, 'ok', 'pata'], [2.92, 'pata', 'pata', 0.16],
    [3.14, 'plano', 'sube', 0.18], [3.44, 'pata', 'palma'], [3.68, 'bandeja', 'plano'], [3.94, 'palma', 'pataFuera', 0.22], [4.2, 'barre', 'jarra', 0.24],
    [4.5, 'cae', 'opuesto', 0.28], [4.92, 'barre', 'barre', 0.24], [5.1, 'opuesto', 'caeFuera', 0.17], [5.45, 'cae', 'ofrece', 0.26],
    [5.68, 'cae', 'ok'], [5.93, 'fuera', 'ok', 0.24], [6.22, 'ok', 'ok', 0.26], [6.5, 'alza', 'ofrece'], [6.7, 'alza', 'alza', 0.16], [6.92, 'bandeja', 'pata'], [7.18, 'ok', 'pata', 0.22], [7.4, 'pata', 'pata', 0.17],
    [7.6, 'plano', 'sube', 0.18], [7.86, 'pata', 'palma'], [8.05, 'bandeja', 'plano', 0.18], [8.3, 'palma', 'pataFuera', 0.22], [8.58, 'barre', 'jarra', 0.24],
    [8.92, 'cae', 'opuesto', 0.28], [9.36, 'barre', 'barre', 0.24], [9.56, 'opuesto', 'caeFuera', 0.18], [9.92, 'cae', 'ofrece', 0.26],
    [10.12, 'cae', 'ok', 0.18], [10.36, 'fuera', 'ok', 0.22], [10.66, 'ok', 'ok', 0.26],
  ]);
  // Cadera, inclinación y cabeza medidas en el vídeo cada cuarto de segundo (la cadera, algo exagerada)
  const cuerpo = curva([
    [0, 0.06, -0.06, 0], [0.4, -0.06, 0.03, -0.05], [0.8, 0.08, -0.08, -0.12], [1.35, -0.24, -0.02, 0.06], [1.8, -0.08, 0, 0.04], [2.1, 0.07, -0.05, -0.05], [2.55, -0.08, 0, 0.03], [3.25, -0.18, 0.03, -0.05],
    [3.8, 0.1, -0.06, -0.1], [4.2, -0.06, -0.02, 0.02], [4.6, 0.1, 0.05, 0.14], [5.1, 0.09, -0.1, -0.06], [5.5, -0.06, -0.02, -0.02], [5.95, 0.14, 0.05, -0.14], [6.5, -0.09, 0, -0.08], [7.02, 0.09, -0.08, 0.12],
    [7.6, -0.18, 0.04, 0.05], [8.25, 0.13, -0.08, -0.1], [8.65, -0.07, -0.02, 0.04], [9.15, 0.17, 0.05, -0.04], [9.55, 0.08, -0.1, 0.14], [9.98, -0.06, 0, -0.1], [10.55, 0.14, -0.08, 0.05], [11.067, 0.06, -0.06, 0],
  ]);
  return (t) => { const [x, lean, head] = medir(cuerpo(t)); return { ...brazos(t), x, lean, head, y: 0.1 + vaiven(t, 0.025, 0.375, 0.2), lx: -0.06, rx: 0.06, ...talones(x, 0.09) }; };
})();

/* 2 · «Tuki»: manos quietas abajo, mentón y nuca, puños-marco-empuja, rodillo y los dos brazos disparados a una esquina */
const tuki = (() => {
  const brazos = guion([
    [0, 'cae', 'menton'], [0.38, 'caeFuera', 'caeFuera', 0.3], [0.95, 'centro', 'centro', 0.4], [1.42, 'centro', 'centro'],
    [1.64, 'bajoMenton', 'centro'], [1.94, 'vuelca', 'centro', 0.18], [2.14, 'centro', 'pata', 0.18], [2.42, 'centro', 'bajoMenton'], [2.78, 'centro', 'mejilla'],
    [3.04, 'cae', 'cara', 0.22], [3.24, 'cae', 'nuca', 0.18], [3.48, 'tripa', 'nuca', 0.18], [3.62, 'aspa', 'nuca', 0.14], [3.84, 'nuca', 'nuca'], [4.14, 'nuca', 'nuca'], [4.32, 'arriba', 'arriba', 0.17], [4.6, 'centro', 'centro', 0.26],
    [4.98, 'fuera', 'pata', 0.3], [5.32, 'tripa', 'tripa', 0.24], [5.52, 'ruedaB', 'rueda', 0.18], [5.78, 'punoAlto', 'punoAlto', 0.24], [6.04, 'punoHombro', 'punoHombro'], [6.26, 'menton', 'menton', 0.16], [6.46, 'marco', 'marco', 0.18], [6.68, 'empuja', 'empuja', 0.16],
    [7.02, 'cae', 'esquina', 0.26], [7.26, 'cae', 'mejilla', 0.16], [7.46, 'cae', 'pata', 0.18], [7.74, 'cae', 'arriba', 0.24], [8.02, 'cae', 'caeFuera', 0.24], [8.2, 'cae', 'centro', 0.16],
    [8.5, 'punoAlto', 'punoAlto', 0.28], [8.84, 'punoHombro', 'punoHombro', 0.22], [9.02, 'menton', 'menton', 0.16], [9.22, 'marco', 'marco', 0.18], [9.46, 'empuja', 'empuja', 0.18], [9.74, 'aspa', 'aspa'], [9.94, 'aspa', 'aspa'], [10.24, 'caeFuera', 'caeFuera', 0.28],
    [10.5, 'rueda', 'ruedaB', 0.22], [10.64, 'ruedaB', 'rueda', 0.14], [10.78, 'rueda', 'ruedaB', 0.14], [11, 'opuesto', 'centro', 0.2], [11.3, 'caeFuera', 'arriba', 0.26], [11.52, 'caeFuera', 'arriba'], [11.78, 'estira', 'menton', 0.24],
    // Los dos brazos a la esquina: izquierda, derecha; mentón, mentón; y otra vez
    [12.16, 'estira', 'esquina', 0.26], [12.48, 'estira', 'esquina'], [12.72, 'tripa', 'tripa', 0.2], [12.9, 'esquina', 'cae', 0.17], [13.2, 'esquina', 'cae'], [13.4, 'rueda', 'tripa', 0.18], [13.56, 'caeFuera', 'menton', 0.15], [13.7, 'tripa', 'rueda', 0.13], [13.88, 'menton', 'caeFuera', 0.16],
    [14.06, 'rueda', 'tripa', 0.15], [14.24, 'estira', 'esquina', 0.17], [14.62, 'estira', 'esquina'], [14.78, 'tripa', 'tripa', 0.15], [14.96, 'esquina', 'cae', 0.17], [15.3, 'esquina', 'cae'], [15.5, 'tripa', 'tripa', 0.18], [15.68, 'estira', 'esquina', 0.17], [16, 'estira', 'esquina'], [16.18, 'tripa', 'tripa', 0.17], [16.36, 'esquina', 'cae', 0.17],
  ]);
  const cuerpo = curva([
    [0, 0.03, 0, 0.06], [0.4, 0, 0, 0], [0.75, -0.05, 0.03, 0.05], [1.1, 0.05, -0.03, -0.05], [1.4, -0.04, 0.02, 0], [1.75, 0.07, -0.05, -0.06], [2.1, -0.02, 0, 0], [2.55, -0.08, 0.06, 0.08], [2.85, -0.05, 0.05, -0.08],
    [3.25, 0.1, -0.12, 0.06], [3.62, 0.03, 0.05, -0.1], [3.9, 0, 0, 0.05], [4.15, 0, 0, -0.05], [4.6, 0, 0, 0], [5, 0.1, -0.12, -0.05], [5.35, -0.05, 0.05, 0.04], [5.8, 0, 0, 0], [6.7, 0, 0, 0], [7.05, 0.08, -0.07, -0.1], [7.45, -0.02, 0, 0],
    [7.75, 0.08, -0.13, -0.05], [8.15, 0, 0, 0.03], [8.55, 0, 0, 0], [9.5, 0, 0, 0], [9.8, 0, 0, 0.03], [10.25, 0, 0, 0], [10.9, 0.03, 0, 0], [11.05, -0.04, 0.05, 0.06], [11.35, 0.12, -0.17, -0.05], [11.8, 0.02, -0.03, 0.08],
    [12.2, 0.13, -0.1, 0.1], [12.5, 0.13, -0.1, 0.06], [12.95, -0.12, 0.09, -0.08], [13.2, -0.12, 0.09, -0.05], [13.56, 0.07, -0.05, 0.08], [13.88, -0.07, 0.05, -0.08], [14.28, 0.13, -0.1, 0.1], [14.62, 0.13, -0.1, 0.06], [15, -0.12, 0.09, -0.08], [15.32, -0.12, 0.09, -0.05], [15.72, 0.13, -0.1, 0.1], [16, 0.13, -0.1, 0.06], [16.4, -0.08, 0.06, 0],
  ]);
  return (t) => { const [x, lean, head] = medir(cuerpo(t)); return { ...brazos(t), x, lean, head, y: 0.1 + vaiven(t, 0.034, 0.7059, 0.15) + vaiven(t, 0.012, 0.3529, 0.15), lx: -0.1, rx: 0.1, ...talones(x, 0.08) }; };
})();

/* 3 · «Uba uba»: manos en los bolsillos y, en cuanto entra el ritmo, coronilla · hombros · aspa · hombros · cuatro puños al cielo */
const uba = (() => {
  const G = 0.3621, claves = [[0, 'bolsillo', 'bolsillo'], [3.1, 'bolsillo', 'bolsillo']]; // un gesto cada medio tiempo
  const ocho = [['coronilla', 'coronilla'], ['reposa', 'reposa'], ['cruza', 'cruza'], ['reposa', 'reposa'], ['ingle', 'puno'], ['puno', 'ingle'], ['ingle', 'puno'], ['puno', 'ingle']];
  for (let i = 0; 3.37 + i * G < 13.85; i++) claves.push([3.37 + i * G, ...ocho[i % 8], 0.18]);
  const brazos = guion(claves);
  const intro = curva([[0, 0.02, -0.17, -0.12], [0.7, 0.1, -0.08, 0.02], [1.5, -0.1, -0.2, -0.03], [1.95, -0.14, -0.14, 0.16], [2.35, 0.03, -0.02, -0.04], [2.7, 0.11, 0.02, 0.02], [3.2, 0.02, 0, 0]]);
  return (t) => {
    const w = smooth((t - 2.9) / 0.45), [a, b, c] = intro(t), i = floor((t - 3.37) / G + 0.5), pecho = w && i >= 0 && (i % 8) % 2 === 1 && i % 8 < 4 ? 1 : 0;
    const x = a * (1 - w) + vaiven(t, 0.09, G * 2, 0.226) * w, u = (t - 3.37) / G - i;
    return {
      ...brazos(t), x, lean: b * (1 - w) - vaiven(t, 0.065, G * 2, 0.226) * w, head: c * (1 - w) + vaiven(t, 0.035, G * 2, 0.28) * w,
      y: 0.08 + 0.015 * sin(t * 2.6) * (1 - w) + (0.02 + vaiven(t, 0.05, G, 0.212)) * w + 0.02 * pecho * cos(PI * u), lx: -0.06, rx: 0.12, ...talones(x * w, 0.07),
    };
  };
})();

/* 4 · El pasito do Jamal: puños juntos tapándose un lado de la cara, cabeza quieta, rodillas dobladas y toda la gracia en la cadera */
const jamal = (t) => {
  const T = 0.7, x = 0.03 + vaiven(t, 0.18, T, 0.659), lean = -0.07 - vaiven(t, 0.155, T, 0.655); // los hombros compensan: arriba casi no se mueve nada
  const y = 0.16 + vaiven(t, 0.04, T, 0.425) + vaiven(t, 0.012, T / 2, 0.348), a = vaiven(t, 4.5, T, 0.525), b = vaiven(t, 3.5, T, 0.518);
  const brazo = (s, ex, ey, hx, hy) => [[((ex - HOMBRO[0]) / LARGO) * s, (HOMBRO[1] - ey) / LARGO], [((hx - ex) / LARGO) * s, (ey - hy) / LARGO]];
  const [lu, lf] = brazo(-1, 62, -10 - a * 0.5, 64, 47 - a), [ru, rf] = brazo(1, -18, -4 - b * 0.5, -34, 50 - b);
  return { lu, lf, ru, rf, x, y, lean, head: -0.1 - lean * 0.5 + vaiven(t, 0.03, T, 0.1), lx: -0.2, rx: 0.2, ly: -0.05 * max(0, cos((TAU * (t - 0.659)) / T)), ry: -0.05 * max(0, -cos((TAU * (t - 0.659)) / T)) };
};

/* ---------- Perreíto (Dellafuente, «Sanuk Sabai Saduak») ---------- */
// La cadera no va a tiempo recto: sigue el dembow (0 · ¾ · 1½ de cada dos tiempos), que es lo que le da la gracia.
const DEMBOW = [[0, 1], [0.75, -1], [1.5, 1], [2, -1], [2.75, 1], [3.5, -1]];
const cadera = (b) => {
  const t = ((b % 4) + 4) % 4; let i = DEMBOW.length - 1;
  while (i > 0 && DEMBOW[i][0] > t) i--;
  const a = DEMBOW[i], z = DEMBOW[(i + 1) % 6], fin = i === 5 ? 4 : z[0], d = min(0.42, (fin - a[0]) * 0.95);
  return a[1] + (z[1] - a[1]) * smooth((t - fin + d) / d);
};
const perreo = (() => {
  // Seis frases de ocho: presume · baja · saluda · hasta abajo · «dame» · hasta abajo
  const s = secuencia([
    [0, 'muslo', 'muslo', { head: 0.08 }], [2, 'muslo', 'muslo', { head: -0.08 }], [4, 'nuca', 'cadera', { head: 0.12 }], [6, 'cadera', 'nuca', { head: -0.12 }],
    [8, 'muslo', 'muslo', { y: 0.04 }], [10, 'muslo', 'muslo', { y: 0.12 }], [12, 'muslo', 'muslo', { y: 0.2 }], [14, 'muslo', 'muslo', { y: 0.06 }], [15, 'cadera', 'cadera'],
    [16, 'cadera', 'arriba', { head: 0.14 }], [17, 'cadera', 'alto', { head: 0.08 }], [18, 'cadera', 'arriba', { head: 0.14 }], [19, 'cadera', 'alto', { head: 0.08 }],
    [20, 'arriba', 'cadera', { head: -0.14 }], [21, 'alto', 'cadera', { head: -0.08 }], [22, 'arriba', 'cadera', { head: -0.14 }], [23, 'alto', 'cadera', { head: -0.08 }],
    [24, 'nuca', 'nuca', { y: 0.03 }], [26, 'nuca', 'nuca', { y: 0.12 }], [28, 'muslo', 'muslo', { y: 0.21 }], [30, 'muslo', 'muslo', { y: 0.21 }], [31, 'cadera', 'cadera', { y: 0.06 }],
    [32, 'jab', 'pecho', { head: -0.08 }], [33, 'pecho', 'jab', { head: 0.08 }], [34, 'jab', 'pecho', { head: -0.08 }], [35, 'pecho', 'jab', { head: 0.08 }],
    [36, 'jab', 'pecho', { head: -0.08 }], [37, 'pecho', 'jab', { head: 0.08 }], [38, 'puno', 'puno'], [39, 'fuera', 'fuera'],
    [40, 'cadera', 'nuca', { head: -0.1 }], [42, 'nuca', 'cadera', { head: 0.1, y: 0.08 }], [44, 'muslo', 'muslo', { y: 0.2 }], [46, 'muslo', 'muslo', { y: 0.14 }], [47, 'cadera', 'cadera', { y: 0.02 }],
  ], 48, { viaje: 0.6 });
  return (b) => {
    const h = cadera(b), p = s(b), hondo = clamp(p.y / 0.2), h2 = cadera(b - 0.12);
    return suma(p, {
      x: (0.32 - 0.08 * hondo) * h, y: 0.12 + 0.045 * (0.5 + 0.5 * cos(TAU * b)), lean: -0.2 * h, head: 0.1 * h2,
      lx: -0.13 - 0.07 * hondo, rx: 0.13 + 0.07 * hondo, ly: -0.05 * max(0, h) * (1 - hondo), ry: -0.05 * max(0, -h) * (1 - hondo),
    });
  };
})();

/* ---------- Bachatita lenta (Bad Bunny, «Baile Inolvidable») ---------- */
const PASO = 0.2; // largo de cada paso lateral
// Ocho tiempos: derecha-junta-derecha-toque · izquierda-junta-izquierda-toque. [tiempo, pie, posición, solo toca]
const PASOS = [[0, 'r', 0], [1, 'l', 0], [2, 'r', PASO], [3, 'l', PASO, true], [4, 'l', 0], [5, 'r', 0], [6, 'l', -PASO], [7, 'r', -PASO, true]];
const PESO = [1, -1, 1, 1, -1, 1, -1, -1]; // qué pierna lleva el peso en cada tiempo (en el toque no cambia)

/** Curva periódica que descansa en cada tiempo y viaja con suavidad entre uno y otro. */
const entre = (tabla, b, viaje = 0.8) => {
  const n = tabla.length, i = floor(b), u = smooth((b - i - (1 - viaje)) / viaje), at = (k) => tabla[((k % n) + n) % n];
  return at(i) + (at(i + 1) - at(i)) * u;
};
/** Posición de un pie: quieto entre pasos, con un arco pequeño al moverse. */
const pie = (lado, b) => {
  const mios = PASOS.filter((p) => p[1] === lado), i = mios.reduce((k, p, j) => (p[0] <= b ? j : k), -1);
  const [t0, , x, toca] = mios.at(i), [t1, , x1] = mios[(i + 1) % mios.length];
  const falta = (t1 - b + 8) % 8, u = falta > 0 && falta < 0.6 ? 1 - falta / 0.6 : 0, hace = (b - t0 + 8) % 8;
  return { x: x + (x1 - x) * smooth(u), y: u ? -0.075 * sin(PI * u) : toca && hace < 0.45 ? -0.03 * (1 - hace / 0.45) : 0 }; // en el toque la punta roza el suelo
};
// Dos ochos de brazos: primero abraza a la pareja, luego le ofrece la mano y se lleva la otra al pecho
const abrazo = secuencia([
  [0, 'barriga', 'ofrece'], [3, 'barriga', 'senal'], [4, 'barriga', 'ofrece'], [7, 'pecho', 'abierto'],
  [8, 'abierto', 'pecho'], [11, 'nuca', 'barriga'], [12, 'ofrece', 'barriga'], [15, 'cadera', 'ofrece'],
], 16, { viaje: 1.5 });

const bachata = (beat) => {
  const b = ((beat % 8) + 8) % 8, l = pie('l', b), r = pie('r', b);
  const peso = entre(PESO, b, 0.8);                        // -1 izquierda · 1 derecha
  const golpe = max(0, cos((b % 4 - 3) * PI)) * (b % 4 > 2.5 && b % 4 < 3.5 ? 1 : 0); // cadera del toque
  const lado = b < 4 ? 1 : -1, onda = sin((b / 4) * PI);
  return {
    ...abrazo(beat),
    x: (l.x + r.x) / 2 + 0.1 * peso + 0.07 * golpe * lado,
    y: 0.095 + 0.03 * (0.5 - 0.5 * cos(b * TAU)) + 0.03 * golpe,
    lean: -0.085 * peso - 0.1 * golpe * lado + 0.03 * onda,
    head: 0.07 * peso + 0.09 * sin((b / 4) * PI - 0.5),
    lx: l.x - 0.03, ly: l.y, rx: r.x + 0.03, ry: r.y,
  };
};

/* ---------- Nocturno (The Weeknd): paso largo a cada lado y brazos que barren despacio ---------- */
const nocturno = (() => {
  const s = secuencia([
    [0, 'pecho', 'fuera', { lean: 0.07, head: 0.1 }], [4, 'fuera', 'pecho', { lean: -0.07, head: -0.1 }], [8, 'cadera', 'arriba', { head: 0.12 }], [12, 'arriba', 'cadera', { head: -0.12 }],
    [16, 'pecho', 'pecho', { y: 0.05 }], [18, 'fuera', 'fuera', { y: -0.02 }], [20, 'pecho', 'pecho', { y: 0.05 }], [22, 'tachan', 'tachan', { y: -0.02 }],
    [24, 'cadera', 'cielo', { lean: -0.08, head: 0.14 }], [28, 'cielo', 'cadera', { lean: 0.08, head: -0.14 }], [32, 'nuca', 'cadera', { head: 0.1 }], [34, 'cadera', 'nuca', { head: -0.1 }],
  ], 36, { viaje: 1.7 });
  // Cuatro tiempos hacia cada lado: abre un pie, llega el peso, junta el otro
  const pieA = (b, antes) => { const t = (((b + antes) % 8) + 8) % 8, u = t < 4 ? smooth((t - 0.2) / 1.5) : 1 - smooth((t - 4.2) / 1.5), sube = t % 4; return { x: -0.24 + 0.48 * u, y: sube > 0.2 && sube < 1.7 ? -0.08 * sin(((sube - 0.2) / 1.5) * PI) : 0 }; };
  return (b) => {
    const izq = ((((b % 8) + 8) % 8) < 4), r = pieA(b, izq ? 0 : -1.6), l = pieA(b, izq ? -1.6 : 0);
    return suma(s(b), { x: (l.x + r.x) / 2 + 0.05 * cos(PI * b / 2), y: 0.08 + 0.035 * (0.5 + 0.5 * cos(PI * b)), lean: -0.04 * cos((PI * b) / 4), head: 0, lx: l.x - 0.03, ly: l.y, rx: r.x + 0.03, ry: r.y });
  };
})();

/* ---------- Paseo por París: elegante y a medio tiempo, sin prisa ---------- */
const paris = (() => {
  const s = secuencia([
    [0, 'cadera', 'abierto', { head: 0.08 }], [4, 'cadera', 'arriba', { head: 0.12 }], [8, 'abierto', 'cadera', { head: -0.08 }], [12, 'arriba', 'cadera', { head: -0.12 }],
  ], 16, { viaje: 2.6 });
  return (b) => { const p = paso(b / 2, { ancho: 0.13, bote: 0.045, base: 0.08, talon: 0.08 }); return suma(s(b), p); };
})();

/* ---------- Pasarela (capítulo 5): pose, golpe de cadera, pose ---------- */
const pasarela = (() => {
  const s = secuencia([
    [0, 'cadera', 'cadera', { head: 0.14 }], [2, 'cadera', 'nuca', { head: -0.14 }], [4, 'nuca', 'nuca', { head: 0.1 }], [6, 'cadera', 'fuera', { head: 0.14 }],
    [8, 'cadera', 'cadera', { head: -0.14 }], [10, 'nuca', 'cadera', { head: 0.14 }], [12, 'cielo', 'cielo'], [14, 'fuera', 'cadera', { head: -0.14 }],
  ], 16, { viaje: 0.9 });
  return (b) => suma(s(b), paso(b / 2, { ancho: 0.2, bote: 0.05, doble: 0.035, talon: 0.14, base: 0.07 }));
})();

/** Todos los bailes. Duraciones = las de sus MP3 (o compases enteros de scripts/prepare_audio.py). */
export const propios = () => [
  // A 60 pulsaciones un «tiempo» es un segundo: estas cuatro van escritas con el reloj del vídeo
  [1, grabar(conexion, 60, 11.067)],                       // El clásico
  [2, grabar(tuki, 60, 16.4)],                             // El de París
  [3, grabar(uba, 60, 13.9)],                              // El del ramo
  [4, grabar(jamal, 60, 11.267)],                          // El del paquete
  ['perreo', grabar(perreo, 85, compases(48, 85))],        // Dellafuente
  ['bachata', grabar(bachata, 90, compases(56, 90))],      // Bad Bunny
  ['nocturno', grabar(nocturno, 117, compases(72, 117))],  // The Weeknd
  ['paris', grabar(paris, 119, compases(16, 119), -0.067)],
  ['pasarela', grabar(pasarela, 115, 28, -0.02)],
].map(([id, d]) => [id, coser(d)]);

/** Une el final con el principio: los últimos fotogramas viajan hacia el primero en vez de saltar. */
function coser(d, n = 9) {
  const F = d.frames, N = F.length;
  for (let i = 1; i <= n; i++) {
    const u = smooth(i / (n + 1)), f = F[N - 1 - n + i];
    for (let k = 0; k < f.length; k++) f[k] = k > 3 && k < 8 ? giro(f[k], F[0][k], u) : f[k] + (F[0][k] - f[k]) * u;
  }
  return d;
}
