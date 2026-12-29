"""Ramo 360º: geometría pétalo a pétalo + texturas recortadas de las fotos reales + luz horneada.

Lee   references/ramo-1.jpeg (cenital), ramo-2.jpeg (frontal) y lazo.jpeg
Genera assets/ramo360.bin (malla) y assets/ramo360.webp (atlas de texturas)

El móvil solo tiene que girar la malla: sombras, luz de cielo y color rebotado ya vienen calculados por vértice.
Sin mano, sin pegatina de la floristería. Uso: python scripts/prepare_ramo.py [--rapido]
"""
import struct, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
REF, OUT = ROOT / 'references', ROOT / 'assets'
RAPIDO = '--rapido' in sys.argv
rng = np.random.default_rng(20)
R = lambda a, b: float(rng.uniform(a, b))
PI, TAU = np.pi, np.pi * 2
D = PI / 180


def leer(n): return cv2.cvtColor(cv2.imread(str(REF / n)), cv2.COLOR_BGR2RGB).astype(np.float32) / 255


F1, F2, LZ = leer('ramo-1.jpeg'), leer('ramo-2.jpeg'), leer('lazo.jpeg')
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


# ------------------------------------------------------------------ texturas
def muestrea(img, x, y): return cv2.remap(img, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT).clip(0, 1)


def perfil(v, punta=0.6, pie=0.35):
    """Media anchura de un pétalo a lo largo de su eje (0 = base, 1 = punta)."""
    a = pie + (1 - pie) * suave(0, punta, v)
    return a * np.sqrt(np.clip(1 - np.clip((v - punta) / (1 - punta), 0, 1) ** 2.8, 0, 1))


def petalo(img, base, tip, hw, esc, off, w=64, h=192, curva=0.0, dentro=0.86, **k):
    """Endereza un pétalo de la foto: columnas = ancho, filas = de la punta (arriba) a la base (abajo)."""
    b, t = (np.array(p, float) / esc + off for p in (base, tip)); hw = hw / esc
    ax = t - b; n = np.array([-ax[1], ax[0]]) / np.hypot(*ax)
    v = 1 - (np.arange(h) + .5)[:, None] / h * np.ones((1, w)); u = ((np.arange(w) + .5) / w * 2 - 1)[None] * np.ones((h, 1))
    v2 = 0.03 + 0.94 * v; o = u * hw * perfil(v2, **k) * dentro + curva * hw * np.sin(v2 * PI)
    return muestrea(img, b[0] + ax[0] * v2 + n[0] * o, b[1] + ax[1] * v2 + n[1] * o)


def disco(img, c, rx, ry, esc, off, a0, a1, s=192):
    """Centro de flor sin perspectiva. Solo usa el sector limpio a0..a1 (grados) y lo refleja en el resto."""
    y, x = np.mgrid[0:s, 0:s]; x = (x + .5) / s * 2 - 1; y = (y + .5) / s * 2 - 1
    r = np.minimum(np.hypot(x, y), 1); a = np.degrees(np.arctan2(y, x)) % 360; n = max(1, round(360 / (2 * (a1 - a0)))) * 2
    q = 360 / n; k = np.floor(a / q); f = a - k * q; f = np.where(k % 2 == 1, q - f, f)
    g = np.radians(a0 + f * (a1 - a0) / q); cx, cy = c[0] / esc + off[0], c[1] / esc + off[1]
    return muestrea(img, cx + np.cos(g) * r * rx / esc, cy + np.sin(g) * r * ry / esc)


def ruido(h, w, ex, ey, s=0):
    q = np.random.default_rng(s).normal(size=(h, w)).astype(np.float32); q = cv2.GaussianBlur(q, (0, 0), sigmaX=ex, sigmaY=ey, borderType=cv2.BORDER_REFLECT)
    return q / q.std()


def iguala(t, fuerza=0.6):
    """Quita la sombra que traía la foto: la luz la pone el horneado."""
    l = t.mean(-1, keepdims=True); b = cv2.GaussianBlur(l, (0, 0), 22)[..., None]
    return (t * (1 + (np.quantile(l, .62) / np.maximum(b, .05) - 1) * fuerza)).clip(0, 1)


def degradado(h, w, *c):
    q = np.linspace(0, 1, h); xs = np.linspace(0, 1, len(c)); c = np.array(c, np.float32) / 255
    return np.repeat(np.stack([np.interp(q, xs, c[:, i]) for i in range(3)], -1)[:, None], w, 1).astype(np.float32)


Z1, Z2, Z3, Z4 = (4, np.array([370, 940])), (3, np.array([0, 900])), (2.5, np.array([800, 570])), (2.5, np.array([290, 520]))
TEX = {}
ger = [((880, 500), (893, 128), 108), ((510, 790), (85, 592), 88), ((520, 730), (318, 452), 84), ((560, 1090), (140, 1125), 96), ((600, 1200), (318, 1340), 80), ((1060, 640), (1330, 330), 66)]
for i, (b, t, w) in enumerate(ger): TEX[f'ger{i}'] = iguala(petalo(F2, b, t, w, *Z1), .75)
for i, (b, t, w) in enumerate(ger[:4]):
    l = TEX[f'ger{i}'].mean(-1, keepdims=True); l = (l / l.mean() - 1) * .55 + 1
    TEX[f'bla{i}'] = (l * degradado(192, 64, (253, 252, 246), (252, 249, 236), (240, 226, 178))).clip(0, 1)
