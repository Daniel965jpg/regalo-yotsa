import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/space-mono/latin-400.css';
import '@fontsource/space-mono/latin-700.css';
import './style.css';
import { INTRO, SECRETO, LEVELS, FOTOS, CARTA, BAILES, CIERRE, ELLA } from './config.js';
import { Particles, sample, hex } from './particles.js';
import * as shapes from './shapes.js';
import { Kerno } from './kerno.js';
import { Yotsi } from './yotsi.js';
import { Ella } from './ella.js';
import { Ramo, COLORES } from './ramo.js';
import { propios } from './bailes.js';
import { sobreHTML, montarSobre } from './sobre.js';
import { firmar, FIRMA } from './firma.js';
import * as audio from './audio.js';
import { image, photo, sound, bucle, allImages, allSounds, malla, loadImage } from './assets.js';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), nav = $('#nav'), cap = $('#cap');
const INK = [244, 244, 240];

/* ---------- Progreso ---------- */
const KEY = 'cumple:v1';
const recuerdo = new URLSearchParams(location.search).get('recuerdo') === 'completo';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const state = { done: saved.done || [], started: !!saved.started, muted: !!saved.muted, cierre: saved.cierre || 0 };
if (recuerdo) { state.done = LEVELS.map((l) => l.id); state.started = true; state.cierre = 3; }
// Lo que aún no ha llegado no puede estar hecho, diga lo que diga el progreso guardado
state.done = state.done.filter((id) => LEVELS.some((l) => l.id === id && !l.lockedByDefault));
const save = () => { if (!recuerdo) try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* modo privado */ } };
const isDone = (id) => state.done.includes(id);
const main = LEVELS.filter((l) => !l.lockedByDefault);
/** Los regalos del día ya están abiertos (ni los extra ni los que siguen en camino cuentan). */
const coreDone = () => LEVELS.every((l) => l.extra || l.lockedByDefault || isDone(l.id));
/** Cierre por pasos: 0 = aún no ha pulsado el gancho · 1 Fotos · 2 + Carta · 3 + Bailes */
const TABS = [['fotos', 'Fotos'], ['carta', 'Carta'], ['bailes', 'Bailes']];
const discover = (n) => { if (state.cierre < n) { state.cierre = n; save(); fresh = TABS[n - 1][0]; } };
let fresh = null; // pestaña recién descubierta: se ilumina en la barra
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
audio.setMuted(state.muted);

/* ---------- Escena ---------- */
const P = new Particles($('#stage'));
const K = new Yotsi($('#kerno'));
const E = new Ella($('#ella'), ELLA);
const R = new Ramo();
/** Los dos a la vez: ella solo se dibuja donde tiene sitio (.eslot). */
const duo = (...a) => { K.play(...a); E.play(...a); };

let screen = { id: null }, gen = 0;
const timers = new Set();
/** Temporizador ligado a la pantalla: al cambiar de capítulo se cancelan todos. */
const later = (ms, fn) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
const box = (sel = '.art') => { const r = $(sel, screen.el)?.getBoundingClientRect(); return r ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: 20, y: 90, w: innerWidth - 40, h: innerHeight * 0.45 }; };
const accent = (h) => document.documentElement.style.setProperty('--accent', h);
const mix = (h) => { const c = hex(h); return [c, c.map((v) => v * 0.55), INK]; };
const HEART = '<svg class="heart" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21C5 15.400 1 11.500 1 7a5.800 5.800 0 0 1 11-2.600A5.800 5.800 0 0 1 23 7c0 4.500-4 8.400-11 14z"/></svg>';
const cache = {};
const art = async (name) => (cache[name] ??= name === 'silueta' ? shapes.silueta(await loadImage(image('yoshi-case')), LEVELS[0].acento) : (await loadImage(image(name))) || { ramo: shapes.bouquet, ferro: shapes.train }[name]?.() || null);

/** Rótulo fijo de arriba: vive fuera de las pantallas, así que ni se desplaza ni se corta. */
const rotulo = (t) => { if (cap.textContent !== t) cap.textContent = t; };

function say(text) {
  const el = $('.say p', screen.el);
  if (!el) return;
  el.setAttribute('aria-label', text.replace('<3', '♥'));
  el.innerHTML = text.split(' ').map((w, i) => `<span aria-hidden="true" style="--i:${i}">${w === '<3' ? HEART : w}</span>`).join(' ');
}
/** Canción de cada baile: la del vídeo o, en las coreografías propias, la que marca su compás. */
const pistas = Object.fromEntries(BAILES.map((b) => [b.id, sound(`dance-${b.id}`) || sound(`musica-${b.musica}`)]));
Object.assign(pistas, { paris: sound('musica-paris'), pasarela: sound('8belial-ysl') });
/** Dentro de una misma pantalla la canción se retoma por donde iba; las que tienen bucle propio enlazan sin costura. */
const suena = (url, o) => audio.play(url, { bucle: bucle(url), sigue: true, ...o });
const baile = (id) => { duo(id); if (pistas[id]) suena(pistas[id]); };

/** Música propia de la escena si el archivo existe; si no, la del baile indicado. */
const musica = (nombre, id) => { const u = sound(`musica-${nombre}`) || (id && sound(`dance-${id}`)); if (u && audio.playing() !== u) suena(u); };

const hero = (label, title) => { rotulo(label); return `<header class="top"><h1>${title.replace(/\n/g, ' <br>')}</h1></header>`; };
/** Cambia el título de la pantalla en marcha, con una entrada suave. */
const titular = (t) => { const top = $('.top', screen.el); top.innerHTML = `<h1 class="small brota">${t.replace('\n', '<br>')}</h1>`; top.classList.remove('hide'); };
const guide = (extra = '') => `<div class="guide"><button class="kslot" aria-label="Hazme bailar"></button><div class="say"><p></p></div></div>${extra}`;

function go(id, opts = {}) {
  gen++;
  timers.forEach(clearTimeout); timers.clear();
  audio.stop(); audio.olvida();
  P.fireworks.clear(); P.perfumes.hide(); P.bolsos.hide(); R.ocultar();
  K.seguir(null); K.vestir();
  document.body.dataset.pantalla = id;
  scrollTo(0, 0); // iOS deja la página desplazada al cerrarse el teclado y cortaba los títulos
  const old = screen.el;
  if (old) { old.classList.add('out'); old.inert = true; setTimeout(() => old.remove(), 450); }
  const el = document.createElement('section');
  screen = { id, el };
  const lvl = LEVELS.find((l) => l.id === id);
  const view = lvl ? (lvl.lockedByDefault ? enCamino : isDone(id) || opts.solved ? reveal : gate) : VIEWS[id];
  el.className = 'screen';
  app.append(el);
  drawNav(); // la barra resta alto: tiene que estar antes de medir los huecos
  view(el, lvl, opts);
  el.classList.add('in');
  el.querySelectorAll('button.kslot').forEach((k) => k.addEventListener('click', () => {
    audio.unlock();
    if (screen.tap) { screen.tap(); return; }
    if (audio.playing()) { audio.stop(); duo('idle'); return; }
    baile(el.dataset.baile ? (+el.dataset.baile || el.dataset.baile) : 1);
  }));
  drawNav();
}

