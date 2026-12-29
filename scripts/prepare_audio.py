"""Recorta y normaliza las canciones de ./raw_audio y las deja en ./assets/musica-*.mp3.

    python scripts/prepare_audio.py                 # todas las que haya
    python scripts/prepare_audio.py paris ferro     # solo esas

Se reconocen por el nombre del archivo. Las de CORTES llevan el corte afinado a mano (inicio y
duración en segundos); a las opcionales se les busca solo el tramo que más se repite (estribillo).
"""
import json
import re
import subprocess
import sys
import unicodedata
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "raw_audio", ROOT / "assets"
LUFS, PICO, ENTRA, SALE = -14, -1.0, 1.5, 2.0

# destino: (palabras que lo identifican, inicio, duracion)
CORTES = {
    # El silencio y el golpe del estribillo (66.43 s) caen a los 12.6 s: justo cuando se enciende la Torre
    # Dura dos minutos y luego enlaza sin costura con el mismo compas de antes (ver BUCLES): nunca vuelve a empezar
    "paris": (("comme pas deux", "paris"), 53.829, 122.573),
    # Compases enteros, para que el bucle no pierda el pulso: 14 a 90 BPM · 18 a 117 BPM · 12 a 85 BPM
    "bad-bunny": (("baile inolvidable", "bad bunny"), 173.35, 37.32),
    "the-weeknd": (("give up on me", "weeknd"), 104.651, 36.92),
    "dellafuente": (("sanuk sabai", "dellafuente"), 57.890, 33.882),
    "perfumes": (("perfume", "otono"), None, 35.0),
    "carta": (("carta",), None, 35.0),
    "castillo": (("castillo", "disney"), None, 40.0),
    "ferro": (("ferro",), None, 35.0),
}

# Bucle sin costura: (punto de vuelta, punto de salida) en segundos de la cancion, separados por 44 compases a 119 BPM.
# El script afina la distancia al milisegundo, funde el final con lo que suena justo antes del punto de vuelta
# y escribe el resultado, que hay que copiar en BUCLES de src/assets.js
BUCLES = {"paris": (87.655, 176.402)}


def limpio(s):
    s = unicodedata.normalize("NFD", s.lower())
    return " ".join(re.findall(r"[a-z0-9]+", "".join(c for c in s if not unicodedata.combining(c))))


def estribillo(src, dur, sr=11025):
    """Tramo con mas energia y que mas se repite en el resto de la cancion."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-vn", "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.int16) / 32768
    fr = np.lib.stride_tricks.sliding_window_view(x, 4096)[::sr // 4]
    if len(fr) < dur * 4 * 2:
        return max(0, (len(x) / sr - dur) / 2)
    mag = np.abs(np.fft.rfft(fr * np.hanning(4096), axis=1))
    fq, ed = np.fft.rfftfreq(4096, 1 / sr), np.geomspace(200, 4500, 33)
    m = np.log1p(np.stack([mag[:, (fq >= a) & (fq < b)].mean(1) for a, b in zip(ed[:-1], ed[1:])], 1))
    m -= m.mean(1, keepdims=True); m -= m.mean(0)
    m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
    S, L = m @ m.T, int(dur * 4)
    n, half = len(S) - L, L // 2
    rep = np.zeros(n)
    for d in range(half, n):
        c = np.concatenate([[0], np.cumsum(np.diagonal(S, d))])
        s = (c[L:] - c[:-L]) / L
        k = min(len(s), n - d)
        rep[:k] = np.maximum(rep[:k], s[:k]); rep[d:d + k] = np.maximum(rep[d:d + k], s[:k])
    e = np.convolve(np.sqrt((fr ** 2).mean(1)), np.ones(L) / L, "valid")[:n]
    return int((rep * e).argmax()) / 4


def medir(src, ini, dur):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", f"{ini:.3f}", "-t", f"{dur:.3f}", "-i", str(src), "-vn",
                        "-af", f"loudnorm=I={LUFS}:TP={PICO}:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True, encoding="utf8", errors="replace", check=True).stderr
    return json.loads(r[r.rindex("{"):r.rindex("}") + 1])


def coser(src, ini, vuelta, salida, sr=44100, cruce=.6):
    """Tramo ini..salida cuyo final ya suena como el instante anterior a `vuelta`."""
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-vn", "-ac", "2", "-ar", str(sr), "-f", "f32le", "-"],
                                     capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
    a, b, n, r = int(vuelta * sr), int(salida * sr), 3 * sr, int(.05 * sr)
    ref, zona = x[a - n:a].mean(1), x[b - n - r:b + r].mean(1)
    N = 2 ** int(np.ceil(np.log2(len(zona) + n)))
    c = np.fft.irfft(np.fft.rfft(zona, N) * np.conj(np.fft.rfft(ref, N)), N)[:2 * r + 1]
    b += int(c.argmax()) - r
    y, k = x[int(ini * sr):b].copy(), int(cruce * sr)
    u = np.linspace(0, np.pi / 2, k, dtype=np.float32)[:, None]
    y[-k:] = y[-k:] * np.cos(u) + x[a - k:a] * np.sin(u)
    y = np.concatenate([y, x[a:a + sr // 2]])       # medio segundo de margen tras el punto de salida
    tmp = ROOT / "scripts" / ".cache" / "bucle.f32"
    tmp.write_bytes(y.tobytes())
    wav = tmp.with_suffix(".wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(sr), "-i", str(tmp), str(wav)], check=True)
    tmp.unlink()
    return wav, len(y) / sr, (vuelta - ini, b / sr - ini)


def exportar(nombre):
    claves, ini, dur = CORTES[nombre]
    src = next((f for f in sorted(RAW.iterdir()) if any(k in limpio(f.stem) for k in claves)), None)
    if not src:
        return f"- musica-{nombre}: no hay cancion en raw_audio/, se omite"
    auto = ini is None
    if auto:
        ini = estribillo(src, dur)
    bucle = None
    if nombre in BUCLES:
        src, dur, bucle = coser(src, ini, *BUCLES[nombre]); ini = 0
    q = medir(src, ini, dur)
    # Dos pasadas y ganancia fija (linear): iguala el volumen sin aplastar la dinamica
    af = (f"loudnorm=I={LUFS}:TP={PICO}:LRA=11:linear=true:measured_I={q['input_i']}:measured_TP={q['input_tp']}"
          f":measured_LRA={q['input_lra']}:measured_thresh={q['input_thresh']}:offset={q['target_offset']},"
          f"afade=t=in:d={ENTRA}" + ("" if bucle else f",afade=t=out:st={dur - SALE:.3f}:d={SALE}"))
    dst = OUT / f"musica-{nombre}.mp3"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{ini:.3f}", "-t", f"{dur:.3f}", "-i", str(src), "-vn",
                    "-map_metadata", "-1", "-af", af, "-ar", "44100", "-ac", "2", "-b:a", "112k" if bucle else "128k", str(dst)], check=True)
    if bucle:
        src.unlink()
    fin = medir(dst, 0, dur)
    return (f"+ {dst.name}: {src.name} {ini:.2f}-{ini + dur:.2f}s{' (corte automatico)' if auto else ''}, "
            f"{fin['input_i']} LUFS, pico {fin['input_tp']} dB, {dst.stat().st_size // 1024} KB" + (f", bucle [{bucle[0]:.3f}, {bucle[1]:.3f}]" if bucle else ""))


if __name__ == "__main__":
    pedir = sys.argv[1:] or list(CORTES)
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(exportar, pedir):
            print(r, flush=True)
