"""Recorta los productos de los capitulos 4 y 5 (./references) y los deja limpios en ./assets, sin fondo ni interfaz.

    python scripts/prepare_bolsos.py

bolso-coach.webp · bolso-ysl.webp · cinturon-ysl.webp
"""
from pathlib import Path
import cv2
import numpy as np

R = Path(__file__).resolve().parent.parent
REF, A = R / "references", R / "assets"


def rellena(m):
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    return cv2.drawContours(np.zeros_like(m), [max(cs, key=cv2.contourArea)], -1, 255, -1)


def guarda(img, a, dst, ancho):
    ys, xs = np.where(a > 8)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    img, a = img[y0:y1, x0:x1], a[y0:y1, x0:x1]
    al = round(img.shape[0] * ancho / img.shape[1])
    modo = cv2.INTER_AREA if ancho < img.shape[1] else cv2.INTER_LANCZOS4
    out = np.dstack([cv2.resize(img, (ancho, al), interpolation=modo), cv2.resize(a, (ancho, al), interpolation=modo)])
    cv2.imwrite(str(dst), out, [cv2.IMWRITE_WEBP_QUALITY, 90])
    print("+", dst.name, out.shape[1::-1], dst.stat().st_size // 1024, "KB")


def coach():
    """Contorno trazado a mano donde se confunde con el panel negro o la correa; el resto, por luminosidad."""
    img = cv2.imread(str(REF / "bolso-couch.png"))
    p = np.array([(98, 398), (120, 383), (186, 377), (186, 330), (196, 300), (205, 235), (228, 150), (262, 90), (315, 42), (380, 14), (440, 10), (505, 20), (560, 52),
                  (610, 108), (640, 172), (657, 240), (664, 280), (688, 318), (690, 352), (770, 354), (800, 370), (828, 402), (845, 443), (853, 500), (860, 560), (864, 620), (865, 700),
                  (865, 785), (856, 815), (842, 862), (832, 872), (806, 884), (600, 889), (430, 893), (290, 896), (150, 906), (105, 906), (84, 872), (70, 820), (58, 740), (50, 640), (47, 560), (54, 500), (70, 458), (80, 425)]) + (250, 580)
    dentro = cv2.fillPoly(np.zeros(img.shape[:2], np.uint8), [p.astype(np.int32)], 255)
    hsv = cv2.cvtColor(cv2.GaussianBlur(img, (0, 0), 1), cv2.COLOR_BGR2HSV)
    m = (((hsv[..., 2] < 150) | (hsv[..., 1] > 70)).astype(np.uint8) * 255) & dentro
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # Contorno liso: sin muescas donde el brillo del cuero se confunde con la pared
    lleno = rellena(((cv2.GaussianBlur(cv2.morphologyEx(rellena(m), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))), (0, 0), 5) > 127) * 255).astype(np.uint8))
    # El hueco de las asas: lo claro de dentro que queda por encima de la cremallera
    hueco = ((hsv[..., 2] > 150) & (hsv[..., 1] < 60)).astype(np.uint8) * 255
    hueco[580 + 372:] = 0
    hueco = cv2.morphologyEx(hueco & lleno, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    hueco = rellena(hueco)
    a = cv2.subtract(lleno, cv2.dilate(hueco, np.ones((3, 3), np.uint8)))
    a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3), np.uint8), iterations=2), (0, 0), 1.2)
    guarda(cv2.convertScaleAbs(img, alpha=1.12, beta=6), a, A / "bolso-coach.webp", 780)


def captura(src, caja, dst, ancho, hueco):
    """Captura de la tienda: el fondo es un gris casi blanco y uniforme, asi que el alfa sale de la distancia a ese color."""
    img = cv2.imread(str(REF / src))
    x0, y0, x1, y1 = caja
    q = cv2.resize(img[y0:y1, x0:x1], None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    fondo = np.median(q[:24].reshape(-1, 3), 0)
    dist = (fondo - q).max(2)
    a = np.clip((dist - 24) / 120, 0, 1)
    solido = rellena((a > .5).astype(np.uint8) * 255)
    if hueco:                                       # entre el asa y el bolso se ve el fondo
        n, lab, st, _ = cv2.connectedComponentsWithStats(((dist < 60) & (solido > 0)).astype(np.uint8))
        solido[lab == 1 + st[1:, 4].argmax()] = 0   # solo el hueco grande: el dorado claro del logo se queda
    dentro = cv2.erode(solido, np.ones((5, 5), np.uint8), iterations=2) > 0
    a[dentro] = 1
    a[cv2.dilate(solido, np.ones((5, 5), np.uint8), iterations=2) == 0] = 0
    # Quita del borde la luz del fondo: color = (visto - fondo * (1 - a)) / a
    k = np.maximum(a, .12)[..., None]
    col = np.where(a[..., None] > .985, q, (q - fondo * (1 - k)) / k)
    a = cv2.GaussianBlur(np.clip((a - .18) / .8, 0, 1), (0, 0), .8)
    suave = cv2.GaussianBlur(col, (0, 0), 1.6)
    col = np.clip(col + (col - suave) * .55, 0, 255) * 1.1 + 5
    guarda(np.clip(col, 0, 255).astype(np.uint8), (a * 255).astype(np.uint8), dst, ancho)


if __name__ == "__main__":
    coach()
    captura("bolso-ysl.jpg", (236, 730, 506, 1092), A / "bolso-ysl.webp", 640, True)
    captura("cinturon-ysl.png", (76, 668, 662, 764), A / "cinturon-ysl.webp", 1400, False)
