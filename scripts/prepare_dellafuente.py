"""Pantalla de Dellafuente: portada del concierto y camiseta (con el swoosh reconstruido) para vestir a Yotsi.

Lee   references/dellafuente-portada.webp y references/camiseta-dellafuente.avif
Genera assets/dellafuente-portada.webp y assets/camiseta-dellafuente.webp
"""
import subprocess
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
REF, OUT, TMP = ROOT / 'references', ROOT / 'assets', ROOT / 'scripts' / '.cache'
TMP.mkdir(exist_ok=True)
p = cv2.imread(str(REF / 'dellafuente-portada.webp'))
cv2.imwrite(str(OUT / 'dellafuente-portada.webp'), p, [cv2.IMWRITE_WEBP_QUALITY, 84])

png = TMP / 'camiseta.png'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(REF / 'camiseta-dellafuente.avif'), str(png)], check=True)
im = cv2.imread(str(png)).astype(np.float32)
b, g, r = cv2.split(im)

# 1 · Fuera los tachones azul marino del pecho (y los restos del logo que asoman): se rellena con la tela de alrededor
caja = (slice(530, 660), slice(600, 830))
tapado = np.zeros(b.shape, np.uint8)
tapado[caja] = (((b > r + 10) | (g < 120)) * 255).astype(np.uint8)[caja]
tapado = cv2.dilate(tapado, np.ones((9, 9), np.uint8))
tela = cv2.inpaint(im.astype(np.uint8), tapado, 9, cv2.INPAINT_TELEA).astype(np.float32)
grano = np.random.default_rng(1).normal(0, 2.2, b.shape)[..., None]
tela = np.where(tapado[..., None] > 0, tela + grano, im)

# 2 · El swoosh sale del que lleva la propia camiseta en la etiqueta del cuello, a la escala del pecho
et = 255 - cv2.cvtColor(im[262:318, 905:1015].astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
et = np.clip((et - 60) / 60, 0, 1); n, lab, st, _ = cv2.connectedComponentsWithStats((et > .4).astype(np.uint8)); k = 1 + st[1:, 4].argmax()
et *= cv2.dilate((lab == k).astype(np.uint8), np.ones((3, 3), np.uint8)); x, y, w, h = st[k, :4]
X0, X1, Y0 = 617, 801, 549                                                                   # extremos que aún asoman en la foto
z = (X1 - X0) / w; M = np.float32([[z, 0, X0 - x * z], [0, z, Y0 - y * z]])
logo = cv2.warpAffine(et, M, b.shape[::-1], flags=cv2.INTER_CUBIC); logo = np.clip((cv2.GaussianBlur(logo, (0, 0), 1.6) - .42) / .16, 0, 1)[..., None]
luz = (cv2.GaussianBlur(tela.mean(-1), (0, 0), 6) / 215)[..., None]
tela = tela * (1 - logo) + np.array([110, 30, 232], np.float32) * luz.clip(.85, 1.08) * logo

# 3 · Recorte del fondo azul
fondo = ((b > r + 4) & (tapado == 0)).astype(np.uint8); n, lab = cv2.connectedComponents(fondo); fondo = (lab == lab[5, 5]).astype(np.uint8)
a = 1 - fondo; n, lab, st, _ = cv2.connectedComponentsWithStats(a); a = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
a = cv2.GaussianBlur(cv2.erode(a, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 1.2)
sal = cv2.resize(np.dstack([tela.clip(0, 255), a * 255]), (980, 980), interpolation=cv2.INTER_AREA).clip(0, 255).astype(np.uint8)
cv2.imwrite(str(OUT / 'camiseta-dellafuente.webp'), sal, [cv2.IMWRITE_WEBP_QUALITY, 86])
print({f.name: f'{f.stat().st_size // 1024} KB' for f in OUT.glob('*dellafuente*.webp')})