/* ---------- Pantallas ---------- */
/** Capítulo cerrado: solo un aviso. No hay caja de clave ni ninguna otra forma de entrar. */
function enCamino(el) {
  accent('#F4F4F0');
  el.classList.add('camino');
  el.innerHTML = `${hero(SECRETO.rotulo, SECRETO.titulo)}<div class="art"></div>${guide()}`;
  say(SECRETO.pista);
  P.shape(sample(shapes.text('?', { color: '#F4F4F0', aire: 0.24 }), box(), { max: 2600 }), { dust: mix('#F4F4F0'), dustAlpha: 0.55 });
  K.play('hola', 2.6, 'idle');
}

function gate(el, l) {
  accent(l.acento);
  el.classList.add('gate');
  el.innerHTML = `${hero(`Capítulo ${l.num} de ${LEVELS.length}`, l.titulo)}
    <div class="art"></div>
    ${guide()}
    <form autocomplete="off"><label class="label" for="code">Palabra clave</label>
      <div class="field"><input id="code" type="text" placeholder="Escríbela aquí" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" /><button class="go">Abrir</button></div>
      <p class="err" role="status"></p></form>`;
  say(l.pista); // antes de medir: el texto decide cuánto hueco le queda al número
  const b = box();
  P.shape(sample(shapes.text(l.num, { color: l.acento, aire: 0.24 }), b, { max: 2600 }), { dust: mix(l.acento), dustAlpha: 0.55 });
  K.play('pista');
  let tries = 0;
  $('form', el).addEventListener('submit', (e) => {
    e.preventDefault();
    audio.unlock();
    const inp = $('input', el);
    if (norm(inp.value) === norm(l.codigo)) {
      inp.blur();
      if (!isDone(l.id)) state.done.push(l.id);
      save();
      go(l.id, { solved: true, fresh: true });
    } else {
      tries++;
      $('.err', el).textContent = !inp.value.trim() ? 'Escribe la palabra clave primero.' : tries > 2 ? 'Tampoco. Las mayúsculas y las tildes dan igual, repasa las letras.' : 'Esa no es. Prueba otra vez.';
      $('.field', el).classList.remove('shake'); void el.offsetWidth; $('.field', el).classList.add('shake');
      K.play('no', 0.9, 'pista');
      P.pointer = { x: b.x + b.w / 2, y: b.y + b.h / 2, f: 1.5 };
    }
  });
}

/** Siempre hacia delante por lo que está abierto: capítulos → Fotos → Carta → Bailes. */
const ruta = main.filter((l) => !l.extra);
function nextButton(l) {
  const sig = ruta[ruta.indexOf(l) + 1], next = l.extra ? ruta.find((x) => !isDone(x.id)) : sig || ruta.find((x) => !isDone(x.id));
  if (!next && state.cierre < 1) return hookButton();
  const [id, txt] = next ? [next.id, `Ir al capítulo ${next.num}`] : ['fotos', 'Ver nuestros recuerdos'];
  return `<button class="btn" data-go="${id}">${txt}</button>`;
}

/** El gancho: es Yotsi quien habla, y lo que dice se pulsa. */
const hookButton = () => `<button class="hook" data-cierre="1">${CIERRE.gancho}</button>`;

function reveal(el, l, { fresh, ticket } = {}) {
  accent(l.acento);
  el.classList.add('reveal', `r-${l.id}`);
  el.dataset.baile = l.baile;
  REVEALS[l.id](el, l, fresh, ticket);
}

