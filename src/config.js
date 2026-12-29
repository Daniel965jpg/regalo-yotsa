// Todo lo editable de la experiencia: textos, códigos, colores y orden.
// Música opcional: si existe ./assets/musica-<nombre>.mp3 suena en su escena; si no, se usa la del baile.
// Nombres: perfumes, paris, ferro, bad-bunny, the-weeknd, carta, dellafuente
// Se generan con: python scripts/prepare_audio.py (recorta y normaliza lo que haya en ./raw_audio)
export const INTRO = {
  etiqueta: 'Un regalo en varios actos',
  titulo: 'Feliz\ncumpleaños',
  frase: 'Hola muchachilla, soy Yotsi, solo pon las pistas y disfruta el proceso <3', // <3 se dibuja como un corazón
  // Se enseña una u otra según haya ratón o pantalla táctil
  toque: 'Desliza el dedo y te sigo.\nTócame cuando quieras y me marco un baile.',
  toqueRaton: 'Mueve el cursor y te sigo.\nHaz clic en mí cuando quieras y me marco un baile.',
  boton: 'Empezar',
};

// Regalos que aún no han llegado. Con true el capítulo está cerrado del todo: sale como «?» y no se abre de ninguna manera
// (ni con su clave, ni con progreso guardado, ni con ?recuerdo=completo).
// Cuando llegue un regalo, pon el suyo en false y vuelve a publicar: entonces ese capítulo ya pedirá su palabra clave.
const EN_CAMINO = { verde: true, ferro: true, '8belial': true };
/** Lo único que se ve de un capítulo cerrado. */
export const SECRETO = { rotulo: 'Capítulo secreto', titulo: 'En camino', pista: 'Este regalo todavía está viajando hacia ti. Aquí no hay clave que valga: cuando llegue, te aviso.' };

