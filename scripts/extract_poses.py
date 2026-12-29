"""Extrae poses y audio de ./raw_videos y los deja listos en ./assets.

    pip install mediapipe opencv-python numpy      (+ ffmpeg en el PATH)
    python scripts/extract_poses.py                # todo
    python scripts/extract_poses.py --only 2       # solo el baile 2
    python scripts/extract_poses.py --poses        # solo los JSON (los MP3 no se tocan)
    python scripts/extract_poses.py --song 35      # estribillo de 8belial desde el segundo 35

Genera assets/dance-N.json, assets/dance-N.mp3 y assets/8belial-ysl.mp3.

Cada fotograma es una lista en el orden de "keys":
  x, y      desplazamiento de la cadera (normalizado por percentiles 5-95, +x derecha, +y abajo)
  lean      inclinacion del torso (rad)      head  inclinacion de la cabeza (rad)
  lu lf     brazo/antebrazo a la izquierda de la pantalla: angulo desde "abajo", + = derecha
  ru rf     lo mismo a la derecha
  lus lfs rus rfs   longitud aparente (escorzo) de cada segmento, 0.2..1.1
  lx ly rx ry       desplazamiento de cada pie respecto a su apoyo (0 si no se ven)
"""
import argparse
import json
import subprocess
import sys
import urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT, CACHE = ROOT / "raw_videos", ROOT / "assets", ROOT / "scripts" / ".cache"
MODEL = CACHE / "pose_landmarker_full.task"
MODEL_URL = ("https://storage.googleapis.com/mediapipe-models/pose_landmarker/"
             "pose_landmarker_full/float16/latest/pose_landmarker_full.task")
FPS = 30
REDO = "--redo" in sys.argv                         # repite la deteccion ignorando la cache
KEYS = "x y lean head lu lf ru rf lus lfs rus rfs lx ly rx ry".split()

# anchor: posicion horizontal (0..1) de la persona a seguir en el primer fotograma
VIDEOS = {
    1: dict(file="baile-choui.mp4", anchor=0.55),
    2: dict(file="baile-tuki.mp4", anchor=0.5, reach=.3, crop=(0, .3, .66, 1)),
    3: dict(file="baile-ubauba.mp4", anchor=0.55, reach=.35, crop=(.55, .22, 1, 1)),
    4: dict(file="baile1.mp4", anchor=0.48),
}


def smooth(a, sigma):
    r = max(1, int(sigma * 3))
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    pad = np.pad(a, ((r, r), (0, 0)), mode="edge")
    return np.stack([np.convolve(pad[:, i], k, "valid") for i in range(a.shape[1])], 1)


def fallback(seconds=8):
    """Keyframes de respaldo: un vaiven sencillo a 100 BPM si no hay deteccion."""
    t = np.arange(int(seconds * FPS)) / FPS
    b = 2 * np.pi * t * 100 / 60
    f = np.zeros((len(t), len(KEYS)))
    c = dict(x=.12 * np.sin(b / 2), y=.05 * np.cos(b), lean=.1 * np.sin(b / 2), head=.12 * np.sin(b / 2 + .5),
             lu=-.6 + .3 * np.sin(b / 2), lf=-2 + .5 * np.sin(b), ru=.6 + .3 * np.sin(b / 2), rf=2 + .5 * np.sin(b))
    for i, k in enumerate(KEYS):
        f[:, i] = c.get(k, .95 if k in ("lus", "lfs", "rus", "rfs") else 0)
    return f


