"""
Айсберг для «океану» головної (src/components/ocean/ocean-scene.ts) → public/models/iceberg.glb.

Форма знімається з референсу public/images/hero-iceberg-1024.v7.webp (альфа-канал):
  * над водою — профіль вершин T(x) (верхній край силуету) задає висоту гребеня, плюс бічні відроги й жолоби;
  * під водою — ліва/права межа силуету на кожній глибині задає ширину перерізу, плюс вертикальні
    ребра-«драпірування», що сходяться до вістря.
Далі — щільна сітка (~370k трикутників) → Decimate (collapse) до ~30k: спрощення саме дає гострі
кристалічні грані, які в three.js малюються з flatShading. Лінія води — рівно y = 0.

Розміри (одиниці сцени): над водою ≈ 3.4, під водою ≈ 8.9, ширина біля води ≈ 5.9.
Осі Blender: Z — вгору, −Y — до глядача (фронт референсу). glTF-експорт перетворює на Y-up (+Z до камери).

Запуск (headless):
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
      --python scripts/blender/iceberg.py -- [--render DIR] [--no-export] [--tris 32000]

  --render DIR   — прев'ю PNG (фронт орто як у референсу + ракурс сайту) у DIR
  --no-export    — не записувати GLB
  --tris N       — цільова кількість трикутників після Decimate (типово 32000)
"""

import math
import os
import sys

import bmesh
import bpy
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
REF = os.path.join(ROOT, "public", "images", "hero-iceberg-1024.v7.webp")
OUT = os.path.join(ROOT, "public", "models", "iceberg.glb")

ABOVE_H = 3.4  # висота над водою
UNDER_SCALE = 0.85  # підводна частина менша за референс (висота й ширина) — айсберг легше вписується в сцену
BELOW_H = 8.9 * UNDER_SCALE  # глибина вістря
DEPTH_K = 0.8  # півглибина перерізу (по осі до глядача) = 0.8 × півширини
WATER_ROW_FRAC = 0.2835  # лінія води на референсі (частка висоти зображення, ≈ рядок 499 з 1762)

# ---------------------------------------------------------------- аргументи
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    if name in argv:
        i = argv.index(name)
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith("--") else True
    return default


RENDER_DIR = arg("--render")
FAST = bool(arg("--fast", False))  # прев'ю EEVEE замість довгого Cycles
SAMPLES = int(arg("--samples", 384))
DO_EXPORT = not arg("--no-export", False)
TARGET_TRIS = int(arg("--tris", 38000))

# ---------------------------------------------------------------- шум (детермінований, numpy)


def _hash(ix, iy, iz):
    s = np.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453
    return s - np.floor(s)


def noise3(x, y, z):
    """Value noise −1…1, векторизований."""
    xi, yi, zi = np.floor(x), np.floor(y), np.floor(z)
    xf, yf, zf = x - xi, y - yi, z - zi
    u = xf * xf * (3 - 2 * xf)
    v = yf * yf * (3 - 2 * yf)
    w = zf * zf * (3 - 2 * zf)
    r = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                wgt = (u if dx else 1 - u) * (v if dy else 1 - v) * (w if dz else 1 - w)
                r = r + wgt * _hash(xi + dx, yi + dy, zi + dz)
    return r * 2 - 1


def ridged(x, y, z):
    return 1 - np.abs(noise3(x, y, z))


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# повернута система координат для шуму — щоб решітка value noise не давала горизонтальних смуг
_ROT = np.linalg.qr(np.array([[0.83, -0.31, 0.46], [0.42, 0.88, -0.2], [-0.37, 0.36, 0.86]]))[0]


def rot(x, y, z):
    x, y, z = np.broadcast_arrays(x, y, z)
    v = np.stack([x, y, z], -1) @ _ROT
    return v[..., 0], v[..., 1], v[..., 2]