const REVEALS = {
  verde(el, l, fresh) {
    const t = l.tarjeta, m = l.misterio, src = image('yoshi-case');
    const orb = Array.from({ length: 9 }, (_, i) => `<i style="--a:${i * 40}deg;--d:${-i * 0.9}s">${'*+.:|'[i % 5]}</i>`).join('');
    el.innerHTML = `${hero(`Capítulo ${l.num}`, l.radar)}<div class="art"></div>${guide()}
      <div class="glass mystery" hidden><div class="head"><p class="mist">${m.texto.replace('\n', '<br>')}</p><div class="known"><p class="label" role="status"></p><h2></h2></div></div>
        <div class="case"><svg class="ring" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56"/><circle class="prog" cx="60" cy="60" r="56" pathLength="100"/></svg>
          <div class="orbit" aria-hidden="true">${orb}</div>
          <div class="body3d">${[4, 3, 2, 1].map((z) => `<b style="--z:${-z * 4}px;-webkit-mask-image:url(${src});mask-image:url(${src})"></b>`).join('')}<img src="${src}" alt="" /><span class="shine" style="-webkit-mask-image:url(${src});mask-image:url(${src})"><i></i></span></div><div class="veil3d"></div>
          <div class="floor"></div><svg class="check" viewBox="0 0 48 48" aria-hidden="true"><path d="M11 25l9 9 17-20" pathLength="100"/></svg></div>
        <p class="desc"></p><div class="act"><button class="btn solid" id="con">${m.boton}</button></div></div>`;
    art('silueta').then((s) => { if (s) { const c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); $('.veil3d', el)?.append(c); } });
    const g = hex(l.acento), a = box();
    P.radar(a.x + a.w / 2, a.y + a.h / 2, g);
    screen.layout = () => { if (P.mode === 'radar') { const r = box(); P.cx = r.x + r.w / 2; P.cy = r.y + r.h / 2; } };
    K.play('pista'); say(l.antes);
    const center = () => { const r = box('.case'); return [r.x + r.w / 2, r.y + r.h / 2, r]; };
    later(fresh ? 4200 : 1500, () => {
      $('.glass', el).hidden = false; el.classList.add('found');
      say(l.encontrado); K.play('pista');
      later(650, () => { const [x, y, r] = center(); P.orbit(x, y, Math.min(r.w * 0.5, 190), r.h * 0.36, g); });
    });
    $('#con', el).addEventListener('click', (e) => {
      audio.unlock();
      const btn = e.currentTarget, lab = $('.glass .label', el), T = 2200, t0 = performance.now();
      btn.disabled = true; btn.textContent = `${t.conectando}…`; el.classList.add('pairing'); say('');
      const tick = () => {
        const u = Math.min(1, (performance.now() - t0) / T), q = Math.round((1 - Math.pow(1 - u, 2)) * 100);
        lab.textContent = q < 100 ? `${t.conectando} · ${q}%` : t.hecho;
        if (u < 1) { later(60, tick); return; }
        el.classList.add('ok');
        $('.glass h2', el).textContent = t.titulo; $('.desc', el).textContent = t.texto; $('.body3d img', el).alt = 'Funda verde de Yoshi para AirPods';
        const [x, y] = center();
        P.burst(x, y, [g, g, [230, 255, 210], hex('#4E9A2B')], 240);
        btn.textContent = 'Listo'; K.play('yupi', 3);
        later(900, () => { K.play('yupi', 1.5, l.baile); audio.play(sound(`dance-${l.baile}`)); say(l.despues); });
        later(2200, () => { $('.act', el).innerHTML = nextButton(l); });
      };
      tick();
    });
  },

  otono(el, l, fresh) {
    const f = l.aroma, m = f.misterio, k = fresh ? 1 : 0.5, F = P.perfumes;
    el.innerHTML = `${hero(`Capítulo ${l.num}`, 'Cierra\nlos ojos')}
      <div class="art"><div class="nombres" hidden>${f.frascos.map((x, i) => `<div style="--i:${i}"><span class="label">${x.casa}</span><em>${x.nombre}</em></div>`).join('')}</div></div>
      ${guide()}<div class="act hide"><button class="btn" id="rev">${m.boton}</button></div>`;
    const top = $('.top', el), act = $('.act', el);
    // 1 · Hojas y estelas de perfume
    P.leaves(['#D9912B', '#F0B441', '#8E2233', '#C4552A', '#B5762A', '#A8323E'].map(hex), ['#F2B65A', '#F7E3B4', '#D8973C', '#FFD98A'].map(hex));
    K.play('suspiro'); say(l.antes); musica(f.musica);
    // 2 · Las hojas se deshacen en dos auras, una dorada y otra morada: hay dos cosas, pero no se sabe qué son
    later(4600 * k, () => { top.classList.add('hide'); F.fondoA = 0.55; });
    later(5400 * k, () => {
      const c = box();
      F.velar(c);
      P.auras(F.centros(), F.radio(c), [['#F2B65A', '#F7E3B4', '#FFCE78', '#DE8E42'], ['#A854FF', '#D6A0FF', '#7A3FE0', '#C98BFF']].map((q) => q.map(hex)));
      titular(m.titulo); K.play('pista'); say(m.texto);
    });
    later(5400 * k + 2600, () => act.classList.remove('hide'));
    // 3 · Las auras estallan y de dentro salen los frascos
    const revelar = () => {
      const c = F.centros();
      act.classList.add('hide'); say('');
      P.float(['#FFCE78', '#FFECC8', '#A854FF', '#D6A0FF'].map(hex), 0.75); P.explode(c, 5);
      F.revelar();
      c.forEach((q, i) => P.burst(q.x, q.y, (i ? ['#A854FF', '#D6A0FF', '#FFCE78'] : ['#FFCE78', '#FFECC8', '#DE8E42']).map(hex), 130));
      K.play('yupi', 1.8, 'idle');
      later(700, () => { titular(f.titulo); $('.nombres', el).hidden = false; });
      later(1500, () => say(f.frase));
      later(3000, () => { act.innerHTML = `<button class="btn" id="mas">${f.boton}</button>`; act.classList.remove('hide'); $('#mas', el).addEventListener('click', ramo, { once: true }); });
    };
    // 4 · Spray cruzado: de la bruma nace el ramo
    const ramo = async () => {
      audio.unlock();
      const g = gen;
      act.classList.add('hide'); top.classList.add('hide'); $('.nombres', el).classList.add('bye'); say(''); K.play('suspiro');
      el.classList.add('give');
      const c = box(), real = R.listo, src = real ? R.foto(c.w, c.h) : await art(l.imagen); // sin WebGL: el ramo fijo, en partículas
      if (g !== gen) return;
      const listo = F.spray(c) * 1000;
      later(listo, () => P.spray(sample(src, c, { max: 3600 }), { order: 'up', organic: 0.26, spin: real ? 0 : 0.5, petals: true, dust: COLORES.map(hex), dustAlpha: 0.9, dustShare: 0.24 }));
      // La bruma cuaja en el ramo de verdad: aparece justo encima de su silueta y las partículas se sueltan en una estela con sus colores
      if (real) later(listo + 4300, () => {
        R.mostrar($('.art', el));
        later(700, () => P.estela(R, COLORES.map(hex)));
        later(2400, () => { const p = document.createElement('p'); p.className = 'hint gira'; p.textContent = l.gira; $('.art', el).append(p); R.alMover = () => p.classList.add('hide'); });
      });
      later(listo + 4700, () => {
        F.fondoA = 0.3;
        titular(l.regaloTitulo.replace('\n', ' '));
        K.play('hola', 3.4, l.baileFinal);
        $('.say', el).insertAdjacentHTML('afterbegin', `<h2 class="ded">${l.dedicatoria}</h2>`);
        say(l.despues);
      });
      later(listo + 6900, () => { act.innerHTML = nextButton(l); act.classList.remove('hide'); });
    };
    $('#rev', el).addEventListener('click', () => { audio.unlock(); revelar(); }, { once: true });
  },

  async weiki(el, l, fresh, ticket) {
    const t = l.billete, k = l.castillo;
    rotulo(`Capítulo ${l.num}`); K.vestir({ maleta: true, orejas: !!ticket });
    el.innerHTML = `<header class="top"></header><div class="art"></div>${guide()}<div class="act hide"><button class="btn fino" id="noche" aria-pressed="false">${l.noche.ver}</button><button class="btn" id="sig">${l.sigue}</button></div>
      <div class="ticket" hidden><div class="stub"><p class="label">${t.cabecera}</p>
        <div class="route"><div><b>${t.origen[0]}</b><span>${t.origen[1]}</span></div><i aria-hidden="true">· · · → · · ·</i><div><b>${t.destino[0]}</b><span>${t.destino[1]}</span></div></div></div>
        <dl>${t.datos.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
        <p class="bars" aria-hidden="true">|!||:|!!|.||!|:||!|.|!||:|!|</p>
        <div class="act"><button class="link" id="back">Volver a mirar el castillo</button></div></div>`;
    const act = $('.act', el), g = gen;

    // 3 · Tarjeta de embarque y, cuando la ha leído, el gancho
    let hooked = false;
    const embarque = () => {
      P.sparkle = 0; P.fireworks.stop(); P.castle.live.calm = true;
      $('.ticket', el).hidden = false; el.classList.add('boarding');
      if (!K.orejas) K.vestir({ maleta: true, orejas: true });
      K.play('viaje'); musica(l.musica);
      say(l.embarque);
      later(ticket ? 900 : 4800, () => {
        if (hooked) return;
        hooked = true;
        const next = state.cierre < 1 ? hookButton() : nextButton(l);
        if (state.cierre < 1) { $('.say', el).outerHTML = next; } else $('.ticket .act', el).insertAdjacentHTML('afterbegin', next);
      });
    };

    // 2 · Show nocturno sobre el castillo
    const castillo = (rapido) => {
      $('.top', el).innerHTML = `<h1 class="small wait-in" aria-label="${k.titulo}">${k.titulo.split(' ').map((w, i) => `<span aria-hidden="true" style="--i:${i}">${w}</span>`).join(' ')}</h1>`;
      act.classList.add('hide'); act.innerHTML = `<button class="btn" id="tk">${k.boton}</button>`;
      $('#tk', el).addEventListener('click', () => { audio.unlock(); embarque(); });
      const b = box(), r = P.castle.place({ x: 8, y: b.y, w: innerWidth - 16, h: b.h });
      P.fireworks.stop(); P.sparkle = 0;
      K.play('turista'); say(k.antes); musica(l.musica); // la misma canción, sin cortes
      const pts = sample(P.castle.skins[0], r, { max: 3900, boost: 1.7 });
      P.shape(pts, { spread: 1.7, order: 'up', organic: 0.1, dust: [[120, 170, 255], [255, 150, 210], [255, 214, 130]], dustAlpha: 0.5, dustShare: 0.12 });
      P.castle.show(); P.castle.t = -1.4;
      later(3600, () => P.cascade(0, 1.8)); // las letras se apagan y queda la proyección
      later(6400, () => { P.sparkle = 0.1; });
      // Yotsi deja la maleta, rebusca, saca unas orejas y se las pone
      if (!rapido) later(2300, () => { if (el.classList.contains('boarding')) return; K.play('orejas', 5.7, l.baile); say(k.orejas); });
      later(rapido ? 1200 : 8600, () => { $('h1', el).classList.remove('wait-in'); if (el.classList.contains('boarding')) return; if (K.move !== 'orejas') K.play(l.baile); say(k.despues); });
      later(rapido ? 9000 : 14800, () => $('h1', el)?.classList.add('bye')); // el título deja el cielo libre a los drones
      later(rapido ? 1500 : 11500, () => act.classList.remove('hide'));
    };
    $('#back', el).addEventListener('click', () => { $('.ticket', el).hidden = true; el.classList.remove('boarding'); act.classList.remove('hide'); P.castle.live.calm = false; K.play(l.baile); });
    if (ticket) { castillo(true); embarque(); return; }

    // 1 · Torre: se construye · faro · apagón total, solo bombillas · vuelve la luz con fuegos
    // El silencio de la canción coincide con el apagón y su golpe, con el encendido de las bombillas (12,6 s)
    K.play('turista'); say(l.antes); musica(l.musica);
    const img = await art(l.imagen);
    if (g !== gen) return;
    const b = box(), area = { x: 12, y: b.y + 6, w: innerWidth - 24, h: b.h - 8 };
    const fig = img ? { points: sample(img, area) } : shapes.eiffelPoints(area);
    const y0 = fig.points.reduce((m, p) => Math.min(m, p.y), 1e9);
    const top = fig.top || { x: innerWidth / 2, y: y0 + 4 };
    P.shape(fig.points, { spread: 6, order: 'up', organic: 0.03, dust: mix(l.acento), dustAlpha: 0.5, dustShare: 0.2, lines: fig.lines });
    // Lo que queda de guion se cancela si ella toma el mando de las luces
    const guion = [], luego = (ms, fn) => guion.push(later(ms, fn));
    later(6800, () => P.lighthouse(top.x, top.y));
    luego(9600, () => { P.nightTo = 1; P.cascade(0.05, 1.6); say(l.apagon); });
    luego(12600, () => { P.sparkle = 1; K.play('yupi', 1.6, l.baile); say(l.despues); });
    luego(20600, () => { P.sparkle = 0.25; P.nightTo = 0; P.cascade(0.7, 2.4); P.fireworks.start({ x: 0, y: 30, w: innerWidth, h: Math.max(260, b.h) }); });
    later(fresh ? 27000 : 7000, () => act.classList.remove('hide'));
    // Modo nocturno: la torre a oscuras y solo las bombillas, el tiempo que quiera
    let noche = false;
    $('#noche', el).addEventListener('click', (e) => {
      audio.unlock(); noche = !noche;
      guion.forEach((id) => { clearTimeout(id); timers.delete(id); });
      e.currentTarget.textContent = noche ? l.noche.volver : l.noche.ver; e.currentTarget.setAttribute('aria-pressed', noche);
      P.fireworks.stop(); P.nightTo = noche ? 1 : 0; P.sparkle = noche ? 1 : 0.25; P.cascade(noche ? 0 : 1, 1.6);
      if (K.move === 'yupi') K.play(l.baile);
      say(noche ? l.noche.frase : l.noche.vuelta);
    });
    $('#sig', el).addEventListener('click', () => { audio.unlock(); timers.forEach(clearTimeout); timers.clear(); castillo(); });
  },

  async ferro(el, l, fresh) {
    const m = l.misterio, B = P.bolsos, k = fresh ? 1 : 0.75;
    el.innerHTML = `${hero(`Capítulo ${l.num}`, l.parada)}<div class="art"></div>${guide()}<div class="act hide"><button class="btn" id="rev">${m.boton}</button></div>`;
    const act = $('.act', el), g = gen;
    P.float(mix(l.acento), 0.6);
    K.play('hola'); say(l.antes);
    const src = await art(l.imagen);
    if (g !== gen) return;
    // 1 · Entra el tren… 2 · …arranca, y al pasar deja flotando un estampado de letras
    const v = box(), z = Math.min(v.w / src.width, v.h / src.height), w = src.width * z, h = src.height * z; // el tren real, tenue, por debajo de las partículas
    P.shape(sample(src, v, { boost: 1.45 }), { spread: 1.4, dust: mix(l.acento), lines: { cv: src, x: v.x + (v.w - w) / 2, y: v.y + (v.h - h) / 2, w, h, fuerza: 0.6 } });
    later(3900 * k, () => { B.estampar(box()); P.arranca(); K.play('hola'); say(l.sale); });
    later(3900 * k + 2500, () => { B.frente = -1e9; P.float(mix(l.acento), 0.55); });
    later(3900 * k + 3300, () => { titular(m.titulo); K.play('pista'); say(m.texto); });
    later(3900 * k + 5200, () => act.classList.remove('hide'));
    // 3 · Las letras se juntan y de ellas sale el bolso
    $('#rev', el).addEventListener('click', () => {
      audio.unlock(); act.classList.add('hide'); say('');
      B.mostrar('coach', box());
      const c = B.centro(), oro = ['#FFE0A0', '#F0A45A', '#FF8A4C'].map(hex);
      P.shape(B.puntos(oro), { spread: 0.7, dust: oro, dustAlpha: 0.7 });
      K.play('yupi', 2, l.baile); musica(l.musica, l.baile);
      later(1100, () => { P.burst(c.x, c.y, oro.concat([INK]), 300); titular(l.regaloTitulo); });
      later(2300, () => { P.float(oro, 0.5); say(l.despues); });
      // Transición: la siguiente parada es el capítulo 5
      later(3800, () => { const ysl = LEVELS.find((x) => x.id === '8belial'); act.innerHTML = ysl.lockedByDefault ? nextButton(l) : `<button class="btn solid" data-go="8belial">${l.siguiente}</button>`; act.classList.remove('hide'); });
    }, { once: true });
  },

  '8belial'(el, l) {
    const f = l.firma, d = l.dentro, B = P.bolsos, oro = ['#FFE3A0', '#F0C26A', '#C98F3A'].map(hex);
    el.innerHTML = `${hero(`Capítulo ${l.num}`, 'Sube\nel volumen')}<div class="art"><div class="nombres oro" hidden>${l.piezas.map((x, i) => `<div style="--i:${i}"><span class="label">${x.casa}</span><em>${x.nombre}</em></div>`).join('')}</div></div>${guide()}
      <div class="act two"><button class="btn" id="play">${l.boton}</button><button class="link" id="open">${l.boton2}</button></div>`;
    const b = box(), act = $('.act', el), url = sound('8belial-ysl');
    P.viz(b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) * 0.4, hex(l.acento));
    K.play('idle'); say(l.antes);
    const reset = () => { const p = $('#play', el); if (p) p.textContent = l.boton; if (K.move === 'pasarela') K.play('idle'); };
    const escuchar = () => suena(url, { loop: false, onend: () => screen.el === el && reset() });
    $('#play', el).addEventListener('click', (e) => {
      audio.unlock();
      if (audio.playing() === url) { audio.stop(); reset(); return; }
      e.currentTarget.textContent = 'Parar'; K.play('pasarela'); escuchar();
    });
    // 2 · Las partículas dibujan la firma en oro
    $('#open', el).addEventListener('click', () => {
      act.classList.add('hide'); accent('#F0C26A');
      const cv = shapes.monograma(), c = box(), h = c.h - 8, w = (h * cv.width) / cv.height, x = c.x + (c.w - w) / 2, y = c.y + 4;
      P.shape(sample(cv, { x, y, w, h }, { max: 3400, boost: 1.08 }), { spread: 2.4, order: 'down', dust: oro, dustAlpha: 0.8, dustShare: 0.2, lines: { cv, x, y, w, h, fuerza: 0.42 } });
      titular(f.titulo); K.play('pista'); say(f.texto);
      later(3400, () => { P.sparkle = 0.14; });
      later(3900, () => { act.innerHTML = `<button class="btn" id="rev">${f.boton}</button>`; act.classList.remove('hide'); $('#rev', el).addEventListener('click', revelar, { once: true }); });
    });
    // 3 · Sale el bolso y, de dentro del bolso, el cinturón
    const revelar = () => {
      audio.unlock(); say('');
      // El botón final ya ocupa su sitio (oculto): así el hueco no cambia después y los nombres caen justo bajo el cinturón
      act.style.transition = 'none'; act.className = 'act hide'; act.innerHTML = nextButton(l).replace('"btn"', '"btn solid"');
      const q = box(); B.mostrar('ysl', { ...q, h: q.h - 58 });
      const c = B.centro();
      P.shape(B.puntos(oro), { spread: 0.7, dust: oro, dustAlpha: 0.8 });
      K.play('yupi', 2, 'pasarela'); if (audio.playing() !== url) escuchar();
      later(1100, () => { P.burst(c.x, c.y, oro, 320); titular(l.regaloTitulo); });
      later(2300, () => { P.float(oro, 0.6); say(l.despues); });
      later(4600, () => { B.sacar(); const o = B.boca(); P.burst(o.x, o.y, oro, 120); K.play('yupi', 1.4, 'pasarela'); titular(d.titulo); });
      later(8900, () => { $('.nombres', el).hidden = false; say(d.texto); });
      later(10400, () => { act.style.transition = ''; act.classList.remove('hide'); });
    };
  },
};