export const LEVELS = [
  {
    id: 'verde', num: '1', extra: true, codigo: 'Verde', acento: '#8BE04E', baile: 1, lockedByDefault: EN_CAMINO.verde,
    titulo: 'Algo quiere\nconectarse', pista: 'Primer capítulo. Busca la tarjeta de este regalo: ahí está la palabra clave. Escríbela aquí.',
    radar: 'Buscando\nseñal…',
    // Fase 1 (misterio): solo la silueta. Fase 2, al pulsar: se ilumina y aparecen titulo y texto
    misterio: { texto: 'Señal detectada cerca.\nAbre tu regalo físico primero...', boton: 'Ya lo tengo — Conectar' },
    tarjeta: { titulo: 'Funda Yoshi', texto: 'Para que tus AirPods vayan siempre bien acompañados.', conectando: 'Enlazando', hecho: 'Conectado · 100%' },
    antes: 'Shhh… no te muevas. Hay algo muy verde por aquí.', encontrado: 'Ahí está… Esto se abre con las manos. Yo no digo nada.', despues: '¡Conectada! Esto se merece un baile.',
  },
  {
    id: 'otono', num: '2', codigo: 'Otoño', acento: '#F0A04B', baile: 3,
    titulo: 'Huele a\nhojas secas', pista: 'El capítulo 1 viene de camino, así que empezamos por el 2. La palabra clave está en su tarjeta: es una estación.',
    antes: 'Cierra los ojos un segundo… Respira. ¿Lo hueles?',
    aroma: {
      musica: 'perfumes',
      // Anti-spoiler: solo dos auras de niebla, sin siluetas ni nombres
      misterio: { titulo: 'Dos secretos\npara el frío.', texto: 'Abre tu regalo físico primero...', boton: 'Ya los tengo — Revelar' },
      titulo: 'Dos olores\npara el frío', frase: 'Uno huele a postre. El otro, a noche larga.',
      frascos: [{ nombre: 'Eclaire', casa: 'Lattafa' }, { nombre: 'Club de Nuit Maleka', casa: 'Armaf' }],
      boton: 'Y hay algo más...',
    },
    dedicatoria: 'Para ti.', despues: 'Este ramo también existe fuera de la pantalla.', gira: 'Arrástralo para girarlo', baileFinal: 'mece',
    regaloTitulo: 'Y un ramo\nde verdad', imagen: 'ramo',
  },
  {
    id: 'weiki', num: '3', codigo: 'Weiki', acento: '#F6CF72', baile: 'paris',
    titulo: 'Ya sabes\npor dónde va', pista: 'Tercer capítulo. Mira la tarjeta de este regalo, escribe su palabra clave y te confirmo lo que ya intuyes.',
    musica: 'paris', antes: 'Mira arriba. Despacio…', apagon: 'Espera. Se apagan las luces…', despues: 'Es en punto. En París, a esta hora, todo brilla.', imagen: 'eiffel',
    sigue: 'Aún no hemos terminado',
    noche: { ver: 'Ver modo nocturno', volver: 'Encender la torre', frase: 'Apago todo menos los brillitos. Quédate el rato que quieras.', vuelta: 'Y se hizo la luz otra vez.' },
    // La canción de París sigue sonando de principio a fin del capítulo: ni el castillo ni la tarjeta la cortan
    castillo: { antes: 'Ven, que esto sigue. Coge sitio, que empieza el show.', orejas: 'Un momento… que para esto traigo algo en la maleta.', titulo: 'Y un día entero en Disneyland París', despues: '¿Has visto los destellos verdes? Me saludan a mí.', boton: 'Ver la tarjeta de embarque' },
    embarque: 'Maleta lista y orejas puestas. Ahí tienes la tuya: nos vamos.',
    billete: {
      cabecera: 'Tarjeta de embarque', origen: ['BCN', 'Barcelona'], destino: ['ORY', 'París-Orly'],
      datos: [['Fechas', '12–15 marzo 2027'], ['Pasajeros', 'Tú y yo'], ['Invitación', 'Disneyland París'], ['Alojamiento', 'Abierto: lo elegimos juntos']],
    },
  },
  {
    id: 'ferro', num: '4', extra: true, codigo: 'Latina en el ferro', acento: '#FF8A4C', baile: 4, lockedByDefault: EN_CAMINO.ferro,
    titulo: 'Próxima\nparada', pista: 'Cuarto capítulo. La palabra clave está en la tarjeta de este regalo.',
    musica: 'ferro', imagen: 'ferro', parada: 'Próxima\nparada: tú', antes: 'Atención, que entra el ferro.', sale: 'Se va… pero ha dejado algo en el aire.',
    // Pista: el tren pasa y quedan flotando las «C». La forma del bolso no se ve hasta revelar
    misterio: { titulo: '¿Te suena\nesa letra?', texto: 'Yo solo digo que se repite mucho. Abre tu regalo físico primero...', boton: 'Ya lo tengo — Revelar' },
    despues: 'Ha llegado. Para que lo lleves a todas partes, ferro incluido.', regaloTitulo: 'Tu bolso\nCoach', siguiente: 'Siguiente parada: capítulo 5',
  },
  {
    id: '8belial', num: '5', extra: true, codigo: '8belial', acento: '#B79BFF', baile: 'pasarela', lockedByDefault: EN_CAMINO['8belial'],
    titulo: 'Sube\nel volumen', pista: 'Quinto capítulo. Busca la clave en la tarjeta de este regalo y escríbela aquí.',
    antes: 'Este capítulo se escucha antes de verse.', boton: 'Escuchar pista', boton2: 'Dame otra pista',
    firma: { titulo: 'Tres letras,\nuna firma', texto: 'Creo que ya no hace falta que diga nada. Abre tu regalo físico primero...', boton: 'Ya lo tengo — Revelar' },
    regaloTitulo: 'Tu bolso\nYSL', despues: 'Espera, espera… que dentro hay algo más.',
    dentro: { titulo: 'Y dentro,\nel cinturón', texto: 'Los dos a juego. Como nosotros.' },
    piezas: [{ casa: 'Saint Laurent', nombre: 'Le 5 à 7 Mini' }, { casa: 'Saint Laurent', nombre: 'Cassandre' }],
  },
];

// Cierre: nada de esto aparece hasta que pulsa el gancho; cada botón descubre la pestaña siguiente.
export const CIERRE = {
  gancho: '¿Solo esto? ¿Pensabas que Yotsi no tiene su lado romanticón?',
  fotos: 'Sigue...',
  carta: 'Una última cosa...',
  bailes: ['Te presento a mi pareja de baile. ¿Te suena de algo?', 'Elige canción. Nosotros ponemos los pies.'],
};

// Su personaje. peinado: 'suelto' o 'semirecogido'
export const ELLA = { peinado: 'suelto' };

