"""Recorta los frascos reales de ./references y los deja en ./assets/perfume-*.png (fondo transparente, <= 600 px).

    python scripts/prepare_perfumes.py
"""
from pathlib import Path

import cv2
import numpy as np

R = Path(__file__).resolve().parent.parent
PAD = 6


def relleno(m):
    """Contorno exterior mayor, sin agujeros."""
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    m = cv2.drawContours(np.zeros_like(m), [max(cs, key=cv2.contourArea)], -1, 255, -1)
    return ((cv2.GaussianBlur(m, (0, 0), 2.2) > 127) * 255).astype(np.uint8)          # borde sin dientes de sierra


def guardar(img, a, alto, dst):
    """Quita el halo del fondo (el color del borde se toma de dentro), ajusta al frasco y normaliza la altura."""
    dentro = cv2.erode(a, np.ones((3, 3), np.uint8), iterations=max(2, img.shape[0] // 400))
    falta = ((dentro == 0) & (cv2.dilate(a, np.ones((9, 9), np.uint8)) > 0)).astype(np.uint8)
    img = cv2.inpaint(img, falta, 3, cv2.INPAINT_TELEA)
    ys, xs = np.where(a > 127)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    k = (alto - 2 * PAD) / (y1 - y0)
    m = int(np.ceil(PAD / k)) + 2
    img = cv2.copyMakeBorder(img, m, m, m, m, cv2.BORDER_REPLICATE)
    a = cv2.copyMakeBorder(a, m, m, m, m, cv2.BORDER_CONSTANT, value=0)
    p = round(PAD / k)
    img, a = (z[y0 + m - p:y1 + m + p, x0 + m - p:x1 + m + p] for z in (img, a))
    w = round(img.shape[1] * alto / img.shape[0])
    al = cv2.resize(cv2.GaussianBlur(a, (0, 0), max(.5, .45 / k)), (w, alto), interpolation=cv2.INTER_AREA)
    out = np.dstack([cv2.resize(img, (w, alto), interpolation=cv2.INTER_AREA), al])
    out[al < 6] = 0
    cv2.imwrite(str(dst), out, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print(dst.name, out.shape[1], "x", out.shape[0], dst.stat().st_size // 1024, "KB")


def eclaire(src, dst):
    img = cv2.imread(str(src))
    img = img[820:2275, 900:1500]                     # hasta la base: fuera el logo y el reflejo en el agua
    lum = cv2.GaussianBlur(img.max(2), (0, 0), 1.2)
    m = cv2.morphologyEx((lum > 62).astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    guardar(img, cv2.erode(relleno(m), np.ones((3, 3), np.uint8)), 600, dst)


def maleka(src, dst):
    img = cv2.copyMakeBorder(cv2.imread(str(src)), 8, 8, 8, 8, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    h, w = img.shape[:2]
    m = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(img.copy(), m, (0, 0), 0, (9, 9, 9), (9, 9, 9), 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE)
    m = cv2.morphologyEx(255 - m[1:-1, 1:-1], cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    guardar(img, cv2.erode(relleno(m), np.ones((3, 3), np.uint8)), 540, dst)


for fn, src, dst in ((eclaire, "perfume-eclaire.webp", "perfume-eclaire.png"), (maleka, "perfume-maleka.jpg", "perfume-maleka.png")):
    if (R / "references" / src).exists():
        fn(R / "references" / src, R / "assets" / dst)