const VIEWS = {
  intro(el) {
    accent('#FF7A63');
    el.classList.add('intro', 'waiting');
    el.innerHTML = `${hero(INTRO.etiqueta, INTRO.titulo)}<div class="art big"><div class="kslot"></div></div>
      <p class="hint">${(matchMedia('(hover: hover)').matches ? INTRO.toqueRaton : INTRO.toque).replace('\n', '<br>')}</p><div class="say center"><p></p></div><div class="act"><button class="btn solid" id="start">${INTRO.boton}</button></div>`;
    // Entrada: las partículas convergen y forman a Yotsi justo donde va a aparecer
    screen.hold = true;
    const r = box('.kslot'), s = Math.min(r.w / K.W, r.h / K.H), w = K.W * s, h = K.H * s;
    const twin = new Kerno(document.createElement('canvas'));
    twin.blink = 9; twin.draw();
    const pts = sample(twin.cv, { x: r.x + (r.w - w) / 2, y: r.y + r.h - h, w, h }, { max: 2500 });
    for (const p of pts) { const q = p.r * 0.3 + p.g * 0.59 + p.b * 0.11; p.r = 30 + q * 0.62; p.g = Math.min(255, 95 + q * 0.64); p.b = 26 + q * 0.4; }
    P.converge(pts, [110, 235, 90], { dust: [[90, 220, 90]], dustAlpha: 0.6 });
    const cx = r.x + r.w / 2, cy = r.y + r.h * 0.55;
    later(3700, () => {
      screen.hold = false; slot = null; K.play('bienvenida', 11.6, 'sigue'); K.blink = 2;
      later(420, () => { P.float([INK, hex('#FF7A63'), hex('#FFC64A'), hex('#6E7BFF'), hex('#7CE05A')], 0.95); P.scatter(cx, cy); });
      later(700, () => { el.classList.remove('waiting'); say(INTRO.frase); });
      later(5400, () => $('#start', el).classList.add('guia')); // justo cuando lo señala
    });
    // Persigue al cursor o al dedo allá donde vaya; al soltar, vuelve andando a su sitio
    let vuelve = 0, baila = 0, desde = null;
    screen.point = (e) => {
      if (screen.hold) return;
      clearTimeout(vuelve); timers.delete(vuelve);
      if (!e) { vuelve = later(700, () => K.seguir(null)); return; }
      K.seguir({ x: e.clientX, y: e.clientY, alto: 54, bajo: 22 });
      if (K.move === 'bienvenida' && K.t - K.t0 > 5.2) K.play('sigue');
      el.style.cursor = K.toca(e.clientX, e.clientY) ? 'pointer' : '';
      desde ??= [e.clientX, e.clientY];
      if (Math.hypot(e.clientX - desde[0], e.clientY - desde[1]) > 60) $('.hint', el).classList.add('seen');
    };
    // Un toque sobre él, esté donde esté: baile sorpresa. Otro toque, y para
    const repertorio = ['perreo', 1, 'bachata', 2, 4, 'nocturno', 3];
    const parar = () => { clearTimeout(baila); timers.delete(baila); baila = 0; audio.stop(); K.play('sigue'); };
    el.addEventListener('click', (e) => {
      if (screen.hold || e.target.closest('button') || !K.toca(e.clientX, e.clientY)) return;
      audio.unlock();
      if (baila) { parar(); return; }
      const id = repertorio.shift(); repertorio.push(id);
      audio.olvida(); baile(id); baila = later(12000, parar);
    });
    $('#start', el).addEventListener('click', () => {
      audio.unlock();
      state.started = true; save();
      // A medias, sigue por donde iba; con todo visto, vuelve a empezar por el primer capítulo abierto
      const next = main.find((l) => !isDone(l.id)); // también los que acaban de llegar
      if (next) go(next.id); else if (state.cierre < 1) go('weiki', { ticket: true }); else go(state.cierre < 3 ? TABS[state.cierre - 1][0] : ruta[0].id);
    });
  },

  /** Recuerdos como un cuento: título · foto · pie · comentario · pasar página. Un toque adelanta la espera. */
  fotos(el) {
    el.classList.add('fotos');
    el.innerHTML = `${hero('Recuerdos en directo', 'Nuestros\nconciertazos')}<div class="page art"></div>
      ${guide()}<div class="act pasa"><button class="btn back" aria-label="Volver a la página anterior" hidden>Anterior</button><button class="btn turn"></button></div>`;
    const page = $('.page', el), act = $('.act', el), next = $('.turn', el), back = $('.back', el), top = $('.top', el), guion = $('.guide', el);
    const show = (n, on = true) => n.classList.toggle('seen', on);
    let cur = 0, steps = [], wait = 0, pase = 0, quieto = false;
    const run = () => { clearTimeout(wait); timers.delete(wait); const s = steps.shift(); if (!s) return; s[1](); if (steps.length) wait = later(steps[0][0], run); };
    const story = (list) => { steps = list; wait = later(steps[0][0], run); };
    /** Las fotos se funden solas cada pocos segundos. Con el cursor encima o el dedo puesto, el tiempo no corre. */
    const pasar = () => {
      const fotos = page.querySelectorAll('.marco img');
      let i = 0, t = 0;
      if (fotos.length < 2) return;
      const tic = () => { if (!quieto && (t += 0.2) >= 4.2) { t = 0; fotos[i].classList.remove('ve'); i = (i + 1) % fotos.length; fotos[i].classList.add('ve'); } pase = later(200, tic); };
      tic();
    };
    const pausa = (on) => { quieto = on; page.classList.toggle('quieto', on); };
    page.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && pausa(true));
    page.addEventListener('pointerleave', () => pausa(false));
    page.addEventListener('pointerdown', () => pausa(true));
    for (const t of ['pointerup', 'pointercancel']) page.addEventListener(t, (e) => e.pointerType !== 'mouse' && pausa(false));
    page.addEventListener('contextmenu', (e) => e.preventDefault());
    const open = async (i, first) => {
      const f = FOTOS[i], g = gen, lista = f.fotos.map((q) => ({ ...q, src: photo(q.archivo) })).filter((q) => q.src);
      cur = i; act.inert = true; screen.hold = true; // Yotsi sale cuando le toca comentar
      await Promise.all(lista.map((q) => loadImage(q.src))); // que ninguna foto aparezca a medio cargar
      if (g !== gen || cur !== i) return;
      const marco = lista.length
        ? `<div class="marco">${lista.map((q, k) => `<img class="${k ? '' : 've'}" src="${q.src}" alt="${k ? '' : `Nosotros en el concierto de ${f.titulo}`}" draggable="false" ${q.foco ? `style="object-position:${q.foco}"` : ''} />`).join('')}</div>`
        : `<div class="ph"><span>${f.titulo}</span></div>`;
      page.innerHTML = `<figure><div class="hueco">${marco}</div>
        <figcaption><span class="label">${i + 1}/${FOTOS.length} — ${f.lugar}</span><h2>${f.titulo}</h2><p>${f.texto}</p></figcaption></figure>`;
      const last = i === FOTOS.length - 1;
      next.textContent = last ? CIERRE.fotos : 'Pasar la página';
      if (last) next.dataset.cierre = 2; else delete next.dataset.cierre;
      back.hidden = !i;
      accent(f.acento); P.float(mix(f.acento), 0.8); el.dataset.baile = f.baile;
      say('');
      story([
        [first ? 500 : 250, () => show(top)],
        [first ? 2600 : 500, () => { show($('figure', page)); audio.stop(); musica(f.musica); clearTimeout(pase); timers.delete(pase); pasar(); }],
        [2900, () => show($('figcaption', page))],
        [2700, () => { show(guion); screen.hold = false; K.rect = null; slot = null; K.play(f.baile); say(f.frase); }],
        [3000, () => { show(act); act.inert = false; }],
      ]);
    };
    const turn = (i) => {
      clearTimeout(wait); timers.delete(wait); steps = [];
      act.inert = true; screen.hold = true; show(act, false); show(guion, false); $('figure', page).classList.add('bye');
      later(1100, () => open(i, false));
    };
    next.addEventListener('click', () => { if (cur < FOTOS.length - 1) turn(cur + 1); });
    back.addEventListener('click', () => turn(cur - 1));
    page.addEventListener('click', () => steps.length && run());
    open(0, true);
  },

  /** Llega en un sobre cerrado. Solo se salta al volver de la posdata, que ya estaba leída. */
  carta(el, _, { abierta } = {}) {
    accent('#FF7A63');
    el.classList.add('carta');
    el.dataset.baile = 3;
    const q = CARTA.posdata, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    rotulo('Carta');
    el.innerHTML = `${abierta ? '' : `<div class="cerrada">${sobreHTML(CARTA.sobre)}${guide()}</div>`}<article><div class="papel">
      ${CARTA.parrafos.map((p, i) => `<p class="body" style="--i:${i}">${p}</p>`).join('')}
      <div class="despedida"><p class="body">${CARTA.despedida}</p><p class="body">${CARTA.nombre}</p><canvas class="firma" role="img" aria-label="Firma de ${CARTA.nombre}"></canvas></div>
      <div class="remate"><svg viewBox="0 0 64 60" aria-hidden="true"><defs><linearGradient id="r-oro" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#cf9a52"/><stop offset="1" stop-color="#d4604e"/></linearGradient></defs><path pathLength="1" d="M32.600 19C29 6 6 3 5.500 21.500C5.200 36 23 44 31 57C39 44 59 36 58.500 20.500C58 4 35 5 31.200 21.500"/></svg><time datetime="${CARTA.fecha.split('.').reverse().join('-')}">${CARTA.fecha}</time></div></div>
      <div class="ps"><button class="kslot" aria-label="Hazme bailar"></button><button class="btn" id="ps">${q.boton}</button></div></article>
      <div class="della" hidden><div class="art"><img class="portada" src="${image(q.portada)}" alt="Cartel del concierto de ${q.nombre}" draggable="false" /></div><h2 class="sr">${q.nombre}</h2><p class="label">${q.pie}</p><p class="body">${q.texto}</p>
        <div class="solo"><button class="kslot" aria-label="Parar o seguir"></button></div><div class="act"><button class="btn solid" data-cierre="3">${CIERRE.carta}</button><button class="link" id="fold">Volver a la carta</button></div></div>`;
    const carta = $('article', el), papel = $('.papel', el), firma = $('.firma', el), remate = $('.remate', el);
    const corazon = new IntersectionObserver(([e]) => { if (e.isIntersecting) { corazon.disconnect(); remate.classList.add('ve'); } }, { root: el, threshold: 0.6 });
    // La firma se escribe cuando llega a ella
    const leer = () => {
      el.classList.add('leyendo'); carta.inert = false; screen.hold = false; K.rect = null; slot = null; K.play('suspiro');
      const k = Math.min(window.devicePixelRatio || 1, 2), ancho = firma.clientWidth;
      firma.width = Math.round(ancho * k); firma.height = Math.round((ancho * k * FIRMA.h) / FIRMA.w);
      loadImage(image('firma')).then((img) => {
        if (!img || screen.el !== el) return;
        const ojo = new IntersectionObserver(([e]) => { if (e.isIntersecting) { ojo.disconnect(); firmar(firma, img, quieto); later(quieto ? 0 : 3300, () => corazon.observe(remate)); } }, { root: el, threshold: 0.45 });
        ojo.observe(firma);
      });
    };
    P.float(['#FF7A63', '#F4E6D6', '#8E2D43'].map(hex), 0.5);
    musica('carta');
    if (abierta) leer(); else {
      carta.inert = true; say(CARTA.sobre.frase); K.play('hola', 2.6, 'pista');
      const abrir = montarSobre(el, papel, () => innerHeight - (nav.classList.contains('show') ? nav.offsetHeight : 0));
      later(1300, () => $('.sobre', el).classList.add('flota'));
      const fin = () => { $('.cerrada', el).remove(); el.scrollTop = 0; P.float([INK, hex('#FF7A63')], 0.3); leer(); };
      $('.abre', el).addEventListener('click', (e) => {
        audio.unlock(); e.currentTarget.disabled = true; $('.cerrada', el).classList.add('abriendo');
        screen.hold = true; // Yotsi se aparta mientras se abre
        if (quieto) { fin(); return; }
        abrir(later, { alAbrir: (c) => P.burst(c.x, c.y, ['#FF7A63', '#F4E6D6', '#D9A35C'].map(hex), 90), alFinal: fin });
      }, { once: true });
    }
    $('#ps', el).addEventListener('click', () => {
      audio.unlock();
      carta.hidden = true; $('.della', el).hidden = false; el.scrollTop = 0; el.classList.add('open');
      accent('#FFC64A'); rotulo(q.etiqueta);
      P.shape(sample(shapes.text(q.enParticulas || q.nombre, { color: '#FFC64A' }), box(), { max: 3900 }), { spread: 1.8, dust: mix('#FFC64A'), dustAlpha: 0.6 });
      // Aquí sale él solo: perreíto al compás de «Sanuk Sabai Saduak»
      K.vestir({ camiseta: true });
      el.dataset.baile = q.baile; K.play('yupi', 1.6, q.baile); musica(q.musica);
      // Sin prisa: el nombre se forma (0-3 s), se queda brillando con las dos frases y solo entonces deja paso al cartel
      const entra = (ms, sel) => later(ms, () => $(sel, el).classList.add('ve'));
      later(2100, () => { P.sparkle = 0.5; P.burst(innerWidth / 2, innerHeight * 0.55, mix('#FFC64A').concat([hex('#FF7A63')]), 420); });
      entra(3200, '.della .label'); entra(5000, '.della .body');
      later(9000, () => P.float(mix('#FFC64A'), 0.6)); // el nombre se deshace…
      entra(9700, '.portada'); entra(11200, '.della .act'); // …y queda el cartel
    });
    $('#fold', el).addEventListener('click', () => go('carta', { abierta: true }));
  },

  bailes(el, _, { estreno } = {}) {
    accent('#FF7A63');
    el.classList.add('bailes');
    el.innerHTML = `${hero('A petición del público', 'Nuestros\nbailes')}<div class="art big duo"><button class="kslot" aria-label="Parar o seguir"></button><button class="eslot" aria-label="Parar o seguir"></button></div>
      <div class="say center"><p></p></div>
      <div class="picks">${BAILES.map((b) => `<button data-b="${b.id}" aria-pressed="false">${b.nombre}</button>`).join('')}</div>`;
    say(CIERRE.bailes[estreno ? 0 : 1]);
    const b = box(), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    P.viz(cx, cy, Math.min(b.w, b.h) * 0.42, hex('#FF7A63'), 1900); // menos partículas: aquí se dibujan dos personajes
    const press = (id) => el.querySelectorAll('[data-b]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.b === String(id)));
    const pick = (id) => { audio.stop(); audio.olvida(); press(id); if (id === null) duo('idle'); else { el.dataset.baile = id; baile(id); } };
    const current = () => $('[aria-pressed="true"]', el)?.dataset.b ?? null;
    screen.tap = () => pick(current() === null ? +el.dataset.baile || el.dataset.baile || 1 : null);
    $('.eslot', el).addEventListener('click', () => { audio.unlock(); screen.tap(); });
    $('.picks', el).addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      audio.unlock();
      pick(current() === t.dataset.b ? null : +t.dataset.b || t.dataset.b);
    });
    duo('hola');
    // Gran cierre: la primera vez arrancan solos, con confeti y corazones
    if (estreno) {
      P.burst(cx + b.w * 0.22, cy, [hex('#FF7A63'), INK, hex('#FFC64A'), hex('#8BE04E')], 260);
      later(2800, () => { if (current() === null) pick(2); say(CIERRE.bailes[1]); });
      later(3400, () => P.fireworks.start({ x: 0, y: 20, w: innerWidth, h: innerHeight * 0.5 }, ['corazon', 'mini', 'corazon', 'doble', 'mini']));
      later(22000, () => P.fireworks.stop());
    }
  },
};

