// El sobre de la carta. Cada pieza es un SVG fijo que el móvil pinta una vez; la animación solo mueve capas (transform y opacidad).
// Orden de las capas: dorso < solapa abierta < carta < bolsillo < solapa cerrada.
const GLIFOS = '+ . * : | ! # . + : ';
const forro = (alto) => Array.from({ length: Math.ceil(alto / 13) }, (_, f) => `<text x="${-6 - (f % 3) * 7}" y="${10 + f * 13}" fill="${['#ff8f78', '#f3dcc3', '#d9a35c'][f % 3]}" opacity="${0.5 + 0.2 * (f % 2)}">${GLIFOS.slice(f % 7).repeat(5)}</text>`).join('');
const svg = (clase, w, h, dentro) => `<svg class="${clase}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${dentro}</svg>`;
const SOLAPA = 'M0 0H340L189 131Q170 147 151 131Z';

const DORSO = svg('dorso', 340, 224, `<rect width="340" height="224" fill="#2b0a13"/><g font-family="Space Mono, monospace" font-weight="700" font-size="11">${forro(150)}</g>
  <defs><linearGradient id="s-hondo" x2="0" y2="1"><stop stop-color="#12030a" stop-opacity=".1"/><stop offset=".6" stop-color="#12030a" stop-opacity=".85"/></linearGradient></defs><rect width="340" height="224" fill="url(#s-hondo)"/>`);
const BOLSILLO = (para) => svg('bolsillo', 340, 224, `<defs>
    <linearGradient id="s-izq"><stop stop-color="#7d2539"/><stop offset="1" stop-color="#5d1727"/></linearGradient><linearGradient id="s-der" x1="1" x2="0"><stop stop-color="#742033"/><stop offset="1" stop-color="#561423"/></linearGradient>
    <linearGradient id="s-baj" x2="0" y2="1"><stop stop-color="#8e2d43"/><stop offset="1" stop-color="#6f2032"/></linearGradient></defs>
  <path d="M0 0L176 132L0 224Z" fill="url(#s-izq)"/><path d="M340 0L164 132L340 224Z" fill="url(#s-der)"/>
  <path d="M0 226L148 109Q170 92 192 109L340 226Z" fill="#2b0a13" opacity=".34" transform="translate(0 -3)"/>
  <path d="M0 224L148 109Q170 92 192 109L340 224Z" fill="url(#s-baj)"/><path d="M0 224L148 109Q170 92 192 109L340 224" fill="none" stroke="#c46a78" stroke-opacity=".5"/>
  <text x="170" y="203" text-anchor="middle" font-family="Cormorant Garamond, serif" font-style="italic" font-weight="500" font-size="28" fill="#f4e6d6">${para}</text>`);
const FRENTE = svg('frente', 340, 150, `<defs><linearGradient id="s-sol" x2="0" y2="1"><stop stop-color="#742032"/><stop offset="1" stop-color="#983449"/></linearGradient>
    <radialGradient id="s-cera" cx=".36" cy=".3" r=".8"><stop stop-color="#ffb09a"/><stop offset=".45" stop-color="#ff7a63"/><stop offset="1" stop-color="#b8402f"/></radialGradient></defs>
  <path d="${SOLAPA}" fill="#1c050c" opacity=".38" transform="translate(0 4)"/><path d="${SOLAPA}" fill="url(#s-sol)"/><path d="M0 0L151 131Q170 147 189 131L340 0" fill="none" stroke="#d07e8b" stroke-opacity=".55"/>
  <g class="lacre" transform="translate(170 122)"><path d="M0-29C9-31 14-25 21-22C29-18 29-9 30-1C31 8 27 14 22 20C16 28 8 28 0 29C-9 31-15 26-22 21C-29 15-29 8-29 0C-30-9-28-16-21-22C-15-28-8-28 0-29Z" fill="#1c050c" opacity=".4" transform="translate(1 4)"/>
    <path d="M0-29C9-31 14-25 21-22C29-18 29-9 30-1C31 8 27 14 22 20C16 28 8 28 0 29C-9 31-15 26-22 21C-29 15-29 8-29 0C-30-9-28-16-21-22C-15-28-8-28 0-29Z" fill="url(#s-cera)"/>
    <circle r="20" fill="none" stroke="#a83a2b" stroke-opacity=".75" stroke-width="1.6"/><circle r="20" cy="1.2" fill="none" stroke="#ffc9b8" stroke-opacity=".5"/>
    <path d="M0 11C-7 5-11 1-11-4A5.800 5.800 0 0 1 0-6.600A5.800 5.800 0 0 1 11-4C11 1 7 5 0 11Z" fill="#a83a2b"/><path d="M0 12C-7 6-11 2-11-3" fill="none" stroke="#ffc9b8" stroke-opacity=".6"/></g>`);