mar = [((470, 555), (290, 278), 42), ((395, 742), (25, 822), 44), ((415, 612), (42, 522), 38), ((935, 610), (698, 632), 46), ((1072, 425), (966, 130), 42), ((672, 1245), (602, 1535), 50), ((605, 1158), (302, 1222), 38), ((980, 455), (735, 160), 40)]
for i, (b, t, w) in enumerate(mar): TEX[f'mar{i}'] = iguala(petalo(F2, b, t, w, *Z2, w=48, h=160, punta=.7), .6)
TEX['cger'] = disco(F2, (922, 925), 300, 240, *Z1, 150, 270, 256)
TEX['cmar0'] = disco(F2, (1050, 535), 96, 94, *Z2, 150, 300, 128)
TEX['cmar1'] = disco(F2, (712, 1100), 102, 108, *Z2, 80, 290, 128)
TEX['cbla'] = disco(F1, (1020, 580), 66, 100, *Z3, -70, 70, 128)
cap = [((688, 735), (490, 66), 118, -.14), ((905, 712), (1032, 178), 128, 0), ((1130, 1190), (1592, 780), 138, 0), ((600, 1130), (362, 735), 128, 0), ((470, 1100), (90, 425), 128, 0)]
for i, (b, t, w, c) in enumerate(cap): TEX[f'cap{i}'] = petalo(F2, b, t, w, *Z4, w=160, h=256, curva=c, dentro=.84, punta=.5, pie=.4)
TEX['cap4'] = TEX['cap2'][:, ::-1]                                  # el otro naranja está medio tapado en la foto
TEX['hoja0'] = petalo(F2, (920, 950), (1312, 778), 46, *Z4, w=64, h=192, punta=.5)
TEX['hoja1'] = petalo(F2, (815, 1040), (650, 852), 44, *Z4, w=64, h=192, punta=.5)
TEX['euc0'] = petalo(F2, (1215, 1264), (876, 1350), 68, *Z2, w=96, h=128, punta=.5, pie=.5)
TEX['euc1'] = petalo(F2, (1182, 1232), (1168, 950), 56, *Z2, w=96, h=128, punta=.5, pie=.5)
TEX['pist'] = petalo(F1, (1452, 958), (1545, 838), 34, *Z3, w=48, h=96, punta=.5)
# Rosa y clavel: color medido en las fotos y nervadura fina en abanico
v, u = np.mgrid[0:256, 0:256] / 255; u = u * 2 - 1
nerv = ruido(256, 512, 1.1, 40, 3)[:, :256]; nerv = cv2.remap(nerv, ((u / (0.55 + 0.45 * (1 - v)) * .5 + .5) * 255 % 255).astype(np.float32), (v * 255).astype(np.float32), 1)
rosa = degradado(256, 256, (240, 242, 196), (246, 244, 184), (247, 240, 158), (243, 226, 118)); borde = np.exp(-v * 26) + .5 * np.exp(-(1 - abs(u)) * 14)
TEX['rosa'] = (rosa * (1 + .008 * nerv + .02 * ruido(256, 256, 18, 18, 5))[..., None] * (1 - borde[..., None] * np.array([.06, .015, .16]))).clip(0, 1).astype(np.float32)
TEX['clavel'] = (degradado(160, 256, (255, 253, 247), (253, 251, 242), (247, 243, 222), (232, 232, 186)) * (1 + .010 * ruido(160, 256, 1.3, 30, 8))[..., None]).clip(0, 1).astype(np.float32)
# Papel: 0 = borde rosa, el resto rosa palo mate
pap = np.zeros((128, 256, 3), np.float32); x = np.arange(256) / 256 * .42
pap[:] = np.array([226, 190, 194], np.float32) / 255
m = (1 - suave(.056, .062, x))[None, :, None]; pap = pap * (1 - m) + np.array([221, 138, 168], np.float32) / 255 * m
TEX['papel'] = (pap * (1 + .008 * ruido(128, 256, 1.2, 1.2, 9) + .012 * ruido(128, 256, 14, 14, 10))[..., None]).clip(0, 1).astype(np.float32)
# Cinta: la cara estampada del lazo izquierdo, estirada columna a columna
xs = np.linspace(112, 660, 384); arr = np.interp(xs, [100, 170, 240, 400, 520, 610, 690], [885, 805, 772, 745, 768, 818, 885]); aba = np.interp(xs, [100, 200, 350, 540, 620, 690], [1035, 1004, 1008, 1045, 1020, 950])
q = (np.arange(128) + .5)[:, None] / 128
TEX['cinta'] = iguala(muestrea(LZ, np.repeat(xs[None], 128, 0), arr[None] + 8 + (aba - arr - 14)[None] * q), .5)
TEX['cinta'] = (TEX['cinta'] * 1.02).clip(0, 1)
TEX['tallo'] = (degradado(256, 64, (92, 138, 42), (58, 112, 32), (70, 128, 38), (128, 162, 74)) * (1 + .07 * ruido(256, 64, 1, 40, 12) + .05 * ruido(256, 64, 9, 5, 13))[..., None]).clip(0, 1).astype(np.float32)
TEX['rafia'] = (degradado(64, 64, (238, 220, 164), (222, 198, 134)) * (1 + .07 * ruido(64, 64, .9, 30, 14))[..., None]).clip(0, 1).astype(np.float32)
TEX['negro'] = degradado(16, 16, (26, 40, 18), (18, 30, 12))