/* ---------- Navegación ---------- */
function drawNav() {
  const first = ruta.find((l) => !isDone(l.id));
  const items = LEVELS.filter((l) => (l.lockedByDefault ? coreDone() && state.cierre > 1 : isDone(l.id) || l === first || l.extra))
    .map((l) => ({ id: l.id, t: l.lockedByDefault ? '?' : l.num, name: l.lockedByDefault ? 'Capítulo secreto, en camino' : `Capítulo ${l.num}` }));
  if (coreDone()) TABS.slice(0, state.cierre).forEach(([id, t]) => items.push({ id, t }));
  const show = state.started && screen.id !== 'intro' && items.length > 1;
  nav.classList.toggle('show', show);
  document.body.classList.toggle('has-nav', show);
  nav.innerHTML = items.map((i) => `<button data-go="${i.id}" ${i.name ? `aria-label="${i.name}"` : ''} ${i.id === screen.id ? 'aria-current="page"' : ''} class="${i.t.length > 1 ? 'word' : ''}${i.id === fresh ? ' nueva' : ''}">${i.t}</button>`).join('');
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go], [data-cierre]');
  if (!b) return;
  audio.unlock();
  const n = +b.dataset.cierre;
  if (n) discover(n); else fresh = null;
  go(n ? TABS[n - 1][0] : b.dataset.go, { estreno: !!n });
});

