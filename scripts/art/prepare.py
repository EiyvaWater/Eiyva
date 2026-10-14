"""
Підготовка айсберга першого екрана.

Вхід:
  scripts/art/source/iceberg.png       — айсберг з ПРОЗОРИМ фоном (1024×1536), основа якості й форми;
  scripts/art/source/iceberg-anim.gif  — та сама композиція, анімована (640×960, біле тло).

Статична картинка (показується одразу) — з PNG.
Анімація — PNG у високій роздільності + «рух» з GIF: від кожного кадру GIF віднімаємо середній кадр
і додаємо цю різницю до PNG. Так лишаються чіткість, чисті краї й кольори PNG, а мерехтіння — з GIF.
Біле тло GIF не використовується взагалі — форму (прозорість) беремо з PNG.

Обробка (без жодних градієнтних переходів у фон — краї айсберга чіткі):
  1. обрізаємо «тарілку» води навколо айсберга (поверхню води малює сайт);
  2. підводну частину тонуємо в колір води, що густішає з глибиною;
  3. обрізаємо поля; зберігаємо public/images/hero-iceberg-{W}.{VERSION}.webp
     (+ .avif — легший формат для сучасних браузерів) і анімацію — відео public/images/hero-iceberg-anim-{W}.{VERSION}.mp4 (H.264, без прозорості:
     форму йому задає вирізання в канвасі за статичною картинкою; так файл у рази менший за анімований WebP/GIF).

Запуск (Python 3 + numpy + scipy + Pillow + ffmpeg):
  python3 scripts/art/prepare.py
Скрипт друкує висоту лінії води (у %) — це значення стоїть у .scene-art (globals.css).
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_erosion, distance_transform_edt, gaussian_filter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "scripts/art/source/iceberg.png"
ANIM = ROOT / "scripts/art/source/iceberg-anim.gif"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public/images"
VERSION = "v7"           # збільшуйте при кожній заміні (інакше браузер покаже стару картинку з кешу)
WIDTHS = (600, 768, 1024)  # статична картинка (600 — для телефонів, менше важить)
ANIM_WIDTHS = (560, 880) # відео анімації (телефон / комп'ютер)
WATER_TOP = np.array([28, 104, 186]) / 255   # «атлантична» синя вода біля поверхні
WATER_DEEP = np.array([10, 56, 122]) / 255   # вода в глибині
TINT_TOP, TINT_DEEP = 0.30, 0.62
MOTION = 1.0             # сила мерехтіння з GIF (1 — як в оригіналі)

im = Image.open(SRC).convert("RGBA")
a = np.asarray(im).astype(np.float64) / 255
rgb0, al = a[..., :3], a[..., 3].copy()
H, W = al.shape


def extent(y):
    xs = np.where(al[y] > 0.5)[0]
    return (xs.min(), xs.max()) if len(xs) else None


# лінія води = найширший рядок (там «тарілка» води)
widths = [(e[1] - e[0]) if (e := extent(y)) else 0 for y in range(H)]
WL = int(np.argmax(widths))
top_l, top_r = extent(WL - 34)
bot_l, bot_r = extent(WL + 30)
for y in range(WL - 30, WL + 26):
    t = (y - (WL - 30)) / 56
    al[y, : int(round(top_l + (bot_l - top_l) * t))] = 0
    al[y, int(round(top_r + (bot_r - top_r) * t)) + 1 :] = 0

bottom = np.where((al > 0.02).any(axis=1))[0].max()
depth = np.clip((np.arange(H) - WL) / max(bottom - WL, 1), 0, 1)[:, None, None]
tint = TINT_TOP + (TINT_DEEP - TINT_TOP) * depth**1.2
water = WATER_TOP + (WATER_DEEP - WATER_TOP) * depth
under = (np.arange(H) > WL)[:, None, None]


def finish(rgb):
    return np.where(under, rgb * (1 - tint) + water * tint, rgb)


rows = np.where((al > 0.02).any(axis=1))[0]
cols = np.where((al > 0.02).any(axis=0))[0]
y0, y1 = max(rows.min() - 4, 0), min(rows.max() + 4, H - 1)
x0, x1 = max(cols.min() - 4, 0), min(cols.max() + 4, W - 1)
box = (x0, y0, x1 + 1, y1 + 1)


def to_image(rgb):
    arr = (np.dstack([np.clip(rgb, 0, 1), al]) * 255 + 0.5).astype(np.uint8)
    return Image.fromarray(arr, "RGBA").crop(box)


static = to_image(finish(rgb0))
print("лінія води:", f"{(WL - y0) / static.size[1]:.2%}", "висоти; розмір", static.size)
for width in WIDTHS:
    height = round(static.size[1] * width / static.size[0])
    img = static.resize((width, height), Image.LANCZOS)
    img.save(OUT / f"hero-iceberg-{width}.{VERSION}.webp", "WEBP", quality=85, alpha_quality=100, method=6)
    # AVIF — на ~30–40% легший за WebP; браузери без AVIF отримають WebP (<picture> у iceberg-art.tsx)
    img.save(OUT / f"hero-iceberg-{width}.{VERSION}.avif", "AVIF", quality=62, speed=4)
    sizes = [f"{(OUT / f'hero-iceberg-{width}.{VERSION}.{ext}').stat().st_size // 1024} КБ {ext}" for ext in ("webp", "avif")]
    print("збережено", f"hero-iceberg-{width}.{VERSION}", width, height, ", ".join(sizes))

if not ANIM.exists():
    sys.exit(0)

# ---------- анімація ----------
gif = Image.open(ANIM)
frames, durations = [], []
for i in range(gif.n_frames):
    gif.seek(i)
    frames.append(np.asarray(gif.convert("RGB").resize((W, H), Image.BICUBIC)).astype(np.float64) / 255)
    durations.append(gif.info.get("duration", 100))
frames = np.array(frames)
mean = frames.mean(axis=0)
# рух лише всередині айсберга, подалі від країв (там у GIF біле тло й «брижі» дизерингу)
inside = binary_erosion(al > 0.5, iterations=6).astype(np.float64)
inside = gaussian_filter(inside, 3)[..., None]

# Відео непрозоре: форму йому дає вирізання в канвасі за статичною картинкою (її прозорістю).
# Щоб на краях маски не було ореолу від стиснення, фон кадру заповнюємо найближчими кольорами льоду.
_, (iy, ix) = distance_transform_edt(al < 0.5, return_indices=True)

tmp = Path(tempfile.mkdtemp())
for i, f in enumerate(frames):
    delta = gaussian_filter(f - mean, sigma=(1.2, 1.2, 0))  # прибираємо зерно GIF-палітри
    rgb = np.clip(finish(rgb0 + delta * MOTION * inside), 0, 1)
    rgb = rgb[iy, ix]
    Image.fromarray((rgb * 255 + 0.5).astype(np.uint8), "RGB").crop(box).save(tmp / f"{i:03d}.png")

fps = 1000 / durations[0]
for width in ANIM_WIDTHS:
    height = round(static.size[1] * width / static.size[0] / 2) * 2
    out = OUT / f"hero-iceberg-anim-{width}.{VERSION}.mp4"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-framerate", f"{fps:g}", "-i", str(tmp / "%03d.png"),
         "-vf", f"scale={width}:{height}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p",
         "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-tune", "film",
         "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
         "-movflags", "+faststart", "-an", str(out)],
        check=True,
    )
    print("збережено", out.name, width, height, f"{out.stat().st_size // 1024} КБ")
shutil.rmtree(tmp)