def atlas(W=2048, pad=8):
    uv, x, y, alto, sitio = {}, 0, 0, 0, []
    for n, t in sorted(TEX.items(), key=lambda q: -q[1].shape[0]):
        h, w = t.shape[:2]
        if x + w + 2 * pad > W: x, y, alto = 0, y + alto, 0
        sitio.append((n, x, y)); x += w + 2 * pad; alto = max(alto, h + 2 * pad)
    H = 1 << int(np.ceil(np.log2(y + alto))); im = np.zeros((H, W, 3), np.float32)
    for n, x, y in sitio:
        t = TEX[n]; h, w = t.shape[:2]; im[y:y + h + 2 * pad, x:x + w + 2 * pad] = cv2.copyMakeBorder(t, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
        uv[n] = ((x + pad + .5) / W, (y + pad + .5) / H, (w - 1) / W, (h - 1) / H)
    return im, uv


ATLAS, UV = atlas()

# ------------------------------------------------------------------ malla
M = dict(p=[], n=[], t=[], c=[], g=[], tr=[], i=[]); NV = 0; FLOR = []  # FLOR: tramos de pétalos claros, donde la luz se difunde por dentro


def parche(P, tex, *, u=None, v=None, tinte=1.0, brillo=0.0, trans=.5, cierra=False):
    """P: rejilla (filas, columnas, 3). Fila 0 = base, última = punta."""
    global NV
    r, c = P.shape[:2]
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0)
    if cierra: du[:, 0] = du[:, -1] = (P[:, 1] - P[:, -2]) / 2
    N = unit(np.cross(dv, du))
    if u is None: u = np.repeat(np.linspace(0, 1, c)[None], r, 0)
    if v is None: v = np.repeat(np.linspace(1, 0, r)[:, None], c, 1)
    a = UV[tex]; M['p'].append(P.reshape(-1, 3)); M['n'].append(N.reshape(-1, 3))
    M['t'].append(np.stack([a[0] + np.clip(u, 0, 1) * a[2], a[1] + np.clip(v, 0, 1) * a[3]], -1).reshape(-1, 2))
    k = r * c; M['c'].append(np.broadcast_to(np.asarray(tinte, float), (k, 3)) if np.ndim(tinte) < 2 else tinte.reshape(k, 3))
    M['g'].append(np.full(k, brillo)); M['tr'].append(np.full(k, trans))
    q = (np.arange(r - 1)[:, None] * c + np.arange(c - 1)[None]).ravel() + NV
    M['i'].append(np.stack([q, q + 1, q + c, q + 1, q + c + 1, q + c], -1).reshape(-1, 3)); NV += k


def base(n, giro=0.0):
    """Ejes de una flor cuya cara mira hacia n."""
    n = unit(np.asarray(n, float)); a = unit(np.cross([0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0], n)); b = np.cross(n, a)
    c, s = np.cos(giro), np.sin(giro); return np.stack([a * c + b * s, b * c - a * s, n])


def lamina(O, B, ang, r0, largo, hw, a0, a1, *, z0=0., cuenco=.3, tuerce=0., lado=0., nu=4, nv=7, punta=.6, ancho=.35, onda=0., fin=.16, **k):
    """Pétalo: sale de radio r0 en la dirección ang; se eleva a0 al nacer y a1 en la punta (radianes)."""
    v = np.linspace(0, 1, nv); v = 1 - (1 - v) ** 1.45; a = a0 + (a1 - a0) * v ** 1.3; ds = largo * np.diff(v)
    am = (a[1:] + a[:-1]) / 2; rr = r0 + np.r_[0, np.cumsum(np.cos(am) * ds)]; zz = z0 + np.r_[0, np.cumsum(np.sin(am) * ds)]
    u = np.linspace(-1, 1, nu); w = hw * np.maximum(perfil(v, punta, ancho), fin)
    X = u[None] * w[:, None] + (lado * v ** 2 * largo)[:, None]; alza = cuenco * (u[None] ** 2) * w[:, None] + tuerce * u[None] * w[:, None] * v[:, None] + onda * np.sin(u[None] * 3 + v[:, None] * 5) * w[:, None]
    ra = rr[:, None] - alza * np.sin(a)[:, None]; za = zz[:, None] + alza * np.cos(a)[:, None]
    c, s = np.cos(ang), np.sin(ang); L = np.stack([ra * c - X * s, ra * s + X * c, za], -1)
    return O + L @ B


def cupula(O, B, r, alto, tex, z0=0., nr=7, na=20, hunde=0., **k):
    q = np.linspace(0, 1, nr)[:, None]; a = np.linspace(0, TAU, na + 1)[None]
    z = z0 + alto * (1 - q ** 2) - hunde * np.exp(-(q / .35) ** 2)
    P = O + np.stack([q * r * np.cos(a), q * r * np.sin(a), np.broadcast_to(z, (nr, na + 1))], -1) @ B
    parche(P[::-1], tex, u=(.5 + .5 * q * np.cos(a))[::-1], v=(.5 + .5 * q * np.sin(a))[::-1], cierra=True, **k)


def tubo(C, r, tex, lados=8, **k):
    C = np.asarray(C, float); T = unit(np.gradient(C, axis=0)); a = unit(np.cross(T, [0.31, .2, .93])); b = np.cross(T, a)
    t = np.linspace(0, TAU, lados + 1); r = np.broadcast_to(r, len(C))[:, None, None]
    parche(C[:, None] + r * (a[:, None] * np.cos(t)[None, :, None] + b[:, None] * np.sin(t)[None, :, None]), tex, cierra=True, **k)


# ---- flores
def margarita(O, n, s=1., ab=0.):
    B = base(n, R(0, TAU)); ton = np.array([1.10, .91, 1.01]) * R(.95, 1.06)
    for capa, (N, L, a0, a1) in enumerate([(17, .178, 24, -14), (15, .160, 40, 4)]):
        for i in range(N):
            if rng.random() < .03: continue
            P = lamina(O, B, (i + .5 * capa + R(-.2, .2)) / N * TAU, .036 * s, L * s * R(.88, 1.08), .0255 * s * R(.88, 1.12), (a0 + ab + R(-9, 9)) * D, (a1 + ab + R(-16, 13)) * D,
                       cuenco=R(.15, .6), tuerce=R(-.35, .35), lado=R(-.09, .09), nu=4, nv=7, punta=.74, ancho=.42, fin=.42)
            parche(P, f'mar{rng.integers(8)}', tinte=ton * R(.94, 1.06), trans=.62)
    cupula(O, B, .052 * s, .026 * s, f'cmar{rng.integers(2)}', z0=.014, tinte=2.5, trans=.6)
    tubo([O - B[2] * .02 * s, O - B[2] * .2], .012, 'tallo', 6, trans=.1)