const mute = $('#mute');
const paintMute = () => { mute.textContent = state.muted ? 'Sonido: no' : 'Sonido: sí'; mute.setAttribute('aria-pressed', !state.muted); };
mute.addEventListener('click', () => { state.muted = !state.muted; audio.unlock(); audio.setMuted(state.muted); save(); paintMute(); });
paintMute();

/* ---------- Bucle ---------- */
const touch = (e) => { P.pointer.x = e.clientX; P.pointer.y = e.clientY; P.pointer.f = Math.min(1, P.pointer.f + 0.35); };
addEventListener('pointerdown', touch, { passive: true });
addEventListener('pointermove', (e) => e.buttons && touch(e), { passive: true });
for (const t of ['pointerdown', 'pointermove']) addEventListener(t, (e) => screen.point?.(e), { passive: true });
// Con ratón el cursor sigue ahí al soltar; con el dedo, no
addEventListener('pointerup', (e) => e.pointerType !== 'mouse' && screen.point?.(null));
addEventListener('pointercancel', () => screen.point?.(null));
document.documentElement.addEventListener('pointerleave', () => screen.point?.(null));
// iOS empuja la página al abrir el teclado y a veces no la devuelve: eso cortaba el rótulo de arriba
const alSitio = () => { if (scrollY || document.scrollingElement.scrollTop) scrollTo(0, 0); };
document.addEventListener('focusout', () => { setTimeout(alSitio, 60); setTimeout(alSitio, 350); });
window.visualViewport?.addEventListener('resize', () => { if (document.activeElement?.tagName !== 'INPUT') alSitio(); });
let vw = innerWidth;
addEventListener('resize', () => {
  // En iOS el teclado cambia el alto: solo rehacemos la escena si cambia el ancho
  P.resize(); R.ajustar(); if (P.mode === 'estela') P.foco = R.foco(); screen.layout?.();
  if (innerWidth !== vw) { vw = innerWidth; if (screen.id) go(screen.id); }
});