def facet_cells(V, n_seeds, stretch_z, seed):
    """Кристалічні грані: простір ділиться на випадкові комірки (Вороного), у кожній — своя похила площина.
    Повертає зміщення −1…1, кусково-лінійне з гострими зламами на межах комірок."""
    rng = np.random.default_rng(seed)
    lo, hi = V.min(0), V.max(0)
    S = lo + rng.random((n_seeds, 3)) * (hi - lo)
    off = rng.uniform(-1, 1, n_seeds)
    slope = rng.normal(0, 1.0, (n_seeds, 3))
    slope[:, 2] /= stretch_z
    sc = np.array([1.0, 1.0, 1.0 / stretch_z])
    out = np.empty(len(V))
    cell_size = ((hi - lo).prod() / n_seeds) ** (1 / 3)
    for i in range(0, len(V), 20000):
        p = V[i:i + 20000]
        d = (((p[:, None, :] - S[None, :, :]) * sc) ** 2).sum(-1)
        k = d.argmin(1)
        out[i:i + 20000] = off[k] * 0.5 + ((p - S[k]) * slope[k]).sum(-1) / cell_size * 0.5
    return np.clip(out, -1.5, 1.5)


def moving_avg(a, k):
    if k <= 1:
        return a
    pad = k // 2
    ap = np.pad(a, pad, mode="edge")
    return np.convolve(ap, np.ones(k) / k, mode="valid")


# ---------------------------------------------------------------- профілі з референсу


def load_profiles():
    img = bpy.data.images.load(REF)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]  # рядок 0 — верх
    bpy.data.images.remove(img)
    m = px[:, :, 3] > 0.5
    rows = np.where(m.any(1))[0]
    top_row, bot_row = rows[0], rows[-1]
    W = int(round(h * WATER_ROW_FRAC))

    # ширина біля води — по рядку трохи вище лінії (основа надводної частини)
    xs = np.where(m[W - 4])[0]
    xl, xr = xs[0], xs[-1]
    cx = 0.5 * (xl + xr)
    s_above = ABOVE_H / (W - top_row)  # одиниць на піксель по вертикалі над водою
    s_x = s_above  # горизонтальний масштаб — той самий (ширина біля води ≈ 5.9)
    s_below = BELOW_H / (bot_row - W)

    # T(x): висота верхнього краю силуету над водою для кожного стовпця
    cols = np.arange(xl, xr + 1)
    tops = np.array([np.argmax(m[:W, c]) if m[:W, c].any() else W for c in cols], dtype=np.float64)
    T = np.clip((W - tops) * s_above, 0, None)
    T = moving_avg(T, 5)
    tx = (cols - cx) * s_x

    # L(t), R(t) під водою, t = 0 (лінія води) … 1 (вістря)
    br = np.arange(W, bot_row + 1)
    L = np.array([np.argmax(m[r]) for r in br], dtype=np.float64)
    R = np.array([w - 1 - np.argmax(m[r][::-1]) for r in br], dtype=np.float64)
    L, R = moving_avg(L, 45), moving_avg(R, 45)  # сильне згладжування: інакше «сходинки» силуету дають горизонтальні уступи
    bt = (br - W) / (bot_row - W)
    bl = (L - cx) * s_x
    brr = (R - cx) * s_x
    print(f"[iceberg] ref {w}x{h}, water row {W}, waterline width {(xr - xl) * s_x:.2f}, "
          f"max below width {(brr - bl).max():.2f}, tip x {(0.5 * (bl[-1] + brr[-1])):.2f}, s_below/s_x {s_below / s_x:.2f}")
    return dict(tx=tx, T=T, xl=(xl - cx) * s_x, xr=(xr - cx) * s_x, bt=bt, bl=bl, br=brr)


P = load_profiles()


def T_of(x):
    return np.interp(x, P["tx"], P["T"], left=0.0, right=0.0)


def below_lr(t):
    return np.interp(t, P["bt"], P["bl"]), np.interp(t, P["bt"], P["br"])


# ---------------------------------------------------------------- геометрія

NT = 420  # кроки по колу
NR = 170  # кільця від лінії води до вершини
NY = 320  # кільця від лінії води до вістря

theta = np.linspace(0, 2 * np.pi, NT, endpoint=False)
ct, st = np.cos(theta), np.sin(theta)

# спільний контур біля води: еліпс по ширині референсу з легкою нерівністю (лише від кута)
XW_L, XW_R = P["xl"], P["xr"]
XW_C = 0.5 * (XW_L + XW_R)
XW = 0.5 * (XW_R - XW_L)
rim_wob = 1 + 0.05 * noise3(ct * 1.7 + 2, st * 1.7, 0.5) + 0.025 * noise3(ct * 4.5, st * 4.5, 3.1)