def detect(cfg):
    import cv2
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision

    opts = vision.PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_buffer=MODEL.read_bytes()),
        running_mode=vision.RunningMode.VIDEO, num_poses=3,
        min_pose_detection_confidence=.4, min_tracking_confidence=.4)
    cap = cv2.VideoCapture(str(RAW / cfg["file"]))
    src = cap.get(cv2.CAP_PROP_FPS) or 30
    step = max(1, round(src / FPS))
    pts, vis, last, i = [], [], None, 0
    with vision.PoseLandmarker.create_from_options(opts) as lm:
        while True:
            ok, img = cap.read()
            if not ok:
                break
            if i % step == 0:
                x0, y0, x1, y1 = cfg.get("crop", (0, 0, 1, 1))      # aisla a quien baila en los grupales
                H0, W0 = img.shape[:2]
                img = img[int(y0 * H0):int(y1 * H0), int(x0 * W0):int(x1 * W0)].copy()
                h, w = img.shape[:2]
                rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                res = lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), int(i * 1000 / src))
                best = None
                for p in res.pose_landmarks:
                    a = np.array([[q.x * w, q.y * h] for q in p])
                    cx = a[[11, 12, 23, 24], 0].mean() / w
                    d = abs(cx - (cfg["anchor"] if last is None else last))
                    if d < cfg.get("reach", .16) and (best is None or d < best[0]):
                        best = (d, a, np.array([q.visibility for q in p]), cx)
                if best:
                    last = .8 * (last if last is not None else best[3]) + .2 * best[3]
                    pts.append(best[1]); vis.append(best[2])
                else:
                    pts.append(np.full((33, 2), np.nan)); vis.append(np.zeros(33))
            i += 1
    return np.array(pts), np.array(vis), src / step


def spread(a, target, max_gain):
    """Estira a (percentiles 5-95 de este video) hasta +-target. max_gain evita amplificar ruido."""
    lo, hi = np.percentile(a, [5, 95])
    mid, half = (lo + hi) / 2, max((hi - lo) / 2, 1e-4)
    return np.clip((a - mid) * min(target / half, max_gain), -target * 1.45, target * 1.45)


def limit(q, top=24):
    """Tope de velocidad humano (longitudes de brazo por segundo), repartido hacia delante y hacia atras."""
    def run(a):
        o = a.copy()
        for i in range(1, len(o)):
            d = a[i] - o[i - 1]
            m = np.linalg.norm(d)
            o[i] = o[i - 1] + d * min(1, top / FPS / max(m, 1e-6))
        return o
    return (run(q) + run(q[::-1])[::-1]) / 2


def fluid(a, gain=True):
    """Suavizado de fase cero (no desplaza nada en el tiempo: 0 ms) para quitar temblores.

    Savitzky-Golay de 5 fotogramas (conserva la altura de los picos) + media movil ponderada
    1-4-6-4-1. Despues se devuelve a cada canal la amplitud que tenia: fluido, pero igual de marcado.
    """
    def fir(x, k):
        k = np.array(k, float); k /= k.sum(); r = len(k) // 2
        pad = np.pad(x, ((r, r), (0, 0)), mode="reflect", reflect_type="odd")
        return np.stack([np.convolve(pad[:, i], k, "valid") for i in range(x.shape[1])], 1)
    b = fir(fir(a, [-3, 12, 17, 12, -3]), [1, 4, 6, 4, 1])
    if not gain:
        return b
    span = lambda x: np.subtract(*np.percentile(x, [97, 3], axis=0))
    m = np.median(b, 0)
    return m + (b - m) * np.clip(1.07 * span(a) / np.maximum(span(b), 1e-6), 1, 1.4)


def silk(a, sigma=1.7):
    """Segunda pasada, gaussiana y tambien de fase cero (~57 ms): quita sacudidas sin mover el golpe del beat.

    Se devuelve casi toda la amplitud perdida, asi el baile sigue siendo grande pero entra y sale redondo.
    """
    b = smooth(a, sigma)
    span = lambda x: np.subtract(*np.percentile(x, [97, 3], axis=0))
    m = np.median(b, 0)
    return m + (b - m) * np.clip(.97 * span(a) / np.maximum(span(b), 1e-6), 1, 1.25)


def seam(a, n=9):
    """Cose el bucle: los ultimos fotogramas (bajo el fundido del audio) viajan hacia el primero."""
    a = a.copy()
    u = (np.arange(1, n + 1) / (n + 1))[:, None]
    a[-n:] += (a[0] - a[-n:]) * (u * u * (3 - 2 * u))
    return a