let last = 0, slow = 16, cost = 0, held = 0, tries = [], slot = null, eslot = null, tickN = 0;
/** Si el móvil no llega a 60 fps baja la resolución del canvas; si bajar no ayuda (ahorro de batería), la recupera. */
function adapt(ms, now) {
  slow += (ms - slow) * 0.04;
  if (now - held < 2500) return;
  if (tries.length && !tries.done) {
    if (slow > tries.at(-1) * 0.9) { P.setTier(P.tier - 1); tries.done = true; held = now; return; }
  }
  if (slow > 20.5 && P.tier < 2 && !tries.done) { tries.push(slow); P.setTier(P.tier + 1); held = now; }
}
function frame(now) {
  requestAnimationFrame(frame);
  const ms = now - last; last = now;
  if (document.hidden) return;
  if (ms < 100) { adapt(ms, now); P.regular(ms); } else held = now;
  const dt = Math.min(0.05, ms / 1000), t0 = performance.now();
  const s = audio.spectrum();
  P.bins = s.bins; P.energy += (s.energy - P.energy) * 0.3;
  P.step(dt); P.draw(); R.step(dt);
  const track = audio.playing(), synced = track && track === pistas[K.move], at = synced ? audio.time() : null;
  // +75 ms: compensa la inercia (más suave) con la que el narrador persigue cada pose, para clavar el golpe en el beat
  K.step(dt, { audioTime: at === null ? null : at + 0.075, energy: P.energy });
  if (tickN++ % 8 === 0 || !slot?.isConnected) {
    slot = screen.hold ? null : [...screen.el.querySelectorAll('.kslot')].find((k) => k.offsetParent) || null;
    eslot = screen.hold ? null : [...screen.el.querySelectorAll('.eslot')].find((k) => k.offsetParent) || null;
  }
  K.follow(slot, dt);
  if (slot || K.cv.style.opacity !== '0') K.draw();
  if (eslot) {
    // Va reflejada y 45 ms por detrás de él: dos personas bailando, no una copia
    E.step(dt, { audioTime: at === null ? null : at + 0.03, energy: P.energy });
    E.follow(eslot, dt); E.draw();
  } else if (E.slot) { E.follow(null); E.rect = null; }
  cost += (performance.now() - t0 - cost) * 0.05;
}
if (import.meta.env.DEV) Object.assign(window, { __P: P, __K: K, __E: E, __R: R, __go: go });
if (recuerdo || import.meta.env.DEV) window.__estado = () => ({ ms: +cost.toFixed(2), marco: +slow.toFixed(1), tier: P.tier, estrellas: P.fireworks.live.length, reserva: P.fireworks.free.length, temporizadores: timers.size, nodos: document.querySelectorAll('*').length });