def gerbera(O, n, s=1., blanca=False):
    B = base(n, R(0, TAU)); T, K = ('bla', 4) if blanca else ('ger', 6)
    capas = [(25, .215, .037, 6, -14, 0), (24, .200, .035, 17, -3, .008), (22, .165, .029, 28, 8, .015), (24, .115, .019, 38, 18, .02)] if not blanca else \
        [(26, .215, .031, 4, -16, 0), (26, .205, .030, 14, -6, .008), (26, .185, .028, 24, 4, .015), (26, .160, .025, 34, 13, .02), (26, .130, .021, 44, 22, .025), (24, .095, .017, 54, 32, .028)]
    for c, (N, L, hw, a0, a1, z) in enumerate(capas):
        for i in range(N):
            P = lamina(O, B, (i + .5 * c + R(-.16, .16)) / N * TAU, .062 * s, L * s * R(.92, 1.06), hw * s * R(.92, 1.08), (a0 + R(-5, 5)) * D, (a1 + R(-9, 9)) * D, z0=z * s,
                       cuenco=R(.25, .6), tuerce=R(-.2, .2), lado=R(-.05, .05), nu=5, nv=8, punta=.62, ancho=.4)
            parche(P, f'{T}{rng.integers(K)}', tinte=(np.array([1.06, 1.05, 1.0]) if blanca else np.array([1.05, .74, .87])) * R(.96, 1.04), trans=.62 if blanca else .55)
    for f in range(4):  # corona de flósculos
        N = 34 - f * 2
        for i in range(N):
            P = lamina(O, B, (i + .5 * f + R(-.3, .3)) / N * TAU, (.082 - f * .011) * s, (.046 - f * .006) * s * R(.8, 1.2), .0075 * s, (58 + f * 6 + R(-10, 10)) * D, (22 + f * 12 + R(-14, 14)) * D, z0=(.016 + f * .002) * s, nu=3, nv=4)
            parche(P, f'{T}{rng.integers(K)}', tinte=1.05 if blanca else np.array([1.05, .74, .88]), trans=.5)
    cupula(O, B, .088 * s if not blanca else .05 * s, .02 * s, 'cger' if not blanca else 'cbla', z0=.014 * s, hunde=.012 * s, nr=9, na=28, trans=.4, tinte=1.5)
    tubo([O - B[2] * .01, O - B[2] * .25], .02, 'tallo', 7, trans=.1)


def clavel(O, n, s=1.):
    B = base(n, R(0, TAU)); N = 62
    for i in range(N):
        q = (i + .5) / N; po = 8 * D + 96 * D * q ** .62; az = i * 2.39996 + R(-.2, .2); L = (.165 + .03 * q) * s * R(.92, 1.08); hw = (.062 + .036 * q) * s * R(.9, 1.15)
        nu, nv = 15, 6; u = np.linspace(-1, 1, nu)[None]; v = np.linspace(0, 1, nv)[:, None]; f = R(0, TAU); g = R(0, TAU)
        ab = u * (.12 + .88 * v ** .8) * hw
        lar = L * v * (1 - .16 * u ** 2 + v ** 3 * (.035 * np.sign(np.sin(u * 23 + f)) * abs(np.sin(u * 23 + f)) ** .5 + .05 * np.sin(u * 5 + g)))
        riza = v ** 2.2 * s * (.026 * np.sin(u * 7.5 + f) + .012 * np.sin(u * 15 + g)); cae = v ** 3 * R(-.01, .05) * s
        d = np.array([np.sin(po) * np.cos(az), np.sin(po) * np.sin(az), np.cos(po)]); tg = np.array([-np.sin(az), np.cos(az), 0]); e = np.cross(d, tg)
        gi = R(-.7, .7); tg, e = tg * np.cos(gi) + e * np.sin(gi), e * np.cos(gi) - tg * np.sin(gi)
        P = O + (d * lar[..., None] + tg * ab[..., None] + e * (riza + cae)[..., None] - np.array([0, 0, .055 * s])) @ B
        parche(P, 'clavel', tinte=np.array([1.42, 1.40, 1.33]) * R(.95, 1.03), trans=.95)
    tubo([O - B[2] * .05 * s, O - B[2] * .1 * s, O - B[2] * .25], [.05 * s, .034 * s, .016], 'tallo', 8, trans=.1)


def rosa_(O, n, s=1.):
    B = base(n, .6); N = 27
    for i in range(N):
        q = i / (N - 1); az = i * 2.39996 + R(-.15, .15); nu, nv = 17, 12
        u = np.linspace(-1, 1, nu)[None]; v = np.linspace(0, 1, nv)[:, None]
        rad = (.018 + .138 * q ** .85) * s; H = (.265 + .05 * np.sin(q * PI * .8) - .03 * q) * s; am = (1.95 - 1.12 * q ** .6) * R(.92, 1.06)
        ab = suave(.55, 1, q)                                       # los de fuera se abren y vuelven el labio
        top = 1 - (.10 + .22 * q) * abs(u) ** 2.6 + .025 * np.sin(u * 6 + i) + .02 * np.sin(u * 13 + 2 * i)
        vv = v * top; rho = rad * (.30 + .85 * suave(0, .62, vv) - .10 * (1 - ab) * suave(.6, 1, vv)) + s * ab * (.060 * suave(.55, 1.02, vv) ** 1.6 + .022 * q * vv)
        labio = suave(.80, 1.02, vv) * (.25 + .75 * q); rho = rho + labio * .024 * s; z = H * vv - labio * (.012 + .055 * ab) * s - .13 * s
        rho = rho + s * .007 * np.sin(u * 4 + i * 1.7) * vv; a = az + u * am * (.62 + .38 * vv ** .5) + .05 * (1 - vv)
        P = O + np.stack([rho * np.cos(a), rho * np.sin(a), np.broadcast_to(z, rho.shape)], -1) @ B
        parche(P, 'rosa', v=1 - v * np.ones_like(u), tinte=np.array([1.12, 1.10, .98 - .12 * (1 - q)]) * R(.98, 1.02), trans=.75)
    for i in range(5):
        parche(lamina(O - B[2] * .1 * s, B, i / 5 * TAU, .02, .16 * s, .03 * s, -10 * D, -35 * D, nv=6), 'hoja1', trans=.3)
    tubo([O - B[2] * .1 * s, O - B[2] * .35], .022, 'tallo', 7, trans=.1)