def crest_y(x):
    """Зсув гребеня вперед/назад (частка півглибини) — гребінь трохи «гуляє»."""
    return 0.22 * np.sin(x * 1.3 + 0.6) + 0.12 * noise3(x * 0.9, 4.0, 1.0)


SPURS = [  # відроги: x, y (частка півглибини), висота (частка T(x)), ширина
    (-1.55, -0.55, 0.62, 0.75), (0.55, -0.62, 0.55, 0.7), (1.45, -0.45, 0.6, 0.6),
    (-0.6, 0.6, 0.6, 0.7), (1.1, 0.55, 0.55, 0.65), (-2.15, 0.15, 0.7, 0.55),
    (0.05, -0.35, 0.78, 0.6), (2.15, -0.1, 0.7, 0.5),
]


def above_height(x, y):
    """Висота над водою в точці (x, y) Blender; y < 0 — до глядача."""
    Tx = T_of(x)
    yr = np.sqrt(np.clip(1 - ((x - XW_C) / XW) ** 2, 0, 1)) * XW * DEPTH_K  # півглибина контуру на цьому x
    yr = np.maximum(yr, 1e-3)
    yc = crest_y(x) * yr
    u = np.where(y >= yc, (y - yc) / np.maximum(yr - yc, 1e-3), (yc - y) / np.maximum(yc + yr, 1e-3))
    u = np.clip(u, 0, 1)
    # головний гребінь: гострий «ніж» з увігнутими схилами
    main = Tx * (1 - 0.8 * u) ** 1.6  # схили доходять до води урвищем, без пласкої «тарілки»
    # відроги: хребти, що збігають від гребеня до води, — дають «плечі» й кілька вершин
    sp = np.zeros_like(x)
    for sx, sy, sh, sw in SPURS:
        d = np.hypot((x - sx) / sw, (y - sy * yr) / (sw * 1.1))
        sp = np.maximum(sp, T_of(np.full_like(x, sx)) * sh * np.clip(1 - d / 1.5, 0, 1) ** 1.25)
    h = np.maximum(main, np.minimum(sp, Tx * 0.92))
    # жолоби й ребра на схилах
    gul = ridged(x * 1.6, y * 0.8, 0.3) * 0.6 + ridged(x * 3.6 + 5, y * 1.6, 1.7) * 0.4
    return h * (0.8 + 0.28 * gul)


# Підводні «драпірування», як на фото: яруси увігнутих ковшів з гострою дугою-«губою» зверху (∩),
# між ними — гострі вертикальні ребра; нижчі яруси — дрібніші й густіші, зсунуті відносно верхніх.
# (кількість, t верху, розкид t, довжина, глибина, висота дуги)
DRAPE_TIERS = [
    (9, 0.03, 0.025, 0.5, 0.2, 0.2),
    (12, 0.2, 0.05, 0.45, 0.2, 0.19),
    (14, 0.38, 0.05, 0.4, 0.2, 0.17),
    (16, 0.56, 0.05, 0.34, 0.19, 0.14),
    (17, 0.72, 0.04, 0.26, 0.17, 0.1),
]


def make_scoops(seed=5):
    rng = np.random.default_rng(seed)
    out = []
    for ti, (n, t0, tj, ln, dp, ah) in enumerate(DRAPE_TIERS):
        slot = 2 * np.pi / n
        off = rng.uniform(0, slot) + ti * 0.5 * slot
        for i in range(n):
            out.append((
                off + i * slot + rng.uniform(-0.2, 0.2) * slot,  # центр по куту
                slot * rng.uniform(0.55, 0.85),  # півширина (кут)
                t0 + rng.uniform(-tj, tj),
                ln * rng.uniform(0.8, 1.2),
                dp * rng.uniform(0.7, 1.15),
                ah * rng.uniform(0.7, 1.3),
            ))
    return out


SCOOPS = make_scoops()