/* ---------- Precarga ---------- */
const fonts = ['700 100px "Cormorant Garamond"', '500 40px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"', '700 16px "Space Mono"', '400 12px "Space Mono"'];
async function boot() {
  const el = $('#boot'), bar = $('#boot b'), num = $('#boot span');
  const tasks = [
    ...fonts.map((f) => document.fonts.load(f)),
    ...allImages.map((u) => loadImage(u)),
    ...allSounds.map((u) => audio.preload(u)),
    art('ramo'), art('ferro'), art('silueta'),
    loadImage(image('ramo360')).then((i) => R.cargar(malla, i)).catch((e) => console.error(e)),
  ];
  let ok = 0, shown = 0, hechos = 0;
  const all = Promise.allSettled(tasks.map((p) => Promise.resolve(p).finally(() => ok++)));
  const limit = new Promise((r) => setTimeout(r, 20000));
  let ready = false;
  // Los sprites se pintan aquí, tapados por la carga y de uno en uno: al abrirse, la intro ya va fluida
  const respira = () => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 200); });
  let pasos = [];
  K.cv.style.opacity = 0;
  Promise.race([all, limit]).then(async () => {
    const frascos = await Promise.all(['perfume-eclaire', 'perfume-maleka'].map((n) => loadImage(image(n))));
    const [coach, ysl, cinturon] = await Promise.all(['bolso-coach', 'bolso-ysl', 'cinturon-ysl'].map((n) => loadImage(image(n))));
    const camiseta = await loadImage(image('camiseta-dellafuente'));
    pasos = [...P.prerender(), () => K.coser(camiseta), () => { if (R.listo) R.foto(430, 400); }, () => P.perfumes.prerender(frascos), () => P.bolsos.prerender({ coach, ysl, cinturon }), () => { for (const [id, d] of propios()) { K.register(id, d); E.register(id, d); } }, () => { P.resize(); P.float([INK], 0.6); }];
    const intenta = (f) => { try { f(); } catch (e) { console.error(e); } }; // pase lo que pase, el regalo se abre
    for (const paso of pasos) { intenta(paso); hechos++; await respira(); }
    // Calentamiento: unos fotogramas a escondidas para que los sprites ya estén en la GPU
    for (let i = 0; i < 14; i++) { intenta(() => { P.a.fill(0.5); P.step(1 / 60); P.draw(); K.step(1 / 60); K.draw(); }); await respira(); }
    P.a.fill(0);
    ready = true;
  });
  await new Promise((fin) => {
    const paint = () => {
      const goal = ready ? 100 : Math.min(98, (ok / tasks.length) * 80 + (hechos / (pasos.length || 1)) * 18);
      shown += Math.min(2.6, Math.max(0, (goal - shown) * 0.16 + 0.15));
      shown = Math.min(goal, shown);
      const n = Math.round(shown), k = Math.round((n / 100) * 28);
      bar.textContent = '|'.repeat(k) + '.'.repeat(28 - k);
      num.textContent = `${String(n).padStart(3, '0')}%`;
      if (n >= 100) fin(); else setTimeout(paint, 16);
    };
    paint();
  });
  P.resize();
  go(recuerdo ? 'fotos' : 'intro');
  last = performance.now(); held = last + 1500;
  requestAnimationFrame(frame);
  el.classList.add('fin');
  setTimeout(() => el.remove(), 900);
}
boot();

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