def capullo(A, Z, r, tex, com=0.05):
    """De A (nacimiento) a Z (punta), con las tres costillas de un lirio."""
    A, Z = np.array(A, float), np.array(Z, float); ax = Z - A; e = base(ax, R(0, 1)); nv, nu = 20, 24
    v = np.linspace(0, 1, nv); C = A + ax * v[:, None] + e[0] * (com * np.sin(v * PI))[:, None]
    rr = r * np.clip(np.sin(np.clip(v, 0, 1) ** .82 * PI * .955 + .10), .02, 1) ** .72; rr[-1] = r * .03
    t = np.linspace(0, TAU, nu + 1); cos = 1 - .11 * abs(np.cos(1.5 * t)) ** 6
    P = C[:, None] + (rr[:, None] * cos[None])[..., None] * (e[0] * np.cos(t)[:, None] + e[1] * np.sin(t)[:, None])[None]
    f = abs(((t / TAU * 2) % 2) - 1)
    parche(P, tex, u=np.repeat((.06 + .88 * f)[None], nv, 0), tinte=1.38 if tex in ('cap2', 'cap4') else 1.12, brillo=.5, trans=.3, cierra=True)


def hoja(A, dirr, largo, hw, tex, cae=.5, brillo=.4, nv=8, tinte=1., punta=.5, arriba=(0, 1, 0), ancho=.35):
    d = unit(np.array(dirr, float)); lado = unit(np.cross(d, arriba) + 1e-6); up = np.cross(lado, d); v = 1 - (1 - np.linspace(0, 1, nv)) ** 1.4; u = np.linspace(-1, 1, 5)
    w = hw * np.maximum(perfil(v, punta, ancho), .02); C = np.array(A) + d * (v * largo)[:, None] - up * (cae * largo * v ** 2)[:, None]
    P = C[:, None] + lado * (u[None] * w[:, None])[..., None] + up * (.35 * abs(u)[None] ** 1.4 * w[:, None])[..., None]
    parche(P, tex, brillo=brillo, trans=.35, tinte=tinte, v=np.repeat(1 - v[:, None], 5, 1))


# ---- composición: coordenadas de la foto cenital → cúpula del ramo (la gerbera rosa queda de frente)
def lugar(x, y, alza=0.):
    a, b = (x - 800) / 650, (y - 1000) / 650; p = np.array([b, -a]); q = np.hypot(*p); d = p / max(q, 1e-6); q2 = min(q, 1.02)
    t = 57 * D * q2; n = np.array([d[0] * np.sin(t), np.cos(t), d[1] * np.sin(t)])
    return np.array([d[0] * q2 * .87, .36 * (1 - q2 ** 2) - .05, d[1] * q2 * .87]) + n * alza, n


def difusa(f, *a):
    n0 = NV; f(*a); FLOR.append((n0, NV, .70 if f is clavel else .50))


gerbera(*lugar(318, 1015, .09), 1.12)
difusa(gerbera, *lugar(1235, 785, .08), 1.10, True)
difusa(rosa_, *lugar(1035, 1045, .17), 1.28)
for x, y, s in [(682, 548, 1.0), (830, 1395, .98)]: difusa(clavel, *lugar(x, y, .08), s * 1.12)
MAR = [(505, 625), (372, 760), (930, 545), (884, 690), (1022, 688), (930, 830), (660, 1215), (535, 1250), (612, 1405), (430, 1345), (1195, 1262), (1362, 1140), (1030, 1365), (992, 1478),
       (1165, 1490), (1262, 1390), (1250, 1050), (815, 1585), (930, 1640), (285, 640), (395, 580), (1090, 480), (480, 1470), (1330, 1300), (1070, 1610), (800, 420), (1180, 560), (560, 455), (690, 1530), (225, 790), (250, 1290), (1430, 930), (760, 690), (770, 1210), (1130, 900), (1400, 760), (1420, 1290), (340, 1440), (860, 320), (960, 1230)]
for k, (x, y) in enumerate(MAR): margarita(*lugar(x, y, R(-.02, .035)), R(1.08, 1.24), R(-6, 6))

# Lirio: seis capullos que nacen del mismo tallo, por encima de todo
L0, _ = lugar(645, 965, -.05)
for (x, y), (x2, y2), lar, r, tx in [((592, 885), (468, 622), .47, .078, 'cap4'), ((702, 868), (850, 655), .42, .068, 'cap1'), ((492, 905), (298, 806), .40, .062, 'cap0'), ((565, 962), (436, 958), .30, .060, 'cap3'), ((625, 1098), (398, 1216), .43, .078, 'cap2'), ((690, 940), (700, 800), .36, .056, 'cap0')]:
    a, b = lugar(x, y, .13)[0], lugar(x2, y2, .13)[0]; h = (b - a) * [1, 0, 1]; h *= min(1, lar * .60 / max(np.hypot(h[0], h[2]), 1e-6)); a = L0 + (a - L0) * [.55, 1, .55]; a[1] = .42 + R(-.03, .03)
    z = a + h + [0, np.sqrt(max(lar ** 2 - (h ** 2).sum(), .02)), 0]
    capullo(a, z, r, tx, R(-.03, .03)); m = (L0 + a) / 2 + [0, -.03, 0]; tubo([L0, m, a, a + (z - a) * .03], [.02, .018, .019, .02], 'tallo', 8, brillo=.3, trans=.15)