def path(obs, w, lo, hi, stiff):
    """Angulo articular mas fiel al video que nunca sale de [lo, hi] ni da la vuelta (Viterbi sobre una rejilla)."""
    g = np.linspace(lo, hi, 61)
    mid = np.arctan2((w * np.sin(obs)).sum(), (w * np.cos(obs)).sum())
    dev = np.angle(np.exp(1j * (obs - mid)))
    dev *= np.clip(.8 / max(np.ptp(np.percentile(dev, [5, 95])), 1e-3), 1, 2.4)      # gesto minusculo: se hace visible
    obs = np.clip(mid, lo + .4, hi - .4) + dev              # postura habitual fuera de rango: se recoloca, no se aplana
    move = stiff * (g[:, None] - g[None]) ** 2
    data = w[:, None] * (1 - np.cos(obs[:, None] - g[None]))
    cost, back = data[0], []
    for d in data[1:]:
        tot = cost[None] + move
        back.append(tot.argmin(1)); cost = tot.min(1) + d
    k = [int(cost.argmin())]
    for b in back[::-1]:
        k.append(int(b[k[-1]]))
    return g[np.array(k[::-1])]


def natural(f, feet):
    """Ultima pasada: que se mueva como una persona.

    - hombro y codo dentro de su rango: nada de antebrazos que giran como aspas ni brazos que atraviesan el cuerpo
    - los brazos no se encogen hasta desaparecer cuando apuntan a camara
    - cadera, torso y cabeza sin latigazos; si el video no ensena los pies, el talon libre se levanta con la cadera
    """
    f = f.copy()
    col = {k: i for i, k in enumerate(KEYS)}
    soft = lambda a, s: seam(smooth(a.reshape(len(a), -1), s), 20).reshape(a.shape)
    for side, s in (("l", -1), ("r", 1)):               # s: hacia fuera del cuerpo es positivo
        u, fo, lu, lf = (f[:, col[side + k]] for k in ("u", "f", "us", "fs"))
        up = path(u * s, np.clip(lu, .1, 1) ** 2, -.12, 2.5, 5)
        el = path(fo * s - up, np.clip(lf, .1, 1) ** 2, -2.4, 1.9, 4)
        up, el = soft(up, 2), soft(el, 2.2)
        f[:, col[side + "u"]], f[:, col[side + "f"]] = up * s, (up + el) * s
        f[:, col[side + "us"]] = soft(.76 + .2 * np.clip(lu, 0, 1), 4)
        f[:, col[side + "fs"]] = soft(.72 + .22 * np.clip(lf, 0, 1), 4)
    for k, top, s in (("x", .3, 2.2), ("y", .24, 1.8), ("lean", .2, 2.4), ("head", .24, 2.6)):
        a = f[:, col[k]]
        f[:, col[k]] = soft(top * np.tanh(a / top), s)
    if not feet:
        w = np.clip(f[:, col["x"]] / .22, -1, 1)
        for side, s in (("l", 1), ("r", -1)):
            f[:, col[side + "y"]] = -.07 * np.clip(w * s, 0, 1) ** 1.5
            f[:, col[side + "x"]] = f[:, col["x"]] * .22
    return f


PAIRS = [(7, 8), (11, 12), (13, 14), (15, 16), (23, 24), (25, 26), (27, 28)]


def repair(p, v):
    """Arregla los fallos tipicos de deteccion sin suavizar: cambios izquierda/derecha y saltos a otra persona."""
    p, n = p.copy(), len(p)
    core = [11, 12, 23, 24]
    size = np.median(np.linalg.norm(p[:, [11, 12]].mean(1) - p[:, [23, 24]].mean(1), axis=1))
    # Hombros y caderas del reves respecto a lo habitual del video = lados intercambiados
    side = np.sign(np.median(p[:, 11, 0] - p[:, 12, 0]))
    for i in range(n):
        if (p[i, 11, 0] - p[i, 12, 0]) * side < -.15 * size and (p[i, 23, 0] - p[i, 24, 0]) * side < 0:
            for a, b in PAIRS:
                p[i, [a, b]] = p[i, [b, a]]
    bad = np.zeros((n, 33), bool)
    # Torso que se teletransporta: es otra persona del grupo
    c = p[:, core].mean(1)
    ref = np.array([np.median(c[max(0, i - 12):i + 13], 0) for i in range(n)])
    bad[np.linalg.norm(c - ref, axis=1) > .5 * size] = True
    # Codo o muneca que va y vuelve en <= 3 fotogramas: parpadeo, no un golpe
    for j in (13, 14, 15, 16):
        rel = p[:, j] - c
        loc = np.array([np.median(rel[max(0, i - 3):i + 4], 0) for i in range(n)])
        bad[:, j] |= (np.linalg.norm(rel - loc, axis=1) > .55 * size) & (v[:, j] < .8)
        bad[:, j] |= np.linalg.norm(rel - loc, axis=1) > 1.0 * size
    t = np.arange(n)
    for j in range(33):
        ok = ~bad[:, j]
        if ok.sum() > 2:
            for k in range(2):
                p[:, j, k] = np.interp(t, t[ok], p[ok, j, k])
    return p