// Fotos en ./assets/fotos/. Si falta el archivo se muestra un placeholder tipográfico.
// Cada concierto es un pase automático: las fotos se funden solas y se detienen con el cursor encima o manteniendo pulsado.
// Todos los conciertos usan el mismo marco, del mismo tamaño; `foco` dice qué parte de cada foto queda a la vista.
export const FOTOS = [
  { fotos: [{ archivo: 'bad-bunny.jpg', foco: '42% 50%' }, { archivo: 'bad-bunny2.jpeg', foco: '30% 50%' }, { archivo: 'bad-bunny3.jpeg', foco: '50% 52%' }],
    titulo: 'Bad Bunny', lugar: 'Madrid, 14.06.2026', texto: '2 sin dinero, pero felices escuchando KLOuFRENS', baile: 'bachata', musica: 'bad-bunny', acento: '#FFB43A', frase: 'Para esta tengo un bailecito preparado.' },
  { fotos: [{ archivo: 'the-weeknd.jpg', foco: '95% 50%' }, { archivo: 'the.weekend3.jpeg', foco: '95% 50%' }, { archivo: 'the-weekend4.jpeg', foco: '95% 50%' }, { archivo: 'the-weekend2.jpeg', foco: '80% 50%' }],
    titulo: 'The Weeknd', lugar: 'Madrid, 29.08.2026', texto: 'Pensar que todo parte del epicentro...', baile: 'nocturno', musica: 'the-weeknd', acento: '#8F7BFF', frase: 'Aquí yo miraba hacia otro lado, lo juro.' },
];

export const CARTA = {
  // Llega dentro de un sobre cerrado: al tocarlo se abre, sale la carta y se despliega (src/sobre.js)
  sobre: { para: 'Para ti', toca: 'Toca para abrir', frase: 'Esta no la he escrito yo. A mí solo me han dejado traértela.' },
  parrafos: [
    'Podía haberte dado los regalos sin más o una carta escrita a mano, pero la verdad, quería que para ti fuese un día especial y tener ese detalle romántico que se marque de mí; sé que soy una persona a veces muy fácil o hay veces muy complicada, entonces, me gustaría de esta manera expresarme un poquito.',
    'Primero agradecerte la paciencia que me tienes y agradecerte por cómo eres conmigo, aunque no te lo diga, agradezco que de primeras me entiendas, puedas llegar a ponerte en mi piel y a veces, solo a veces, soportarme; aunque no te lo diga mucho (que eso no significa que aunque te diga 9,89 y no sea un 10 no te quiera), de verdad que por todo este tiempo que hemos hecho cosas juntos, por fin he conocido lo que es tener una conversación profunda con alguien, tener casi el mismo humor (el mío está más roto), tener todos esos viajes que no sé cómo ha pasado, pero se han pasado volando.',
    'Lo segundo, quiero que mientras leas la carta pienses en cómo eres como persona, porque tienes que agradecer cómo eres, porque hoy por hoy tienes a tu gente querida que piensa en ti y te hace el día especial, cada detalle que te hagan te lo mereces, no quiero que en ningún momento pienses que no te lo merezcas y ya te dije, un cumpleaños más Navidades se junta todo y te merecías un buen detalle mío.',
    'Muchas veces demuestro mi amor indirectamente, siempre te podré estar haciendo gestos o tonterías chorra, pero creo que también es necesario que leas esto de mí.',
    'Muchas gracias por aparecer de esta manera en mi vida, por ser como eres, por todos los detalles que me has hecho, por la forma en la que me demuestras tus sentimientos, por apoyarme cada día, por tener nuestras tonterías cada día; solo tengo palabras de agradecimiento y decirte que hoy hay un 9,99 del 1 al 10, que te quiero mucho y espero seguir pasando más cumpleaños a tu lado, mi vida.',
  ],
  // Debajo del nombre se escribe sola la firma de verdad (assets/firma.webp, sale de scripts/prepare_firma.py)
  despedida: 'Att.', nombre: 'Yostkii',
  fecha: '14.06.2026', // la nuestra, bajo un corazón que se dibuja solo al terminar la firma
  posdata: { boton: 'Hay una posdata', etiqueta: 'Próximo planazo', nombre: 'Dellafuente', enParticulas: 'Della\nfuente', portada: 'dellafuente-portada', pie: 'Movistar Arena, Madrid — Septiembre 2027', texto: 'Tú, yo y un concierto más. Vete calentando la voz.', baile: 'perreo', musica: 'dellafuente' },
};

// Selector de bailes: 1..4 recrean los de los vídeos (con su audio); el resto son propios. Todos están en src/bailes.js
// y bailan al compás de su canción: `musica` es el nombre del archivo assets/musica-<nombre>.mp3.
export const BAILES = [
  { id: 1, nombre: 'El clásico' }, { id: 2, nombre: 'El de París' }, { id: 3, nombre: 'El del ramo' }, { id: 4, nombre: 'El del paquete' },
  { id: 'bachata', nombre: 'Bachatita lenta', musica: 'bad-bunny' }, { id: 'nocturno', nombre: 'Nocturno', musica: 'the-weeknd' },
  { id: 'perreo', nombre: 'Perreíto', musica: 'dellafuente' },
];