def drape(t):
    """Глибина вдавлення 0…~0.2 для кільця на глибині t (масив по куту)."""
    th = theta + 0.12 * t  # ледь закручені донизу
    D = np.zeros(NT)
    for tc, w, t0, ln, dp, ah in SCOOPS:
        if t < t0 - 0.01 or t > t0 + ah + ln:
            continue
        phi = (np.angle(np.exp(1j * (th - tc)))) / w
        m = np.abs(phi) < 1
        if not m.any():
            continue
        ph = phi[m]
        top = t0 + ah * np.abs(ph) ** 1.35  # загострена дуга ∩: вершина в центрі ковша
        lip = smoothstep(top, top + 0.04, t)  # губа зі скосом — світлий край, без чорного провалу
        fall = np.clip(1 - (t - top) / ln, 0, 1) ** 1.3  # ківш мілішає донизу
        lat = (1 - ph * ph) ** 0.55  # гострі ребра між сусідніми ковшами
        val = dp * lip * fall * lat
        # вкладена менша арка всередині великого ковша — багатше, як на фото
        top2 = top + 0.35 * ln + 0.5 * ah * (1 - np.abs(ph) ** 1.35)
        lip2 = smoothstep(top2, top2 + 0.03, t) * (np.abs(ph) < 0.6)
        val = val + 0.45 * dp * lip2 * np.clip(1 - (t - top2) / (0.5 * ln), 0, 1) * (1 - (ph / 0.6) ** 2).clip(0) ** 0.5
        D[m] = np.maximum(D[m], val)
    return D