def to_frames(p, v):
    n = len(p)
    ang = lambda a, b: np.arctan2(b[:, 0] - a[:, 0], b[:, 1] - a[:, 1])
    dist = lambda a, b: np.linalg.norm(b - a, axis=1)
    med = lambda a, k=FPS // 2: np.array([np.median(a[max(0, i - k):i + k + 1]) for i in range(n)])
    p = repair(p, v)
    # Mediana de 3 fotogramas: elimina parpadeos de un solo fotograma, conserva los golpes
    q = np.pad(p, ((1, 1), (0, 0), (0, 0)), mode="edge")
    p = np.median(np.stack([q[:-2], q[1:-1], q[2:]]), 0)
    sh, hip = (p[:, 11] + p[:, 12]) / 2, (p[:, 23] + p[:, 24]) / 2
    torso = med(dist(sh, hip))
    f = np.zeros((n, len(KEYS)))
    put = lambda k, a: f.__setitem__((slice(None), KEYS.index(k)), a)
    drift = smooth(hip, 1.5 * FPS)                 # deriva lenta: camara o caminar
    rel = (hip - drift) / torso[:, None]
    put("x", spread(rel[:, 0], .34, 4))
    put("y", spread(rel[:, 1], .24, 4))
    put("lean", spread(np.arctan2(sh[:, 0] - hip[:, 0], hip[:, 1] - sh[:, 1]), .26, 2.6))
    ears = p[:, 7] - p[:, 8]                      # oreja izq. de la persona = derecha de pantalla
    s = np.where(ears[:, 0] >= 0, 1, -1)
    put("head", spread(np.arctan2(ears[:, 1] * s, np.abs(ears[:, 0]) + 1e-3), .3, 2.4))
    a, b = ((12, 14, 16, 24, 28), (11, 13, 15, 23, 27))
    if np.median(p[:, 12, 0] - p[:, 11, 0]) > 0:
        a, b = b, a
    leg = torso * 1.7
    vec = {}
    for side, (S, E, W, H, A) in (("l", a), ("r", b)):
        for k, i, j in ((side + "u", S, E), (side + "f", E, W)):
            l = dist(p[:, i], p[:, j]) / torso
            l = np.clip(l / np.percentile(l, 90), .15, 1.1)
            t = ang(p[:, i], p[:, j])               # angulo real, sin recortes
            vec[k] = np.stack([np.sin(t) * l, np.cos(t) * l], 1)
        if np.median(v[:, A]) > .6:                 # pies visibles de verdad
            foot = (p[:, A] - drift) / leg[:, None]
            foot = foot - np.median(foot, 0)
            put(side + "x", spread(foot[:, 0], .16, 3))
            put(side + "y", np.minimum(spread(foot[:, 1], .1, 3), 0))
    f = seam(silk(fluid(f)))
    f[:, [KEYS.index("ly"), KEYS.index("ry")]] = np.minimum(f[:, [KEYS.index("ly"), KEYS.index("ry")]], 0)
    # Extremidades como vectores: al cruzar por delante se acortan en vez de girar
    for k, q in vec.items():
        q = seam(silk(fluid(limit(q, 11))))
        put(k, np.arctan2(q[:, 0], q[:, 1]))
        put(k + "s", np.clip(np.linalg.norm(q, axis=1), .2, 1.1))
    return natural(f, np.abs(f[:, [KEYS.index("lx"), KEYS.index("rx")]]).max() > 0)


