"""Firma de la carta: sin fondo, recortada y en tinta oscura (la carta va sobre papel claro).

Lee    references/firma.jpeg
Genera assets/firma.webp   la firma real, con transparencia
       assets/firma.json   por dónde pasa el bolígrafo, para que src/firma.js la escriba trazo a trazo
"""
import json
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
ALTO, TINTA, MARGEN = 900, (44, 28, 33), 14                      # px de alto · color BGR (tinta vino casi negra)

g = cv2.imread(str(ROOT / 'references' / 'firma.jpeg'), 0)
ys, xs = np.where(g < 128)
g = g[max(0, ys.min() - MARGEN):ys.max() + MARGEN, max(0, xs.min() - MARGEN):xs.max() + MARGEN]

# 1 · Transparencia a partir de lo oscuro que es cada píxel. Se engorda un pelo: en pantalla mide la cuarta parte
a = np.clip((235 - g.astype(np.float32)) / 200, 0, 1)
gorda = cv2.dilate(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)))
k = ALTO / g.shape[0]
al = cv2.resize(gorda, None, fx=k, fy=k, interpolation=cv2.INTER_AREA).clip(0, 1)
sal = np.zeros((*al.shape, 4), np.uint8); sal[..., :3] = TINTA; sal[..., 3] = (al * 255).round()
cv2.imwrite(str(ROOT / 'assets' / 'firma.webp'), sal, [cv2.IMWRITE_WEBP_QUALITY, 90])

# 2 · Esqueleto de un píxel (Zhang-Suen)
s = np.pad((a > .5).astype(np.uint8), 1)
while True:
    antes = s.sum()
    for paso in (0, 1):
        p = [np.roll(s, d, (0, 1)) for d in ((1, 0), (1, -1), (0, -1), (-1, -1), (-1, 0), (-1, 1), (0, 1), (1, 1))]  # N NE E SE S SO O NO
        B = sum(q.astype(int) for q in p)
        A = sum(((p[i] == 0) & (p[(i + 1) % 8] == 1)).astype(int) for i in range(8))
        c = (p[0] * p[2] * p[4] == 0) & (p[2] * p[4] * p[6] == 0) if paso == 0 else (p[0] * p[2] * p[6] == 0) & (p[0] * p[4] * p[6] == 0)
        s[(s == 1) & (B >= 2) & (B <= 6) & (A == 1) & c] = 0
    if s.sum() == antes:
        break
s = s[1:-1, 1:-1]

# 3 · Recorrido: se sigue la línea y en cada cruce se continúa por donde menos gira, como hace la mano
pts = np.argwhere(s)[:, ::-1].astype(np.float32); libre = np.ones(len(pts), bool)
def sigue(p, d):
    camino = [p]
    while True:
        v = pts - p; dist = np.hypot(*v.T); ok = np.where((dist > .5) & (dist < 11))[0]
        if not len(ok): break
        cosang = (v[ok] @ d) / dist[ok]
        # se puede volver a pisar tinta (cruces), pero solo si delante queda línea sin recorrer
        nota = cosang - dist[ok] * .012 + libre[ok] * .35
        buenos = cosang > .72
        if not buenos.any():
            vivos = libre[ok] & (dist[ok] > 2) & (cosang > -.97)                                # punta cerrada: giro brusco
            if not vivos.any(): break
            j = ok[vivos][np.argmin(dist[ok][vivos])]
        else: j = ok[buenos][np.argmax(nota[buenos])]
        q = pts[j]; seg = max(2, int(dist[j]))
        cerca = np.hypot(*(pts - q).T) < 4.5
        frente = np.hypot(*(pts - (q + (q - p) / dist[j] * 14)).T) < 16
        if not libre[cerca].any() and not (frente & libre).any(): break
        libre[cerca] = False; n = (q - p) / dist[j]; d = d * .55 + n * .45; d /= np.hypot(*d) + 1e-6
        p = q; camino.append(p)
        if len(camino) > 4000: break
    return camino
def puntas():
    vec = np.array([(np.hypot(*(pts - p).T) < 1.6).sum() - 1 for p in pts])
    return np.where((vec == 1) & libre)[0]
trazos = []
while libre.sum() > 25:
    fin = puntas(); i = fin[np.argmin(pts[fin][:, 1])] if len(fin) else np.where(libre)[0][0]
    p = pts[i]; libre[i] = False
    v = pts - p; near = np.where((np.hypot(*v.T) > 3) & (np.hypot(*v.T) < 7) & libre)[0]
    if not len(near): libre[np.hypot(*v.T) < 7] = False; continue
    d = v[near[0]]; c = sigue(p, d / np.hypot(*d))
    largo = np.hypot(*np.diff(np.array(c), axis=0).T).sum() if len(c) > 1 else 0
    if largo > 14: trazos.append((largo, c))
trazos.sort(key=lambda t: -t[0])
W, H = g.shape[1], g.shape[0]
fuera = [[round(float(x) * k, 1) for q in cv2.approxPolyDP(np.array(c, np.float32)[:, None], .7, False)[:, 0] for x in q] for _, c in trazos]
(ROOT / 'assets' / 'firma.json').write_text(json.dumps({'w': al.shape[1], 'h': al.shape[0], 'trazos': fuera}, separators=(',', ':')))

# 4 · Comprobación: qué parte de la tinta destapa el recorrido (lo que falte aparece al final con un fundido)
m = np.zeros(al.shape, np.uint8)
for t in fuera: cv2.polylines(m, [np.array(t).reshape(-1, 1, 2).round().astype(np.int32)], False, 255, 11)
print(f'{al.shape[1]}x{al.shape[0]} px · {len(fuera)} trazos {[int(l) for l, _ in trazos]} · destapa {100 * al[m > 0].sum() / al.sum():.1f} % · {(ROOT / "assets/firma.webp").stat().st_size // 1024} KB + {(ROOT / "assets/firma.json").stat().st_size // 1024} KB')