for i in range(13):
    a = i * 2.4; d = [np.cos(a), R(.45, 1.3), np.sin(a)]
    hoja(L0 + [0, R(.05, .17), 0], d, R(.24, .34), R(.034, .046), f'hoja{i % 2}', R(.3, .7), tinte=R(1.0, 1.25))

# Eucalipto: ramitas con hojas redondas enfrentadas, alrededor de la gerbera rosa y en el borde
for x, y, g in [(255, 1200, .5), (170, 1090, -.5), (185, 900, .5), (330, 1480, -.3), (1330, 1440, .3), (1450, 800, .4), (780, 1680, .3), (560, 360, -.3)]:
    O, n = lugar(x, y, -.09); fuera = unit(n * [1, .15, 1]); tg = np.array([-fuera[2], 0, fuera[0]]); eje = unit(fuera * .8 + n * .12 + tg * g); L = .24
    tubo([O - eje * .15, O, O + eje * L * .5, O + eje * L], [.007, .006, .005, .003], 'tallo', 5)
    for j in range(3):
        p = O + eje * L * (.1 + j / 2.4)
        for sg in (-1, 1):
            d = unit(np.cross(eje, n) * sg * R(.8, 1.1) + eje * R(.25, .6) + n * R(.1, .5)); hoja(p, d, (.175 - .022 * j) * R(.85, 1.12), (.082 - .010 * j) * R(.9, 1.1), f'euc{rng.integers(2)}', R(-.1, .35), .12, 7, 1.04, .5, n, .5)
# Pistacia: hojitas claras asomando junto a la gerbera blanca
for x, y in [(1440, 900), (1400, 720), (330, 1390), (1010, 380), (1330, 1500)]:
    O, n = lugar(x, y, -.03); eje = unit(n * [1, .25, 1] + rng.normal(size=3) * .2); tubo([O - eje * .1, O + eje * .3], .004, 'tallo', 4)
    for j in range(5):
        for sg in (-1, 1): hoja(O + eje * (.05 + .055 * j), unit(np.cross(eje, n) * sg + eje * .7 + n * .2), R(.08, .105), .021, 'pist', .15, .2, 5, 1.05, .5, n)
# Follaje oscuro que rellena por debajo
for i in range(210):
    q = np.sqrt(R(0, 1)); a = R(0, TAU); O, n = lugar(800 + 640 * q * np.cos(a), 1000 + 640 * q * np.sin(a), R(-.16, -.02)); hoja(O, unit(rng.normal(size=3) * .7 + n * R(.2, 1)), R(.13, .24), R(.022, .04), f'hoja{i % 2}', R(0, .6), .25, 5, R(1.0, 1.7))
q = np.linspace(.001, 1, 12)[:, None]; a = np.linspace(0, TAU, 37)[None]
parche(np.stack([q * .84 * np.cos(a), .10 - .34 * q ** 2 + 0 * a, q * .84 * np.sin(a)], -1), 'negro', trans=0)


# ---- envoltorio: hojas cuadradas de papel, con la esquina hacia arriba, enrolladas en cono
YT = -1.16


def cono(s): s = np.maximum(s, 0); return .085 + .50 * s + .13 * s ** 2, YT + .87 * s - .085 * s ** 2


pliegues = lambda t, f: sum(k * (1 - 2 * abs(np.sin(m * t + g))) for (m, k), g in zip([(3, .55), (5, .32), (8, .22)], f))
HOJAS = [(-28, 1.66, 5), (37, 1.60, -7), (92, 1.70, 4), (150, 1.62, -4), (205, 1.68, 7), (262, 1.63, -5), (318, 1.58, 3)]
for i, (cen, C, des) in enumerate(HOJAS):
    nu, nv = 53, 30; k = .60; am = 62 * D; dl = np.linspace(-am, am, nu); de = des * D
    fase = [R(0, TAU) for _ in range(3)]; ls = C / np.maximum(np.cos(dl - de) + abs(np.sin(dl - de)), .1); ls = np.minimum(ls, 1.62)
    v = np.linspace(0, 1, nv)[:, None]; s = v ** .9 * ls[None]; th = cen * D + dl[None] / k
    rho, y = cono(s); am1 = .17 * np.exp(-s * 2.1) + .012 + .02 * suave(1.0, 1.6, s)
    rho = rho * (1 + am1 * pliegues(th, fase)) + .006 + .011 * ((i * 3) % 7) * suave(0, .5, s) + .02 * suave(.6, 1., abs(dl) / am)[None] * suave(.2, .9, s)
    punta = suave(1.22, 1.66, s); y = y - punta * R(-.02, .07) + .02 * np.sin(dl * 3 + i)[None] * suave(.7, 1.4, s); rho = rho + punta * R(0, .05)
    P = np.stack([rho * np.sin(th), y, rho * np.cos(th)], -1)
    bor = (C - s * (np.cos(dl - de) + abs(np.sin(dl - de)))) / np.sqrt(2); lad = s * np.sin(np.maximum(am - abs(dl), 0)) + .4 * suave(1.05, .7, s)
    parche(P, 'papel', u=np.minimum(bor, lad + .004) / .42, v=np.clip(s / 1.7, 0, 1), tinte=np.array([1.05, .99, .99]), brillo=.10, trans=.80)