def process(n, sound=True):
    cfg = VIDEOS[n]
    memo = CACHE / f"poses-{n}.npz"
    if memo.exists() and not REDO:
        z = np.load(memo); p, v, fps = z["p"], z["v"], float(z["fps"])
    else:
        p, v, fps = detect(cfg)
        np.savez_compressed(memo, p=p, v=v, fps=fps)
    good = ~np.isnan(p[:, 0, 0])
    if good.sum() < FPS * 2:
        f, start, end, src = fallback(), 0, 8, "fallback"
    else:
        idx = np.flatnonzero(good)
        # Si hay un hueco > 1 s (cortinilla final) nos quedamos con el tramo mas largo
        runs = np.split(idx, np.flatnonzero(np.diff(idx) > fps) + 1)
        run = max(runs, key=len)
        i0, i1 = run[0], run[-1] + 1
        p, v, g = p[i0:i1], v[i0:i1], good[i0:i1]
        t = np.arange(len(p))
        for j in range(33):
            for c in range(2):
                p[:, j, c] = np.interp(t, t[g], p[g, j, c])
        f, start, end, src = to_frames(p, v), i0 / fps, i1 / fps, "mediapipe"
    dur = round(end - start, 3)
    data = dict(id=n, source=src, fps=fps, duration=dur, keys=KEYS, frames=np.round(f, 3).tolist())
    (OUT / f"dance-{n}.json").write_text(json.dumps(data, separators=(",", ":")))
    if sound:
        audio(RAW / cfg["file"], OUT / f"dance-{n}.mp3", start, dur, .15, .35)
    return f"dance-{n}: {src}, {len(f)} fotogramas, {start:.2f}-{end:.2f}s, deteccion {good.mean():.0%}"


def audio(src, dst, start, dur, fin, fout, rate="112k"):
    af = f"loudnorm=I=-15:TP=-1.5,afade=t=in:d={fin},afade=t=out:st={dur - fout:.3f}:d={fout}"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.3f}", "-t", f"{dur:.3f}", "-i", str(src),
                    "-vn", "-map_metadata", "-1", "-af", af, "-ar", "44100", "-b:a", rate, str(dst)], check=True)


def find_chorus(src, dur=28):
    """Tramo con energia alta que mas se repite en el resto de la cancion."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16) / 32768
    hop = 2000                                      # 0.25 s
    fr = np.lib.stride_tricks.sliding_window_view(x, 4000)[::hop]
    mag = np.abs(np.fft.rfft(fr * np.hanning(4000), axis=1))
    edges = np.geomspace(100, 1900, 49).astype(int)  # 200-3800 Hz: voz y melodia
    m = np.log1p(np.stack([mag[:, a:max(b, a + 1)].mean(1) for a, b in zip(edges[:-1], edges[1:])], 1))
    e = np.sqrt((fr ** 2).mean(1))
    m = m - m.mean(1, keepdims=True); m -= m.mean(0)
    m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
    S, L, n = m @ m.T, dur * 4, len(m)
    score = []
    for i in range(0, n - L, 2):
        best = sorted((np.trace(S[i:i + L, j:j + L]) / L for j in range(0, n - L, 1) if abs(j - i) > L), reverse=True)
        score.append((best[0] * (e[i:i + L].mean() / e.max()), i / 4, best[0]))
    score.sort(reverse=True)
    print("  candidatos (inicio s, repeticion):", [(s[1], round(s[2], 2)) for s in score[:6]])
    return score[0][1]


def song(start=None, dur=28):
    src = next(iter(sorted((ROOT / "raw_audio").glob("8belial.*"))), None)
    if not src:
        return "8belial: no hay archivo de audio, se omite"
    start = find_chorus(src, dur) if start is None else start
    audio(src, OUT / "8belial-ysl.mp3", start, dur, .4, 1.5)
    return f"8belial: {src.name} desde {start}s, {dur}s"


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", type=int, choices=VIDEOS)
    ap.add_argument("--redo", action="store_true", help="repite la deteccion")
    ap.add_argument("--poses", action="store_true", help="solo los JSON: no vuelve a codificar ningun audio")
    ap.add_argument("--song", type=float, help="segundo de inicio del estribillo")
    a = ap.parse_args()
    CACHE.mkdir(exist_ok=True); OUT.mkdir(exist_ok=True)
    if not MODEL.exists():
        urllib.request.urlretrieve(MODEL_URL, MODEL)
    with ProcessPoolExecutor(4) as ex:              # vídeos y canción en paralelo
        jobs = [] if a.song is not None and not a.only else [ex.submit(process, n, not a.poses) for n in ([a.only] if a.only else VIDEOS)]
        if not a.only and not a.poses:
            jobs.append(ex.submit(song, a.song))
        for j in jobs:
            print(j.result(), flush=True)