const REVES = svg('reves', 340, 150, `<defs><clipPath id="s-corte"><path d="${SOLAPA}"/></clipPath></defs><path d="${SOLAPA}" fill="#842940"/><g clip-path="url(#s-corte)" transform="translate(12 0) scale(.93 .92)"><rect width="340" height="150" fill="#2b0a13"/>
  <g font-family="Space Mono, monospace" font-weight="700" font-size="11" transform="translate(0 150) scale(1 -1)">${forro(150)}</g></g>`);

export const sobreHTML = (q) => `<div class="escena"><div class="sobre"><i class="sombra"></i>${DORSO}<div class="solapa">${REVES}${FRENTE}</div>
  <div class="pliego"><b class="medio"></b><b class="tercio baja"><i></i></b><b class="tercio alta"><i></i></b></div>${BOLSILLO(q.para)}<button class="abre" aria-label="${q.toca}"></button></div><p class="hint toca">${q.toca}</p></div>`;

/**
 * Prepara el sobre cerrado. `papel` es la hoja de verdad, ya colocada pero invisible: la carta doblada acaba exactamente encima.
 * Devuelve abrir(), que lo anima todo con `later` (si se cambia de pantalla, se cancela).
 */
export function montarSobre(el, papel, bajo) {
  const $ = (s) => el.querySelector(s), sobre = $('.sobre'), pliego = $('.pliego'), solapa = $('.solapa');
  const anima = (n, cuadros, duration, easing = 'ease-in-out', delay = 0) => n.animate(cuadros, { duration, easing, delay, fill: 'both' });
  anima(sobre, [{ translate: '0 -75vh', rotate: '-11deg' }, { translate: '0 0', rotate: '0deg' }], 1300, 'cubic-bezier(.2,.85,.25,1)');

  return function abrir(later, { alAbrir, alFinal }) {
    const quita = getComputedStyle(sobre).transform;
    sobre.classList.remove('flota'); anima(sobre, [{ transform: quita }, { transform: 'none' }], 220);
    // La hoja se dobla en tres: cada tercio mide ya lo definitivo y dentro del sobre solo está encogida, así al crecer no pierde nitidez
    const marco = el.getBoundingClientRect(), s = { x: marco.left + sobre.offsetLeft + sobre.offsetParent.offsetLeft, y: marco.top + sobre.offsetTop + sobre.offsetParent.offsetTop, w: sobre.offsetWidth, h: sobre.offsetHeight };
    const r = papel.getBoundingClientRect(), alto = (bajo() - r.top) / 3;
    papel.style.setProperty('--pliegue', `${alto}px`);
    Object.assign(pliego.style, { left: `${r.left - s.x}px`, top: `${r.top + alto - s.y}px`, width: `${r.width}px`, height: `${alto}px`, visibility: 'visible' });
    const z = Math.min((s.w * 0.91) / r.width, (s.h * 0.9) / alto), dx = s.x + s.w / 2 - (r.left + r.width / 2), dy = s.y + s.h * 0.52 - (r.top + alto * 1.5);
    const dentro = `translate(${dx}px,${dy}px) scale(${z})`, fuera = `translate(${dx}px,${dy - s.h * 0.74}px) scale(${z})`;
    pliego.style.transform = dentro;

    // 1 · La solapa se levanta; a medio camino enseña el forro y pasa por detrás de la carta
    const gira = (a) => `perspective(900px) rotateX(${a}deg)`;
    later(160, () => anima(solapa, [{ transform: gira(0) }, { transform: gira(90) }], 380, 'cubic-bezier(.5,0,.9,.6)'));
    later(540, () => { solapa.classList.add('abierta'); anima(solapa, [{ transform: gira(90) }, { transform: gira(180) }], 520, 'cubic-bezier(.1,.5,.3,1)'); alAbrir({ x: s.x + s.w / 2, y: s.y + 10 }); });
    // 2 · Sale la carta doblada
    later(980, () => anima(pliego, [{ transform: dentro }, { transform: fuera }], 1000, 'cubic-bezier(.35,0,.2,1)'));
    // 3 · El sobre cae y la carta se acerca
    later(1960, () => {
      for (const n of sobre.querySelectorAll('.dorso, .solapa, .bolsillo, .sombra')) anima(n, [{ translate: '0 0', rotate: '0deg' }, { translate: '0 105vh', rotate: '5deg' }], 850, 'cubic-bezier(.5,0,.9,.5)');
      anima(pliego, [{ transform: fuera }, { transform: 'none' }], 950, 'cubic-bezier(.45,0,.2,1)');
    });
    // 4 · Se despliega: primero el tercio de arriba y luego el de abajo
    const abre = (n, desde, espera) => later(espera, () => {
      anima(n, [{ transform: `perspective(1500px) rotateX(${desde}deg)` }, { transform: 'perspective(1500px) rotateX(0deg)' }], 760, 'cubic-bezier(.4,0,.2,1)');
      anima(n.firstElementChild, [{ opacity: 0.1 }, { opacity: 0.55, offset: 0.4 }, { opacity: 0 }], 760, 'linear');
    });
    abre($('.alta'), -180, 2800); abre($('.baja'), 180, 3120);
    later(3920, alFinal);
  };
}