# Faldón de papel por debajo del nudo
th = np.linspace(0, TAU, 73)[None]; v = np.linspace(0, 1, 6)[:, None]
rh = .083 + .05 * v ** 1.4 * (1 + .5 * np.sin(th * 7) + .3 * np.sin(th * 12 + 1)); parche(np.stack([rh * np.sin(th), YT - .10 * v * (1 + .3 * np.sin(th * 4)), rh * np.cos(th)], -1)[::-1], 'papel', u=.6 * np.ones((6, 73)), trans=.6, cierra=True)

# ---- tallos
for i in range(19):
    a = i * 2.39996; q = np.sqrt((i + .5) / 19); p0 = np.array([np.cos(a) * q * .058, YT + .05, np.sin(a) * q * .058]); d = np.array([np.cos(a) * q * .30, -1, np.sin(a) * q * .30]) + rng.normal(size=3) * .035
    L = R(.52, .66); r = [.013, .018, .022, .016][i % 4]; C = p0 + d * (np.linspace(0, 1, 7) * L)[:, None]; C += np.outer(np.sin(np.linspace(0, PI, 7)), rng.normal(size=3) * .008)
    col = 1.7 * [np.array([.95, 1., .9]), np.array([.72, .85, .7]), np.array([1.35, 1.2, 1.1]), np.array([1.1, .85, .7])][i % 4]
    tubo(C, r, 'tallo', 8, brillo=.35, trans=.1, tinte=col)
    e = base(d); t = np.linspace(0, TAU, 9); K = C[-1] + r * (e[0] * np.cos(t)[:, None] + e[1] * np.sin(t)[:, None]); parche(np.stack([np.repeat(C[-1][None], 9, 0), K]), 'tallo', v=np.zeros((2, 9)), tinte=np.array([1.7, 1.45, 2.0]), trans=.1)

# ---- lazo crema estampado, rafia y colas (mira al frente)
K0 = np.array([0, YT - .005, .125]); an = .088


def cinta(C, W, u0=0., u1=1., n=7, comba=.0):
    """Tira con centro C (n,3) y dirección de anchura W."""
    q = np.linspace(-1, 1, n); W = unit(np.asarray(W, float)); T = unit(np.gradient(C, axis=0)); N = np.cross(T, W)
    P = C[:, None] + (W[:, None] if W.ndim == 2 else W[None, None]) * q[None, :, None] * AN[:, None, None] + N[:, None] * (comba * (1 - q ** 2))[None, :, None]
    m = len(C); parche(P, 'cinta', u=np.repeat(np.linspace(u0, u1, m)[:, None], n, 1), v=np.repeat(((1 - q) / 2)[None], m, 0), tinte=np.array([1.04, 1.04, 1.14]), trans=.7)


for sg in (-1, 1):
    t = np.linspace(0, 1, 34); L = .50; x = sg * L * np.sin(t * PI) ** .85; z = .10 * np.sin(t * TAU) * (1 - .1 * sg) + .05 * np.sin(t * PI); y = -.045 * np.sin(t * PI) + sg * .012 * np.sin(t * PI)
    AN = an * (.34 + .66 * suave(0, .24, np.minimum(t, 1 - t))); C = K0 + np.stack([x, y - .02, z], -1); W = np.stack([.10 * sg * np.sin(t * PI), np.ones(34), -.52 * np.sin(t * PI) + 0 * t], -1)
    cinta(C, W, *((0, 1) if sg < 0 else (1, 0)), comba=.006)
for sg, L in ((-1, .46), (1, .40)):
    t = np.linspace(0, 1, 18); C = K0 + np.stack([sg * (.05 + .30 * L / .46 * t + .05 * np.sin(t * 4)) - sg * .04, -.03 - L * t ** 1.1, .03 + .07 * np.sin(t * 5)], -1); AN = an * (.4 + .6 * suave(0, .3, t))
    W = np.stack([.8 + 0 * t, sg * .55 + 0 * t, .45 * np.sin(t * 5 + 1)], -1); cinta(C, W, .1, .85, comba=.008)
t = np.linspace(0, TAU, 49)                                          # vuelta de rafia alrededor del papel
for k in range(5):
    y = YT + .035 - .018 * k; tubo(np.stack([(.108 + .004 * np.sin(5 * t + k)) * np.sin(t), y + .008 * np.sin(3 * t + k * 2), (.108 + .004 * np.sin(5 * t + k)) * np.cos(t)], -1), .0085, 'rafia', 6, trans=.2)
cupula(K0 + [0, 0, .0], base([0, .1, 1]), .036, .034, 'rafia', trans=.2)
for i in range(22):
    a = R(-.9, .6) + (PI if i % 3 == 0 else 0); L = R(.16, .30); d = unit(np.array([np.cos(a), np.sin(a) * .8 - .1, R(.25, .8)])); s = np.linspace(0, 1, 7)
    C = K0 + [0, 0, .03] + d * (s * L)[:, None] + np.array([0, -.07, 0]) * (s ** 2)[:, None] + np.outer(np.sin(s * 3), rng.normal(size=3) * .012); w = unit(np.cross(d, [0.2, .5, 1]))
    parche(C[:, None] + w * (np.array([-1, 0, 1])[None] * R(.003, .006))[..., None], 'rafia', trans=.4)

P, N, T, C, G, TR, I = (np.concatenate(M[k]).astype(np.float32) for k in ('p', 'n', 't', 'c', 'g', 'tr', 'i')); I = I.astype(np.uint32)
TR_, a = [], 0                                                      # tramos de menos de 65.536 vértices: índices de 2 bytes
ini = np.cumsum([0] + [len(q) for q in M['p']]); fi = np.cumsum([0] + [len(q) for q in M['i']]); k0 = 0
for k in range(1, len(ini)):
    if k == len(ini) - 1 or ini[k + 1] - ini[k0] > 65535: TR_.append((int(ini[k0]), int(fi[k0]), int(fi[k]))); k0 = k
