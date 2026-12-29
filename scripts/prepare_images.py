"""Optimiza las imagenes originales para la web (se ejecuta una vez en local)."""
from pathlib import Path
import cv2
import numpy as np

R = Path(__file__).resolve().parent.parent
A = R / "assets"
(A / "fotos").mkdir(exist_ok=True)


def fit(img, w):
    return cv2.resize(img, (w, round(img.shape[0] * w / img.shape[1])), interpolation=cv2.INTER_AREA)


for src, dst in (("badbunny.jpeg", "bad-bunny.jpg"), ("theweekend.jpeg", "the-weeknd.jpg")):
    if (A / src).exists():
        # -6: la cámara deja una línea verde en el borde inferior
        cv2.imwrite(str(A / "fotos" / dst), fit(cv2.imread(str(A / src))[:-6], 1400), [cv2.IMWRITE_JPEG_QUALITY, 82])


def cutout(src, dst, rect, w, seeds=None, iters=6):
    img = cv2.imread(str(src))
    h0, w0 = img.shape[:2]
    m = np.full((h0, w0), cv2.GC_BGD, np.uint8)
    x0, y0, x1, y1 = (int(a * b) for a, b in zip(rect, (w0, h0, w0, h0)))
    m[y0:y1, x0:x1] = cv2.GC_PR_FGD
    if seeds:
        seeds(m, w0, h0)
    cv2.grabCut(img, m, None, np.zeros((1, 65)), np.zeros((1, 65)), iters, cv2.GC_INIT_WITH_MASK)
    a = np.where((m == 1) | (m == 3), 255, 0).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    a = np.where(lab == 1 + st[1:, 4].argmax(), 255, 0).astype(np.uint8)
    cs, _ = cv2.findContours(a, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    a = cv2.drawContours(np.zeros_like(a), cs, -1, 255, -1)
    k = max(1, w0 // 500)
    a = cv2.GaussianBlur(cv2.erode(a, np.ones((3, 3), np.uint8), iterations=k), (0, 0), max(.6, w0 / 1600))
    out = np.dstack([img, a])
    ys, xs = np.where(a > 8)
    out = out[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    cv2.imwrite(str(dst), fit(out, w), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def case(src, dst, w):
    """La funda es verde sobre fondo gris: basta con separar por saturacion."""
    img = cv2.imread(str(src))
    sat = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)[..., 1]
    a = cv2.morphologyEx((sat > 95).astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    cs, _ = cv2.findContours(a, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    a = cv2.drawContours(np.zeros_like(a), [cv2.convexHull(max(cs, key=cv2.contourArea))], -1, 255, -1)
    a = cv2.GaussianBlur(cv2.erode(a, np.ones((9, 9), np.uint8)), (0, 0), 2)
    ys, xs = np.where(a > 8)
    out = np.dstack([img, a])[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    cv2.imwrite(str(dst), fit(out, w), [cv2.IMWRITE_PNG_COMPRESSION, 9])


if (A / "funda-yoshi.png").exists():
    case(A / "funda-yoshi.png", A / "yoshi-case.png", 640)


def train(m, w, h):
    body = np.array([[.35, .52], [.42, .34], [.5, .27], [.6, .27], [.93, .46], [.93, .56], [.6, .66], [.4, .62]])
    cv2.fillPoly(m, [(body * [w, h]).astype(np.int32)], cv2.GC_FGD)


if (R / "ferro.jpg").exists():
    big = cv2.resize(cv2.imread(str(R / "ferro.jpg")), None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    tmp = R / "scripts" / ".cache" / "ferro-x3.png"
    cv2.imwrite(str(tmp), big)
    cutout(tmp, A / "ferro.png", (.3, .23, .95, .74), 640, train)
    # Limpia el cielo y el monte que quedan por encima del techo
    t = cv2.imread(str(A / "ferro.png"), cv2.IMREAD_UNCHANGED)
    roof = [(0, 0), (245, 0), (300, 22), (350, 48), (420, 80), (500, 117), (525, 126), (570, 137), (640, 156), (640, 0)]
    keep = cv2.fillPoly(np.full(t.shape[:2], 255, np.uint8), [np.array(roof[1:], np.int32)], 0)
    t[..., 3] = np.minimum(t[..., 3], cv2.GaussianBlur(keep, (0, 0), 1))
    cv2.imwrite(str(A / "ferro.png"), t, [cv2.IMWRITE_PNG_COMPRESSION, 9])

# Icono PWA provisional: un asterisco sobre negro
(R / "public").mkdir(exist_ok=True)
for s in (180, 192, 512):
    k = 4
    ic = np.zeros((s * k, s * k, 3), np.uint8)
    c = s * k / 2
    for i in range(3):
        d = np.array([np.cos(np.pi / 2 + i * np.pi / 3), np.sin(np.pi / 2 + i * np.pi / 3)]) * s * k * .23
        cv2.line(ic, tuple(int(v) for v in c - d), tuple(int(v) for v in c + d), (89, 111, 255), int(s * k * .055), cv2.LINE_AA)
    cv2.imwrite(str(R / "public" / f"icon-{s}.png"), cv2.resize(ic, (s, s), interpolation=cv2.INTER_AREA))