def build():
    verts = []
    # --- кільця над водою: rho 1 (вода) → 0 (центр)
    rhos = 1 - (np.arange(NR + 1) / NR) ** 0.85
    rhos[-1] = 0.004
    for i, rho in enumerate(rhos):
        x = XW_C + ct * XW * rho * rim_wob
        y = st * XW * DEPTH_K * rho * rim_wob
        if i == 0:
            z = np.zeros(NT)
        else:
            edge = smoothstep(0, 0.09, 1 - rho)  # спад до води
            # невисока нерівна кромка над водою
            shelf = (0.02 + 0.02 * noise3(ct * 3 + 1, st * 3, 2.2)) * smoothstep(0, 0.02, 1 - rho)
            z = np.maximum(above_height(x, y) * edge, shelf)
        verts.append(np.stack([x, y, z], 1))
    n_top = len(verts)

    # --- кільця під водою: t 0 (вода) → 1 (вістря)
    e = 2.4
    sup = (np.abs(ct) ** e + np.abs(st) ** e) ** (-1 / e)
    sup = 1 + (sup - 1) * 0.5  # переріз трохи «квадратніший» — ширші грані спереду
    for t in np.arange(1, NY + 1) / NY:
        l, r = below_lr(t)
        cx = 0.5 * (l + r)
        hw = max(0.5 * (r - l), 0.0)
        k = smoothstep(0, 0.035, t)  # перехід від контуру біля води до профілю референсу без шва
        # гребені ребер і граней виступають за базовий переріз, тож базу звужуємо — крайні виступи
        # лягають на силует референсу
        # зменшення вмикається поступово: біля води ширина як у надводної частини — без уступу-«тарілки»
        us = 1 - (1 - UNDER_SCALE) * smoothstep(0.0, 0.2, t)
        hw_x = XW * (1 - k) + hw * 0.97 * us * k
        cxx = XW_C * (1 - k) + cx * k
        # вертикальні ребра-драпірування: шум сильно залежить від кута й слабко — від глибини;
        # викривлення домену зливає ребра у «склепіння», як на фото
        warp = 0.45 * noise3(ct * 1.3, st * 1.3, t * 1.4 + 7) + 0.25 * t
        a = theta + warp
        ca, sa = np.cos(a), np.sin(a)
        r1 = ridged(*rot(ca * 3.0 + 1, sa * 3.0, t * 1.1))
        r2 = ridged(*rot(ca * 6.5 + 4, sa * 6.5, t * 2.0 + 3))
        flute = (
            0.12 * (r1 ** 3 - 0.35)
            + 0.06 * (r2 ** 2 - 0.45)
            + 0.08 * noise3(*rot(ca * 1.2 + 8, sa * 1.2, t * 1.3))
        )
        flute -= flute.mean()  # ребра і вглиб, і назовні — силует не ширшає
        flute *= smoothstep(0, 0.06, t) * (1 - 0.5 * smoothstep(0.8, 1.0, t))
        wob = rim_wob * (1 - k) + (1 + 0.04 * noise3(ct * 2 + 3, st * 2, t * 3)) * k
        rr = (1 + flute - drape(t) * k) * wob * (sup * k + (1 - k))
        x = cxx + ct * hw_x * rr
        y = st * hw_x * DEPTH_K * rr
        z = np.full(NT, -BELOW_H * t)
        verts.append(np.stack([x, y, z], 1))

    V = np.concatenate(verts, 0)
    # «злам» вершин — кристалічні грані; на лінії води лише по горизонталі
    on_water = np.abs(V[:, 2]) < 1e-6
    above = V[:, 2] > 1e-6
    # кристалічні грані: над водою — дрібніші комірки, зміщення по висоті й назовні;
    # під водою — витягнуті по вертикалі комірки (вертикальні площини), зміщення радіально
    fa = facet_cells(V, 900, 1.0, 7)
    fb = facet_cells(V, 520, 2.6, 11)
    radial = V[:, :2] - np.array([0.25, 0.0])
    rl = np.linalg.norm(radial, axis=1, keepdims=True) + 1e-6
    ramp_w = smoothstep(0.02, 0.5, np.abs(V[:, 2]))  # біля лінії води грані гасимо — без шва
    dr = np.where(above, 0.07 * fa, 0.05 * fb * smoothstep(0, 1.0, rl[:, 0])) * ramp_w
    V[:, :2] += radial / rl * dr[:, None]
    V[:, 2] += np.where(above, 0.09 * fa * ramp_w * smoothstep(0.1, 0.8, V[:, 2]), 0)
    # мікрорельєф для normal map: дрібні зламані грані й «зім'ятість» по всій поверхні
    Xm, Ym, Zm = rot(V[:, 0] * 11.0, V[:, 1] * 11.0, V[:, 2] * 7.0)
    micro = (ridged(Xm, Ym, Zm) - 0.6) * 0.022 + noise3(Xm * 2.1, Ym * 2.1, Zm * 2.1) * 0.008
    V[:, :2] += radial / rl * (micro * ramp_w)[:, None]
    V[:, 2] += np.where(above, micro * 0.6 * ramp_w, 0)
    # дрібна «зім'ята» поверхня під водою
    Xc, Yc, Zc = rot(V[:, 0] * 6.0, V[:, 1] * 6.0, V[:, 2] * 3.0)
    crumple = np.where(above, 0, 0.03 * (ridged(Xc, Yc, Zc) - 0.6)) * ramp_w
    V[:, :2] += radial / rl * crumple[:, None]
    amp = np.where(above, 0.035, 0.04)
    X, Y, Z = rot(V[:, 0] * 2.2, V[:, 1] * 2.2, V[:, 2] * 2.2)
    V[:, 0] += amp * noise3(X, Y, Z + 9)
    V[:, 1] += amp * noise3(X + 4, Y, Z)
    V[:, 2] += np.where(on_water, 0, amp * noise3(X, Y + 7, Z))

    rings = n_top + NY
    faces = []

    def idx(ring, j):
        return ring * NT + (j % NT)

    order = list(range(n_top - 1, -1, -1)) + list(range(n_top, rings))  # центр → вода → вістря
    for a_i, b_i in zip(order[:-1], order[1:]):
        for j in range(NT):
            faces.append((idx(a_i, j), idx(a_i, j + 1), idx(b_i, j + 1), idx(b_i, j)))
    # кришки: центр зверху й вістря знизу — віялом до однієї вершини
    top_c, bot_c = len(V), len(V) + 1
    c_top = V[(n_top - 1) * NT:n_top * NT].mean(0)
    tip = V[(rings - 1) * NT:].mean(0)
    tip[2] = -BELOW_H
    V = np.vstack([V, c_top, tip])
    for j in range(NT):
        faces.append((top_c, idx(n_top - 1, j + 1), idx(n_top - 1, j)))
        faces.append((bot_c, idx(rings - 1, j), idx(rings - 1, j + 1)))
    return V, faces