print('vértices', len(P), 'triángulos', len(I), 'atlas', ATLAS.shape, 'caja', P.min(0).round(2), P.max(0).round(2))

# ------------------------------------------------------------------ luz horneada
ar = np.linalg.norm(np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]), axis=1); n = 900_000 if RAPIDO else 3_200_000
k = rng.choice(len(I), n, p=ar / ar.sum()); a, b = rng.random((2, n), dtype=np.float32); f = a + b > 1; a[f], b[f] = 1 - a[f], 1 - b[f]
Q = P[I[k, 0]] + a[:, None] * (P[I[k, 1]] - P[I[k, 0]]) + b[:, None] * (P[I[k, 2]] - P[I[k, 0]]); Q = np.concatenate([Q, P]).astype(np.float32)
S = 420 if RAPIDO else 760; ND = 60 if RAPIDO else 420; esc = S / 3.7; cen = (P.min(0) + P.max(0)) / 2
clave = unit(np.array([-.45, .95, .75]))                             # luz principal: arriba, algo a la izquierda y de frente


def rayo(j):
    """Luz que llega a cada vértice desde una dirección del cielo (mapa de sombras por puntos)."""
    y = 1 - 1.55 * (j + .5) / ND; r = np.sqrt(1 - y * y); g = j * 2.39996; d = np.array([r * np.cos(g), y, r * np.sin(g)], np.float32)
    cielo = .30 + .70 * suave(-.5, .9, y); sol = 3.4 * np.exp((d @ clave - 1) / .075); L = cielo * np.array([.97, .985, 1.04]) + sol * np.array([1.05, 1.0, .93])
    e = base(d).astype(np.float32); q = (Q - cen) @ e.T; ix = ((q[:, 0] * esc + S / 2).astype(np.int32).clip(0, S - 1)) + S * (q[:, 1] * esc + S / 2).astype(np.int32).clip(0, S - 1)
    z = np.full(S * S, -9, np.float32); np.maximum.at(z, ix, q[:, 2]); z = cv2.morphologyEx(z.reshape(S, S), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    c = N @ d; cara = np.where(c > 0, c, -c * TR); o = (P + N * np.sign(c)[:, None] * .006 - cen) @ e.T; vis = 0
    for dx, dy in ((-.7, -.7), (.7, -.7), (-.7, .7), (.7, .7)):
        zz = z[(o[:, 1] * esc + S / 2 + dy).astype(int).clip(0, S - 1), (o[:, 0] * esc + S / 2 + dx).astype(int).clip(0, S - 1)]; vis = vis + np.clip(1 - (zz - o[:, 2] - .010) / .012, 0, 1) / 4
    return (cara * vis)[:, None] * L, max(d[1], 0) * L


Lz = np.zeros((len(P), 3), np.float64); tot = 0
with ThreadPoolExecutor(6) as ex:
    for a, b in ex.map(rayo, range(ND)): Lz += a; tot += b
E = (Lz / tot.mean()).astype(np.float32)
# Rebotes: en los huecos entre pétalos la luz se tiñe del color de la flor en vez de volverse gris
h, w = ATLAS.shape[:2]; al = ATLAS[(T[:, 1] * h).astype(int).clip(0, h - 1), (T[:, 0] * w).astype(int).clip(0, w - 1)] ** 2.2 * C; al = al.clip(0, .92)
for a, b, k in FLOR: E[a:b] = E[a:b] * (1 - k) + np.quantile(E[a:b], .74, axis=0) * k * (1.22 if k > .6 else 1)
V = E.clip(0, 1.6); E = np.maximum(E, E / (1 - al * .82 * (1 - np.minimum(V, 1)))) + .012 * al
E = E * C
print('luz: media', E.mean().round(3), 'p5', np.quantile(E, .05).round(3), 'p95', np.quantile(E, .95).round(3))

# ------------------------------------------------------------------ archivos
esc = np.abs(P).max(); pq = np.round(P / esc * 32767).astype('<i2'); tq = np.round(T * 65535).astype('<u2')
lq = np.round(np.sqrt(E.clip(0, 4) / 4) * 255).astype('u1'); nq = np.round(N * 127).astype('i1'); gq = np.round(G * 255).astype('u1')
with open(OUT / 'ramo360.bin', 'wb') as f:
    f.write(struct.pack('<4sIIf', b'RAMO', len(P), len(TR_), esc)); f.write(np.array([[v0, (b - a) * 3] for v0, a, b in TR_], '<u4').tobytes())
    v = np.zeros(len(P), dtype=[('p', '<i2', 3), ('_', '<i2'), ('t', '<u2', 2), ('l', 'u1', 3), ('g', 'u1'), ('n', 'i1', 3), ('_2', 'u1')]); v['p'], v['t'], v['l'], v['g'], v['n'] = pq, tq, lq, gq, nq
    f.write(v.tobytes()); [f.write((I[a:b] - v0).astype('<u2').tobytes()) for v0, a, b in TR_]
im = (cv2.cvtColor(ATLAS, cv2.COLOR_RGB2BGR).clip(0, 1) * 255).round().astype(np.uint8); cv2.imwrite(str(OUT / 'ramo360.webp'), im, [cv2.IMWRITE_WEBP_QUALITY, 88])
print('ramo360.bin', (OUT / 'ramo360.bin').stat().st_size // 1024, 'KB · ramo360.webp', (OUT / 'ramo360.webp').stat().st_size // 1024, 'KB')
