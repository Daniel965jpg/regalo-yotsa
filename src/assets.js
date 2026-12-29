// Los archivos se detectan al compilar: basta con soltar ramo.png, eiffel.png o fotos nuevas en ./assets.
const img = import.meta.glob(['../assets/{yoshi-case,ramo,eiffel,ferro,perfume-eclaire,perfume-maleka,bolso-coach,bolso-ysl,cinturon-ysl,ramo360,dellafuente-portada,camiseta-dellafuente,firma}.{png,webp,jpg}'], { eager: true, query: '?url', import: 'default' });
const fotos = import.meta.glob('../assets/fotos/*.{jpg,jpeg,png,webp}', { eager: true, query: '?url', import: 'default' });
const mp3 = import.meta.glob('../assets/*.mp3', { eager: true, query: '?url', import: 'default' });

export const malla = Object.values(import.meta.glob('../assets/ramo360.bin', { eager: true, query: '?url', import: 'default' }))[0];

const find = (set, name) => Object.entries(set).find(([k]) => k.split('/').pop().replace(/\.\w+$/, '') === name)?.[1];
export const image = (n) => find(img, n);
export const photo = (file) => fotos[`../assets/fotos/${file}`];
export const sound = (n) => find(mp3, n);
/** Canciones que se repiten sin costura: [vuelta, salida] en segundos. Los calcula scripts/prepare_audio.py. */
const BUCLES = { 'musica-paris': [33.826, 122.565] };
export const bucle = (url) => Object.entries(BUCLES).find(([n]) => sound(n) === url)?.[1];
export const allImages = [...Object.values(img), ...Object.values(fotos)];
export const allSounds = Object.values(mp3);
export const loadImage = (url) => new Promise((ok) => {
  if (!url) return ok(null);
  const i = new Image();
  i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i));
  i.onerror = () => ok(null);
  i.src = url;
});