def make_object(V, faces):
    me = bpy.data.meshes.new("Iceberg")
    me.from_pydata(V.tolist(), [], faces)
    me.validate()
    ob = bpy.data.objects.new("Iceberg", me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    return ob


def decimate(ob, target):
    n0 = len(ob.data.polygons)
    mod = ob.modifiers.new("dec", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = min(1.0, target / n0)
    mod.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # лінія води рівно на площині: вершини, що з'їхали на кілька мм, — назад на z = 0
    me = ob.data
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    co[np.abs(co[:, 2]) < 0.035, 2] = 0.0
    me.vertices.foreach_set("co", co.ravel())
    me.update()
    print(f"[iceberg] decimate {n0} → {len(me.polygons)} tris, {len(me.vertices)} verts")


# ---------------------------------------------------------------- запікання в кольори вершин
# COLOR_0 у GLB: R — відкритість (AO, 1 = відкрито), G — «порожнина» (увігнутість), B — опуклість (гребені).
# three.js читає їх у шейдері: блакить у щілинах і тінях, білий сніг на відкритих гранях, без текстур.


def bake_attributes(ob):
    me = ob.data
    n = len(me.vertices)
    co = np.zeros(n * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    me.update()
    nor = np.zeros(n * 3)
    me.vertices.foreach_get("normal", nor)
    nor = nor.reshape(-1, 3)
    ed = np.zeros(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get("vertices", ed)
    ed = ed.reshape(-1, 2)

    # увігнутість: сусіди «над» дотичною площиною вершини → щілина
    a, b = ed[:, 0], ed[:, 1]
    d = co[b] - co[a]
    s_ = np.zeros(n)
    c_ = np.zeros(n)
    np.add.at(s_, a, (d * nor[a]).sum(1))
    np.add.at(s_, b, (-d * nor[b]).sum(1))
    np.add.at(c_, a, 1)
    np.add.at(c_, b, 1)
    mel = np.linalg.norm(d, axis=1).mean()
    curv = s_ / np.maximum(c_, 1) / mel
    for _ in range(2):  # згладжування по сусідах
        acc = curv.copy()
        np.add.at(acc, a, curv[b])
        np.add.at(acc, b, curv[a])
        curv = acc / (c_ + 1)
    cav = np.clip(curv / 0.35, 0, 1)
    cvx = np.clip(-curv / 0.35, 0, 1)  # опуклість: гребені й ребра — світлі прожилки

    # AO: запікання Cycles у колір вершин
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    setup_cycles_device(sc)
    sc.cycles.samples = 96
    attr = me.color_attributes.new("AO", "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = attr
    if not me.materials:
        mat = bpy.data.materials.new("BakeTmp")
        me.materials.append(mat)
    sc.render.bake.use_selected_to_active = False
    sc.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type="AO")
    ao = np.zeros(n * 4)
    attr.data.foreach_get("color", ao)
    ao = ao.reshape(-1, 4)[:, 0]
    me.color_attributes.remove(attr)
    me.materials.clear()

    col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    data = np.stack([ao, cav, cvx, np.ones(n)], 1)
    col.data.foreach_set("color", data.ravel())
    me.color_attributes.active_color = col
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    print(f"[iceberg] baked AO mean {ao.mean():.2f} (min {ao.min():.2f}), cavity mean {cav.mean():.2f}")


def setup_cycles_device(sc):
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = True
        sc.cycles.device = "GPU"
    except Exception as e:  # noqa: BLE001 — немає GPU, рендеримо на CPU
        print(f"[iceberg] GPU unavailable: {e}")


# ---------------------------------------------------------------- прев'ю (довгий рендер Cycles)


def ice_material():
    """Матеріал для прев'ю за арт-дирекцією: білий лід, холодні тіні, льодовикова блакить у щілинах,
    під водою — приглушений лід «крізь воду», що зникає в серпанку з глибиною."""
    mat = bpy.data.materials.new("Ice")
    mat.use_nodes = True
    nt = mat.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    N = nt.nodes.new
    L = nt.links.new
    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    attr = N("ShaderNodeAttribute")
    attr.attribute_name = "Col"
    sep = N("ShaderNodeSeparateColor")
    geo = N("ShaderNodeNewGeometry")
    xyz = N("ShaderNodeSeparateXYZ")
    L(attr.outputs["Color"], sep.inputs[0])
    L(geo.outputs["Position"], xyz.inputs[0])

    def math(op, a, b=None, clamp=False):
        m = N("ShaderNodeMath")
        m.operation = op
        m.use_clamp = clamp
        for idx, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[idx].default_value = v
            else:
                L(v, m.inputs[idx])
        return m.outputs[0]

    def mix(fac, c1, c2):
        m = N("ShaderNodeMix")
        m.data_type = "RGBA"
        # у Mix кілька однойменних сокетів (Float/Vector/Color) — беремо саме кольорові
        cin = [x for x in m.inputs if x.type == "RGBA"]
        if isinstance(fac, float):
            m.inputs[0].default_value = fac
        else:
            L(fac, m.inputs[0])
        for sock, c in zip(cin, (c1, c2)):
            if isinstance(c, tuple):
                sock.default_value = c
            else:
                L(c, sock)
        return [x for x in m.outputs if x.type == "RGBA"][0]

    # блакить у щілинах: (1 − AO)·1.3 + порожнина·0.9
    blue_k = math("ADD", math("MULTIPLY", math("SUBTRACT", 1.0, sep.outputs["Red"]), 1.3),
                  math("MULTIPLY", sep.outputs["Green"], 0.9), clamp=True)
    above = mix(blue_k, (0.9, 0.94, 1.0, 1), (0.1, 0.3, 0.72, 1))  # лінійні кольори
    # під водою: глибина 0…1 → бірюзовий лід біля поверхні → темна синя вода
    depth = math("DIVIDE", math("MULTIPLY", xyz.outputs["Z"], -1.0), BELOW_H, clamp=True)
    under_ice = mix(depth, (0.03, 0.25, 0.62, 1), (0.005, 0.05, 0.25, 1))
    under = mix(math("MULTIPLY", blue_k, 0.6), under_ice, (0.008, 0.06, 0.28, 1))
    is_under = math("LESS_THAN", xyz.outputs["Z"], 0.0)
    base = mix(is_under, above, under)
    L(base, bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.42
    try:
        bsdf.inputs["Subsurface Weight"].default_value = 0.25
        bsdf.inputs["Subsurface Radius"].default_value = (0.25, 0.45, 0.8)
        bsdf.inputs["Subsurface Scale"].default_value = 0.15
    except KeyError:
        pass
    # під водою — менше блиску
    rough = math("ADD", 0.42, math("MULTIPLY", is_under, 0.3))
    L(rough, bsdf.inputs["Roughness"])
    L(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def render_previews(ob, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    sc = bpy.context.scene
    if FAST:
        sc.render.engine = "BLENDER_EEVEE"
    else:
        sc.render.engine = "CYCLES"
        setup_cycles_device(sc)
        sc.cycles.samples = SAMPLES
        sc.cycles.use_denoising = True
    print(f"[iceberg] render engine {sc.render.engine}, samples {SAMPLES}")
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "AgX"
    world = bpy.data.worlds.new("W")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.5, 0.68, 0.9, 1)  # небо — холодне розсіяне світло в тінях
    bg.inputs[1].default_value = 0.55
    sc.world = world

    ob.data.materials.clear()
    ob.data.materials.append(ice_material())
    for p in ob.data.polygons:
        p.use_smooth = False

    for name, energy, rot in (("Sun", 4.5, (50, 0, 40)), ("Fill", 0.4, (75, 0, -70))):
        li = bpy.data.lights.new(name, "SUN")
        li.energy = energy
        li.color = (1.0, 0.97, 0.92) if name == "Sun" else (0.7, 0.82, 1.0)
        li.angle = math.radians(1.5)
        lo = bpy.data.objects.new(name, li)
        lo.rotation_euler = tuple(math.radians(a) for a in rot)
        sc.collection.objects.link(lo)

    cam = bpy.data.cameras.new("Cam")
    cam_ob = bpy.data.objects.new("Cam", cam)
    sc.collection.objects.link(cam_ob)
    sc.camera = cam_ob

    # 1) фронт орто — як референс
    cam.type = "ORTHO"
    cam.ortho_scale = (ABOVE_H + BELOW_H) * 1.01
    cam_ob.location = (0.0, -30, (ABOVE_H - BELOW_H) / 2)
    cam_ob.rotation_euler = (math.radians(90), 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = 560, round(560 * (ABOVE_H + BELOW_H) / 7.2)
    sc.render.filepath = os.path.join(out_dir, "front.png")
    bpy.ops.render.render(write_still=True)

    # 2) верх крупно (ракурс першого екрана)
    ob.rotation_euler = (0, 0, 0.5)
    cam.type = "PERSP"
    cam.angle = math.radians(30)
    cam_ob.location = (0.3, -14, 1.6)
    cam_ob.rotation_euler = (math.radians(86), 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = 720, 480
    sc.render.filepath = os.path.join(out_dir, "top.png")
    bpy.ops.render.render(write_still=True)

    # 3) під водою
    cam.angle = math.radians(46)
    cam_ob.location = (0.3, -15, -3.2)
    cam_ob.rotation_euler = (math.radians(90), 0, 0)
    sc.render.resolution_x, sc.render.resolution_y = 600, 900
    sc.render.filepath = os.path.join(out_dir, "under.png")
    bpy.ops.render.render(write_still=True)
    ob.rotation_euler = (0, 0, 0)


# ---------------------------------------------------------------- головне


NORMAL_RES = int(arg("--normal-res", 2048))


def bake_normal_map(high, low):
    """Деталі щільної моделі → normal map на легкій моделі (tangent space)."""
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    setup_cycles_device(sc)
    sc.cycles.samples = 1
    bpy.ops.object.select_all(action="DESELECT")
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.002)
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in low.data.polygons:
        p.use_smooth = True

    img = bpy.data.images.new("IceNormal", NORMAL_RES, NORMAL_RES, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    mat = bpy.data.materials.new("Ice")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tex.outputs["Color"], nmap.inputs["Color"])
    low.data.materials.clear()
    low.data.materials.append(mat)
    nt.nodes.active = tex  # ціль запікання (вузол активний, але ще не підключений до BSDF)

    high.hide_render = False
    high.select_set(True)
    low.select_set(True)
    bpy.context.view_layer.objects.active = low
    bk = sc.render.bake
    bk.use_selected_to_active = True
    bk.cage_extrusion = 0.08
    bk.max_ray_distance = 0.25
    bk.normal_space = "TANGENT"
    bk.target = "IMAGE_TEXTURES"
    bk.margin = 8
    bpy.ops.object.bake(type="NORMAL")
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.4
    print(f"[iceberg] normal map baked {NORMAL_RES}px")
    return mat


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    V, faces = build()
    high = make_object(V, faces)
    print(f"[iceberg] dense: {len(high.data.vertices)} verts, {len(high.data.polygons)} tris")
    ob = high.copy()
    ob.data = high.data.copy()
    ob.name = "IcebergLow"
    bpy.context.scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action="DESELECT")
    decimate(ob, TARGET_TRIS)
    co = np.zeros(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    for z0 in (2.0, 0.5, -0.2, -1.2, -3, -5, -7, -8.3):
        sl = co[np.abs(co[:, 2] - z0) < 0.12]
        if len(sl):
            print(f"[iceberg]   z {z0:5.1f}: x {sl[:, 0].min():.2f}…{sl[:, 0].max():.2f}")
    print(f"[iceberg] bounds z {co[:, 2].min():.2f}…{co[:, 2].max():.2f}, x {co[:, 0].min():.2f}…{co[:, 0].max():.2f}")

    mat = bake_normal_map(high, ob)
    high.hide_render = True
    ob.data.materials.clear()
    bake_attributes(ob)
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    bpy.data.objects.remove(high)

    if DO_EXPORT:
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.export_scene.gltf(
            filepath=OUT,
            export_format="GLB",
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_normals=True,  # гладкі нормалі + normal map з деталями щільної моделі
            export_texcoords=True,
            export_materials="EXPORT",
            export_image_format="WEBP",
            export_image_quality=74,
            export_draco_mesh_compression_enable=True,  # декодер: public/draco (з пакета three)
            export_draco_mesh_compression_level=7,
            export_vertex_color="ACTIVE",  # COLOR_0: AO / порожнина
        )
        print(f"[iceberg] exported {OUT} ({os.path.getsize(OUT) / 1024:.0f} KB)")

    if RENDER_DIR:
        render_previews(ob, os.path.abspath(RENDER_DIR))


main()
