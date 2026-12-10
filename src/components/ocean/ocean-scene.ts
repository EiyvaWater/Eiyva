/**
 * «Океан» головної (гілка design/iceberg-3d): справжній 3D-айсберг у воді й занурення під воду при прокрутці.
 * Лише three.js, без додаткових бібліотек і файлів: айсберг — процедурний гранований лід, вода — власний шейдер,
 * під водою — туман, промені світла й частинки, що повільно піднімаються.
 *
 * Камера рухається вниз за прогресом прокрутки (setProgress 0…1): 0 — над водою, айсберг на першому екрані;
 * 1 — глибина, де під текстом лише темна вода, промені й частинки.
 *
 * Кольори — з палітри сайту (CSS-змінні --sky-*, --water-*, --d0…--d3), тож лід і вода «бірюзові» й
 * перемикаються разом зі світлою/темною темою (setTheme).
 * Підключається динамічно з ocean.tsx, тож three.js не потрапляє в основний бандл.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  FogExp2,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  Object3D,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

/** Модель айсберга з Blender (scripts/blender/iceberg.py): ~32k трикутників, лише позиції, лінія води — y = 0. */
const ICEBERG_GLB = "/models/iceberg.glb";
/** Якщо модель не прийшла за цей час — малюємо процедурний айсберг, щоб не тримати постер довго */
const GLB_TIMEOUT_MS = 6000;
/** Масштаб айсберга на вузьких екранах (телефон) */
const NARROW_SCALE = 0.82;

export type OceanQuality = "high" | "low";

export type OceanPalette = {
  skyTop: string;
  skyHorizon: string;
  waterTop: string;
  waterMid: string;
  d0: string;
  d1: string;
  d2: string;
  d3: string;
  /** Колір льоду над водою */
  ice: string;
  /** Лід під водою: біля поверхні й на глибині */
  iceUnder: string;
  iceDeep: string;
};

export type OceanOptions = {
  quality: OceanQuality;
  palette: OceanPalette;
  reducedMotion: boolean;
  onReady: () => void;
  /** висота камери щокадру (y < 0 — під водою) і де на екрані лінія поверхні води (частка висоти від верху) */
  onCamera?: (y: number, waterlineY: number) => void;
  /** Варіант «жива фотографія»: замість 3D-моделі — кадр Higgsfield із картою глибини (паралакс) */
  icePhoto?: boolean;
};

/** «Жива фотографія» айсберга: кадр із прозорим тлом, карта глибини, де на кадрі лінія води (частка висоти від верху) */
const ICE_PHOTO = {
  map: "/media/ocean/ice-clear.v2.webp",
  depth: "/media/ocean/ice-clear-depth.v2.webp",
  waterline: 0.277,
};

/** Висота хвилі в точці (те саме, що у WATER_VERT) — щоб айсберг гойдався разом із водою. */
const WAVES: Array<[number, number, number, number, number]> = [
  // dx, dz (нормалізуються), частота, амплітуда, швидкість
  [1.0, 0.3, 0.55, 0.08, 0.9],
  [-0.4, 1.0, 0.9, 0.05, 1.3],
  [0.7, -0.8, 1.7, 0.025, 1.9],
  [-1.0, -0.2, 3.1, 0.012, 2.6],
];
function waveHeight(x: number, z: number, t: number) {
  let h = 0;
  for (const [dx, dz, f, a, sp] of WAVES) {
    const l = Math.hypot(dx, dz);
    h += a * Math.sin(((x * dx + z * dz) / l) * f + t * sp);
  }
  return h;
}

const PHOTO_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const PHOTO_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uDepth;
  uniform vec2 uOff;
  uniform vec3 uUnderTint;
  uniform vec3 uFogC;
  uniform float uFogD;
  uniform float uNight;
  uniform float uTime;
  uniform float uReveal;
  varying vec2 vUv;
  varying vec3 vWorld;
  // ті самі хвилі, що й у воді (WATER_VERT): лінія води на айсберзі гойдається разом із поверхнею
  float surf(vec2 p, float t) {
    return 0.08 * sin(dot(p, normalize(vec2(1.0, 0.3))) * 0.55 + t * 0.9)
         + 0.05 * sin(dot(p, normalize(vec2(-0.4, 1.0))) * 0.9 + t * 1.3)
         + 0.025 * sin(dot(p, normalize(vec2(0.7, -0.8))) * 1.7 + t * 1.9)
         + 0.012 * sin(dot(p, normalize(vec2(-1.0, -0.2))) * 3.1 + t * 2.6);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  void main() {
    // паралакс за картою глибини (кілька кроків — ближчі частини зсуваються сильніше, далекі менше)
    // глибина гладка (без дрібних деталей), тож одного-двох кроків досить і кадр не «пливе»
    float d0 = texture2D(uDepth, vUv).r;
    vec2 uv = vUv - uOff * (d0 - 0.45);
    float d1 = texture2D(uDepth, uv).r;
    uv = vUv - uOff * (mix(d0, d1, 0.5) - 0.45);
    // під поверхнею лід видно крізь рухливу воду: легке хвилясте заломлення, глибше — сильніше
    float h = surf(vWorld.xz, uTime);
    float dy = vWorld.y - h;
    float subm = smoothstep(0.02, -0.6, dy);
    uv += vec2(
      sin(vWorld.y * 5.0 + uTime * 1.4 + vWorld.x * 1.7),
      cos(vWorld.y * 4.0 - uTime * 1.1 + vWorld.x * 2.3)
    ) * 0.0032 * subm;
    vec4 c = texture2D(uMap, uv);
    if (c.a < 0.03) discard;
    vec3 col = c.rgb;
    // мокра смуга над водою (лід темніший і блискучий) і рвана піна там, де вода торкається льоду
    float wet = step(0.0, dy) * (1.0 - smoothstep(0.0, 0.28, dy));
    col *= 1.0 - 0.14 * wet;
    float n = vnoise(vec2(vWorld.x * 9.0 + uTime * 0.6, vWorld.y * 14.0)) * vnoise(vec2(vWorld.x * 23.0 - uTime * 0.9, uTime * 0.7));
    float foam = (1.0 - smoothstep(0.0, 0.11, abs(dy - 0.02))) * smoothstep(0.12, 0.5, n);
    col = mix(col, vec3(0.94, 0.98, 1.0), foam * 0.9);
    float under = smoothstep(0.05, -0.35, dy);
    // під водою: бірюзово-синій тон товщі, легка каустика зверху, глибше — тоне в колір води
    vec3 tinted = col * uUnderTint * 1.35;
    vec2 cq = vec2(vWorld.x * 1.3 + vWorld.z, vWorld.y * 1.6);
    float cs = sin(cq.x * 2.1 + sin(cq.y * 1.7 + uTime * 0.9)) * sin(cq.y * 2.4 + sin(cq.x * 1.3 - uTime * 0.7));
    tinted += vec3(0.5, 0.8, 1.0) * pow(max(cs, 0.0), 5.0) * (1.0 - smoothstep(-0.2, -3.0, vWorld.y)) * 0.18;
    col = mix(col, tinted, under);
    // ніч: холодне тьмяне світло
    col = mix(col, col * vec3(0.42, 0.52, 0.75), uNight * (1.0 - under * 0.4));
    float fd = length(cameraPosition - vWorld) * uFogD;
    col = mix(col, uFogC, (1.0 - exp(-fd * fd)) * mix(0.8, 0.35, under));
    gl_FragColor = vec4(col, c.a * uReveal);
    #include <colorspace_fragment>
  }
`;

/** Відображення надводної частини айсберга на воді: дзеркально відносно поверхні, у брижах, тане з відстанню. */
const REFL_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uFogC;
  uniform float uNight;
  uniform float uTime;
  uniform float uReveal;
  uniform float uV0;
  uniform float uAbove;
  varying vec2 vUv;
  void main() {
    float d = uV0 - vUv.y; // наскільки нижче поверхні (у частках кадру)
    if (d <= 0.0 || uAbove < 0.01) discard;
    vec2 src = vec2(
      vUv.x + sin(vUv.y * 150.0 + uTime * 2.2) * 0.006 * (0.4 + d * 10.0) + sin(vUv.y * 55.0 - uTime * 1.3) * 0.005,
      uV0 + d + sin(vUv.x * 34.0 + uTime * 1.1) * 0.004 + sin(vUv.x * 90.0 - uTime * 2.0) * 0.0025
    );
    if (src.y > 1.0) discard;
    vec4 c = texture2D(uMap, src);
    // відображення розбите брижами й приглушене: не дзеркальна копія, а відблиск на воді
    float a = c.a * 0.26 * (1.0 - smoothstep(0.0, 0.14, d)) * uAbove * uReveal;
    if (a < 0.01) discard;
    vec3 col = mix(c.rgb * 0.88, uFogC, 0.32);
    col = mix(col, col * vec3(0.42, 0.52, 0.75), uNight);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

/** Плити й текстури Higgsfield (public/media/ocean): небо, товща води, лід. День/ніч — за темою. */
const MEDIA = {
  sky: { day: "/media/ocean/sky-day.webp" },
  under: { day: "/media/ocean/under-day.webp", night: "/media/ocean/under-night.webp" },
  iceAbove: "/media/ocean/ice-above.webp",
  iceUnder: "/media/ocean/ice-under.webp",
};

/* ---------------- Шум для форми льоду (детермінований, без бібліотек) ---------------- */
function hash3(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  const xf = x - xi,
    yf = y - yi,
    zf = z - zi;
  const u = xf * xf * (3 - 2 * xf),
    v = yf * yf * (3 - 2 * yf),
    w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dx = 0; dx <= 1; dx++)
    for (let dy = 0; dy <= 1; dy++)
      for (let dz = 0; dz <= 1; dz++) {
        const wgt = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
        r += wgt * hash3(xi + dx, yi + dy, zi + dz);
      }
  return r * 2 - 1;
}

/* ---------------- Айсберг за референсом (2D-фото з головної) ----------------
 * Над водою — гірський масив: головна вершина трохи правіше центру, нижчі вершини й плечі обабіч,
 * гострі гребені. Під водою — масив у 2,6 раза вищий: найширший одразу під поверхнею, далі звужується
 * в гострий «ромб» з вертикальними ребрами-драпіровками, вістря трохи праворуч.
 */
const BELOW_H = 8.9; // глибина вістря
const EDGE_R = 2.95; // півширина біля лінії води
const SQUASH_Z = 0.8; // айсберг ширший, ніж глибший

/** [x, z, висота, радіус] вершин над водою */
const PEAKS: [number, number, number, number][] = [
  [0.15, 0.0, 3.4, 1.9],
  [-0.35, 0.4, 2.7, 1.45],
  [1.1, -0.2, 2.85, 1.3],
  [-1.45, 0.05, 1.8, 1.2],
  [2.0, 0.25, 1.4, 0.95],
  [0.45, 1.0, 1.9, 1.05],
  [-0.55, -0.95, 2.0, 1.1],
  [-2.3, -0.2, 0.95, 0.85],
  [1.4, 0.9, 1.2, 0.8],
];
const ridged = (x: number, y: number, z: number) => 1 - Math.abs(noise3(x, y, z));

function mountain(x: number, z: number) {
  let h = 0;
  for (const [px, pz, ph, pr] of PEAKS) {
    const d = Math.hypot(x - px, (z - pz) * 1.15) / pr;
    if (d < 1.6) h = Math.max(h, ph * Math.pow(1 - d / 1.6, 1.35));
  }
  // гребені й жолоби на схилах
  const r = ridged(x * 1.5, 0.3, z * 1.5) * 0.55 + ridged(x * 3.3 + 5, 1.7, z * 3.3) * 0.3;
  return h * (0.74 + 0.36 * r);
}
/** Нерівний контур біля лінії води (спільний для верхньої й підводної частин — без шва) */
function edgeR(th: number) {
  const c = Math.cos(th),
    s = Math.sin(th);
  return EDGE_R * (1 + 0.08 * noise3(c * 1.8 + 2, s * 1.8, 0.5) + 0.03 * noise3(c * 5, s * 5, 3.1));
}
/** Зміщення вістря праворуч із глибиною */
const tipShift = (t: number) => 0.5 * Math.pow(t, 1.6);

function topPoint(rho: number, th: number): [number, number, number] {
  const R = edgeR(th) * rho;
  const x = Math.cos(th) * R,
    z = Math.sin(th) * R;
  const fall = MathUtils.smoothstep(1 - rho, 0, 0.2); // до краю схил сходить до води
  const lip = rho < 0.995 ? 0.14 * MathUtils.smoothstep(1 - rho, 0, 0.04) : 0; // низька кромка над водою
  const y = rho >= 1 ? 0 : mountain(x, z) * fall + lip;
  return [x, y, z * SQUASH_Z];
}
function bottomPoint(t: number, th: number): [number, number, number] {
  const c = Math.cos(th),
    s = Math.sin(th);
  const widen =
    t < 0.1
      ? 1 + 0.17 * MathUtils.smoothstep(t, 0, 0.1)
      : 1.17 * Math.pow(Math.max(0, 1 - (t - 0.1) / 0.9), 0.72);
  // вертикальні ребра: шум сильно залежить від кута й слабко — від глибини
  const flute =
    0.2 * (ridged(c * 3.2 + 1, s * 3.2, t * 1.8) - 0.5) + // вертикальні ребра
    0.14 * noise3(c * 1.4 + 8, s * 1.4, t * 1.6) + // великі виступи силуету
    0.08 * noise3(c * 7 + 4, s * 7, t * 6);
  const k = MathUtils.smoothstep(t, 0, 0.05);
  const R = edgeR(th) * widen * (1 + flute * k);
  return [c * R + tipShift(t), -BELOW_H * Math.pow(t, 1.08), s * R * SQUASH_Z];
}

function makeIcebergGeometry(high: boolean) {
  const NT = high ? 88 : 64; // кроки по колу
  const NR = high ? 30 : 22; // кроки до вершини
  const NY = high ? 52 : 34; // кроки в глибину
  const tris: number[] = [];
  const jit = (p: [number, number, number]): [number, number, number] => {
    // детермінований «злам» вершин — кристалічні грані; на лінії води лише по горизонталі
    const a = p[1] > 0 ? 0.07 : 0.1;
    const k = Math.abs(p[1]) < 1e-4 ? 0 : 1;
    return [
      p[0] + a * noise3(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3 + 9),
      p[1] + a * k * noise3(p[0] * 2.3 + 4, p[1] * 2.3, p[2] * 2.3),
      p[2] + a * noise3(p[0] * 2.3, p[1] * 2.3 + 7, p[2] * 2.3),
    ];
  };
  const v = new Vector3(),
    w = new Vector3(),
    n = new Vector3(),
    ctr = new Vector3(),
    ref = new Vector3();
  function push(a: number[], b: number[], c: number[], refFn: (y: number) => Vector3) {
    v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    w.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    n.crossVectors(v, w);
    if (n.lengthSq() < 1e-12) return;
    ctr.set((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
    ref.copy(refFn(ctr.y));
    if (n.dot(ctr.sub(ref)) < 0) tris.push(...a, ...c, ...b);
    else tris.push(...a, ...b, ...c);
  }
  function grid(
    rows: number,
    fn: (i: number, j: number) => [number, number, number],
    refFn: (y: number) => Vector3,
  ) {
    const P: number[][][] = [];
    for (let i = 0; i <= rows; i++) {
      P.push([]);
      for (let j = 0; j < NT; j++) P[i].push(jit(fn(i, j)));
    }
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < NT; j++) {
        const j2 = (j + 1) % NT;
        push(P[i][j], P[i + 1][j], P[i + 1][j2], refFn);
        push(P[i][j], P[i + 1][j2], P[i][j2], refFn);
      }
  }
  const refTop = new Vector3(0, -4, 0);
  grid(
    NR,
    (i, j) => topPoint(1 - i / NR, (j / NT) * Math.PI * 2),
    () => refTop,
  );
  const refB = new Vector3();
  grid(
    NY,
    (i, j) => bottomPoint(i / NY, (j / NT) * Math.PI * 2),
    (y) => refB.set(tipShift(-y / BELOW_H), y, 0),
  );
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(tris), 3));
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- Шейдери ---------------- */
const WATER_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  float wave(vec2 p, vec2 d, float f, float a, float s, out vec2 grad) {
    float ph = dot(p, d) * f + uTime * s;
    grad = d * f * a * cos(ph);
    return a * sin(ph);
  }
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 g1, g2, g3, g4;
    float h = wave(wp.xz, normalize(vec2(1.0, 0.3)), 0.55, 0.08, 0.9, g1)
            + wave(wp.xz, normalize(vec2(-0.4, 1.0)), 0.9, 0.05, 1.3, g2)
            + wave(wp.xz, normalize(vec2(0.7, -0.8)), 1.7, 0.025, 1.9, g3)
            + wave(wp.xz, normalize(vec2(-1.0, -0.2)), 3.1, 0.012, 2.6, g4);
    wp.y += h;
    vec2 g = g1 + g2 + g3 + g4;
    vNormalW = normalize(vec3(-g.x, 1.0, -g.y));
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const WATER_FRAG = /* glsl */ `
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uSky;
  uniform vec3 uSunDir;
  uniform float uNight;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uPlate;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(vNormalW);
    vec3 col;
    float alpha;
    if (cameraPosition.y >= vWorld.y) {
      // над водою: бірюзова гладь, до горизонту — відблиск неба, сонячні іскри
      float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      // уночі гладь темніша за небо біля горизонту — інакше вода й небо зливаються
      col = mix(uShallow * mix(1.0, 0.5, uNight), uSky * mix(1.0, 0.62, uNight), fres * 0.85);
      vec3 H = normalize(V + uSunDir);
      col += vec3(1.0) * pow(max(dot(N, H), 0.0), 220.0) * 1.4 * (1.0 - uNight);
      alpha = mix(0.82, 1.0, fres);
    } else {
      // знизу: поверхня води прозора у «вікні Снелла» (над головою видно небо й верх айсберга),
      // ближче до горизонту — повне внутрішнє відбиття, але лишаємо легку прозорість
      float up = max(dot(-N, -V), 0.0);
      vec3 lit = mix(uShallow * 1.25, vec3(0.86, 1.0, 0.96), 0.25 + 0.5 * pow(up, 3.0));
      col = mix(uShallow * 0.9, lit, 0.4 + 0.6 * up);
      float upness = max(-V.y, 0.0);
      float window = smoothstep(0.42, 0.72, upness + 0.06 * (N.x + N.z));
      col += vec3(0.85, 0.95, 1.0) * exp(-pow((upness - 0.6) * 11.0, 2.0)) * 0.35; // світле кільце вікна
      alpha = mix(0.5, 0.08, window);
    }
    float d = length(cameraPosition - vWorld);
    float fog = clamp(1.0 - exp(-uFogDensity * uFogDensity * d * d), 0.0, 1.0);
    col = mix(col, uFogColor, fog);
    alpha = mix(alpha, 1.0, fog); // далека «стеля» тоне в товщі води — без просвіту неба біля горизонту
    // з плитою товщі води (Higgsfield) далека «стеля» не потрібна: на плиті вже є поверхня, а край площини давав смугу
    if (cameraPosition.y < vWorld.y && uPlate > 0.5) alpha *= 1.0 - smoothstep(5.0, 26.0, d);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }
`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform float uGlow;
  uniform float uNight;
  uniform float uUnder;
  uniform vec3 uFogSky;
  uniform sampler2D uSkyMap;
  uniform float uHasSky;
  uniform sampler2D uUnderMap;
  uniform float uHasUnder;
  uniform float uDepth;
  uniform float uTime;
  varying vec3 vDir;
  // плита на «циліндрі» перед камерою; за межами кадру — дзеркальний повтор (без шва)
  float mirrorU(float u) { return 1.0 - abs(mod(u, 2.0) - 1.0); }
  float starHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  // нічні зорі: рідкі, дрібні, чіткі (процедурно — різкі на будь-якому екрані), ледь мерехтять
  vec3 stars(vec3 d) {
    vec3 acc = vec3(0.0);
    for (int L = 0; L < 2; L++) {
      float sc = L == 0 ? 260.0 : 520.0;
      vec3 sp = d * sc;
      vec3 cell = floor(sp);
      float h = starHash(cell + float(L) * 17.0);
      float thr = L == 0 ? 0.9985 : 0.9972;
      if (h > thr) {
        vec3 c = cell + 0.5 + (vec3(starHash(cell + 1.3), starHash(cell + 2.7), starHash(cell + 4.1)) - 0.5) * 0.6;
        float r = length(sp - c);
        float b = pow((h - thr) / (1.0 - thr), 1.6) * (L == 0 ? 1.6 : 0.8);
        float tw = 0.85 + 0.15 * sin(uTime * (1.0 + 2.0 * starHash(cell + 9.0)) + h * 50.0);
        acc += vec3(0.86, 0.92, 1.0) * b * tw * exp(-r * r * 9.0);
      }
    }
    return acc;
  }
  void main() {
    float az = atan(vDir.x, -vDir.z);
    // камера під водою: усе, що не за поверхнею (погляд униз/вбік), — колір товщі води
    float t = clamp(vDir.y * 1.6, 0.0, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(t, 0.7));
    col += vec3(1.0, 0.98, 0.92) * pow(max(dot(normalize(vDir), uSunDir), 0.0), 64.0) * uGlow;
    // м'яке сяйво над горизонтом
    col += uHorizon * 0.25 * exp(-abs(vDir.y) * 18.0) * (1.0 - 0.75 * uNight);
    // ніч: небо темне, лише вузька холодна смуга над самим горизонтом — відділяє небо від води
    col += vec3(0.16, 0.27, 0.45) * 0.1 * exp(-max(vDir.y, 0.0) * 60.0) * step(0.0, vDir.y) * uNight;
    // ніч: майже чорне небо й рідкі дрібні зорі (без плити)
    if (uNight > 0.5) {
      col = mix(col, vec3(0.0), smoothstep(0.02, 0.35, vDir.y));
      col += stars(normalize(vDir)) * smoothstep(0.03, 0.18, vDir.y);
    }
    // небо Higgsfield: горизонт плити = нижній край; біля самого горизонту — градієнт (зливається з туманом)
    if (uHasSky > 0.5 && vDir.y > -0.02) {
      vec2 suv = vec2(mirrorU(0.5 + az / 2.6), clamp(vDir.y / 0.5, 0.0, 1.0));
      vec3 plate = texture2D(uSkyMap, suv).rgb;
      col = mix(col, plate, smoothstep(0.0, 0.07, vDir.y));
      col += vec3(1.0, 0.98, 0.92) * pow(max(dot(normalize(vDir), uSunDir), 0.0), 64.0) * uGlow * 0.6;
    }
    // під водою небо видно лише крізь поверхню над головою; біля горизонту погляд проходить повз край
    // площини води — там тільки колір товщі води (інакше виникала світла смуга-«розріз»)
    if (uUnder > 0.5) {
      if (uHasUnder > 0.5) {
        // товща води Higgsfield (промені, частинки); глибше — тоне в колір води
        vec2 uuv = vec2(mirrorU(0.5 + az / 1.9), clamp(0.56 + vDir.y * 0.8, 0.0, 1.0));
        col = mix(texture2D(uUnderMap, uuv).rgb, uFogSky, uDepth);
      } else {
        col = mix(uFogSky, col, smoothstep(0.12, 0.35, vDir.y));
      }
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
const RAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const RAY_FRAG = /* glsl */ `
  uniform float uOpacity;
  uniform float uTime;
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    float edge = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
    float fall = pow(vUv.y, 1.6);
    // біля поверхні промінь плавно «народжується» — без різкого краю там, де він входить у воду
    fall *= smoothstep(1.0, 0.955, vUv.y) * (0.75 + 0.25 * sin(vUv.x * 9.0 + uTime * 0.5 + uSeed * 4.0));
    float flick = 0.75 + 0.25 * sin(uTime * 0.6 + uSeed * 6.0);
    gl_FragColor = vec4(vec3(0.85, 1.0, 0.96), edge * fall * uOpacity * flick);
  }
`;
const DUST_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  attribute float aSeed;
  varying float vFade;
  void main() {
    vec3 p = position;
    p.y = mod(p.y + uTime * (0.12 + aSeed * 0.18) + 30.0, 30.0) - 30.0; // від −30 до 0, повільно вгору
    p.x += sin(uTime * 0.3 + aSeed * 12.0) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aSeed) / -mv.z;
    vFade = smoothstep(0.0, -1.2, p.y) * smoothstep(-30.0, -24.0, p.y);
  }
`;
const DUST_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(c));
    gl_FragColor = vec4(vec3(0.85, 1.0, 0.96), a * vFade * uOpacity);
  }
`;

/* ---------------- Лід: налаштування кольору й допоміжні функції ----------------
 * Числа нижче — «ручки» для підстроювання вигляду айсберга (лінійний простір кольорів).
 */
const ICE_GLSL_LIB = /* glsl */ `
  // над водою
  const vec3 SHADOW_TINT = vec3(0.48, 0.66, 0.97);   // холодні тіні від неба
  const vec3 SUN_TINT = vec3(1.0, 0.99, 0.97);    // ледь теплі освітлені грані
  const vec3 CREVICE_BLUE = vec3(0.18, 0.45, 0.95); // льодовикова синь у тріщинах
  const float CREVICE_STRENGTH = 0.85;
  const float SNOW_STRENGTH = 0.55;
  const vec3 ICE_GLOW = vec3(0.35, 0.7, 1.0);       // просвічування тонких країв
  const float TRANSLUCENCY = 0.14;
  const float SAT_ABOVE = 1.0;
  // під водою
  const vec3 RIDGE_LIGHT = vec3(0.6, 0.88, 1.0);    // світлі бірюзові гребені й прожилки
  const float RIDGE_STRENGTH = 0.5;
  const float RECESS_DARK = 0.3;                   // темрява заглибин (частка uIceDeep)
  const float VEIN_STRENGTH = 0.45;
  const float SAT_UNDER = 1.05;
  const float FACE_JITTER = 0.0;                    // різниця тону між гранями (з normal map не потрібна)
  float iceHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float iceNoise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(iceHash(i), iceHash(i + vec3(1, 0, 0)), f.x), mix(iceHash(i + vec3(0, 1, 0)), iceHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(iceHash(i + vec3(0, 0, 1)), iceHash(i + vec3(1, 0, 1)), f.x), mix(iceHash(i + vec3(0, 1, 1)), iceHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float iceLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

/* ---------------- Сцена ----------------
 * Одна сцена на вкладку: при переході між мовами (uk ↔ ru) сторінка перемонтовується, але полотно,
 * модель і скомпільовані шейдери лишаються — 3D з'являється миттєво, без «сайт ще не готовий».
 */
type SceneInstance = ReturnType<typeof createScene>;
let instance: SceneInstance | null = null;

export function mountOceanScene(host: HTMLElement, opts: OceanOptions) {
  if (instance && instance.quality === opts.quality && instance.icePhoto === !!opts.icePhoto)
    instance.attach(host, opts);
  else {
    instance?.destroy();
    instance = createScene(host, opts);
  }
  return instance.api;
}

function createScene(host0: HTMLElement, opts0: OceanOptions) {
  let host = host0;
  let opts = opts0;
  const high = opts.quality === "high";
  const renderer = new WebGLRenderer({ antialias: high, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  // роздільність: стеля 1.5 (на ретіні різниці майже не видно, а пікселів утричі менше, ніж при 2.0);
  // далі адаптивно — якщо кадри не встигають, знижуємо, коли знову легко — повертаємо
  // телефони (low) мають екрани 2–3×: при стелі 1 картинка була вдвічі-втричі розмитою.
  // Тепер до 2× і там; якщо телефон не тягне — адаптивна якість нижче сама знизить
  const maxDpr = Math.min(window.devicePixelRatio || 1, high ? 1.5 : 2);
  let resScale = 1;
  renderer.setPixelRatio(maxDpr);
  const canvas = renderer.domElement;
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .35s ease";
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 400);
  const sunDir = new Vector3(0.55, 0.62, 0.5).normalize(); // світло справа, як на фото
  const nightU = { value: 0 };

  const C = {
    skyTop: new Color(),
    skyHorizon: new Color(),
    waterTop: new Color(),
    waterMid: new Color(),
    d0: new Color(),
    d1: new Color(),
    d2: new Color(),
    d3: new Color(),
    ice: new Color(),
    iceUnder: new Color(),
    iceDeep: new Color(),
  };

  // небо
  const skyMat = new ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: C.skyTop },
      uHorizon: { value: C.skyHorizon },
      uSunDir: { value: sunDir },
      uGlow: { value: 0.35 },
      uNight: nightU,
      uUnder: { value: 0 },
      uFogSky: { value: new Color() },
      uSkyMap: { value: null as Texture | null },
      uHasSky: { value: 0 },
      uUnderMap: { value: null as Texture | null },
      uHasUnder: { value: 0 },
      uDepth: { value: 0 },
      uTime: { value: 0 },
    },
  });
  const sky = new Mesh(new SphereGeometry(200, 32, 16), skyMat);
  scene.add(sky);

  // світло
  const hemi = new HemisphereLight(0xffffff, 0x0a6660, 0.75);
  scene.add(hemi);
  const sun = new DirectionalLight(0xfffaf0, 3.2);
  sun.position.copy(sunDir).multiplyScalar(20);
  scene.add(sun);

  // відбиття для льоду: невелика сцена з тим самим небом
  const pmrem = new PMREMGenerator(renderer);
  const envScene = new Scene();
  const envSky = new Mesh(new SphereGeometry(10, 32, 16), skyMat);
  envScene.add(envSky);
  let envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;

  // плити й текстури Higgsfield: вантажаться у фоні, сцена працює й без них (градієнти)
  const texLoader = new TextureLoader();
  const plates: Partial<Record<"skyDay" | "underDay" | "underNight", Texture>> = {};
  const loadTex = (src: string, onLoad: (t: Texture) => void, repeat = false) =>
    texLoader.load(src, (t) => {
      if (disposed) return t.dispose();
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
      onLoad(t);
      renderer.initTexture(t); // завантажити в GPU одразу, а не в мить, коли вперше знадобиться (ривок при скролі)
      applyPlates();
      render();
    });
  let nightNow = false;
  function applyPlates() {
    const sk = nightNow ? undefined : plates.skyDay; // ніч — процедурне чорне небо із зорями
    const un = nightNow ? plates.underNight : plates.underDay;
    skyMat.uniforms.uSkyMap.value = sk ?? null;
    skyMat.uniforms.uHasSky.value = sk ? 1 : 0;
    skyMat.uniforms.uUnderMap.value = un ?? null;
    skyMat.uniforms.uHasUnder.value = un ? 1 : 0;
    waterUniforms.uPlate.value = un ? 1 : 0;
  }
  loadTex(MEDIA.sky.day, (t) => (plates.skyDay = t));
  loadTex(MEDIA.under.day, (t) => (plates.underDay = t));
  loadTex(MEDIA.under.night, (t) => (plates.underNight = t));
  let iceTexLeft = 2;
  const iceLoaded = () => {
    if (--iceTexLeft === 0) iceUniforms.uIceTex.value = 1;
  };
  // текстури 3D-моделі (≈1,3 МБ) потрібні лише варіанту ?ice=mesh — у «живому фото» їх не вантажимо
  if (!opts.icePhoto) {
    loadTex(MEDIA.iceAbove, (t) => ((iceUniforms.uIceA.value = t), iceLoaded()), true);
    loadTex(MEDIA.iceUnder, (t) => ((iceUniforms.uIceB.value = t), iceLoaded()), true);
  }

  // айсберг
  const iceMat = new MeshPhysicalMaterial({
    color: C.ice,
    // сніг і старий лід матові: без лаку, блиску й дзеркальних відбиттів — інакше виглядає як пластик
    roughness: 0.82,
    metalness: 0,
    flatShading: true,
    specularIntensity: 0.35,
    envMapIntensity: 0.3,
  });
  const iceUniforms = {
    uSunDirIce: { value: sunDir },
    uIceUnder: { value: C.iceUnder },
    uIceDeep: { value: C.iceDeep },
    uTime: { value: 0 },
    // власний, слабший туман для льоду: туман сцени під водою з'їдав увесь контраст граней
    uFogC: { value: new Color() },
    uFogD: { value: 0 },
    uNightIce: nightU,
    uIceA: { value: null as Texture | null },
    uIceB: { value: null as Texture | null },
    uIceTex: { value: 0 },
  };
  iceMat.fog = false;
  iceMat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, iceUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <begin_vertex>",
        // під водою контур ледь «пливе» — як крізь товщу води з течією
        "#include <begin_vertex>\nfloat uw = smoothstep(0.0, -1.5, transformed.y);\ntransformed.x += uw * 0.045 * sin(uTime * 1.1 + transformed.y * 1.7);\ntransformed.z += uw * 0.035 * sin(uTime * 0.9 + transformed.y * 2.3 + 1.3);",
      )
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 aIce;\nuniform float uTime;\nvarying vec3 vIceW;\nvarying vec3 vIceO;\nvarying vec3 vIce;",
      )
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvIceW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvIceO = transformed;\nvIce = aIce;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vIceW;\nvarying vec3 vIceO;\nvarying vec3 vIce;\n" +
          ICE_GLSL_LIB +
          "\nuniform vec3 uSunDirIce;\nuniform vec3 uIceUnder;\nuniform vec3 uIceDeep;\nuniform float uTime;\nuniform vec3 uFogC;\nuniform float uFogD;\nuniform float uNightIce;\nuniform sampler2D uIceA;\nuniform sampler2D uIceB;\nuniform float uIceTex;\nvec3 triIce(sampler2D t, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z); return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }",
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        // Лінійний простір, до тонмапінгу й туману: туман сцени накладеться сам, і айсберг «тоне» в тій самій
        // атмосфері/воді, що й усе довкола. vIce — запечене в Blender: r — відкритість (AO), g — порожнина.
        float ao = vIce.r;   // відкритість (запечений AO)
        float cav = vIce.g;  // увігнутість
        float cvx = vIce.b;  // опуклість (гребені)
        vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
        vec3 pO = vIceO;     // координати моделі: візерунки «прикріплені» до льоду й не пливуть
        float under = smoothstep(0.05, -0.4, vIceW.y);
        float faceJit = (iceHash(floor(nW * 11.0)) - 0.5) * FACE_JITTER;
        float n1 = iceNoise(pO * 1.7);
        float n2 = iceNoise(pO * vec3(5.0, 1.2, 5.0) + 7.0);

        // ---------- НАД ВОДОЮ: білий лід, холодні блакитні тіні, синь у тріщинах, сніг на гребенях ----------
        // (дрібні деталі тепер дає normal map, тож тут — лише колір)
        float sunK = smoothstep(-0.05, 0.7, dot(nW, uSunDirIce));
        vec3 aboveC = gl_FragColor.rgb * mix(SHADOW_TINT, SUN_TINT, sunK) * (1.0 + faceJit);
        // синь у тріщинах: дрібне — з normal map (чітко по рельєфу), велике — з вершинного AO, але слабко
        // (вершинні значення на великих трикутниках розмазувалися «плямами фарби»)
        vec3 nGeo = normalize((vec4(nonPerturbedNormal, 0.0) * viewMatrix).xyz);
        float detail = smoothstep(0.06, 0.3, 1.0 - dot(nW, nGeo));
        float detailShade = detail * (1.0 - smoothstep(0.0, 0.6, dot(nW, uSunDirIce)));
        float blueK = clamp(smoothstep(0.35, 1.0, (1.0 - ao) * 1.2 + cav * 0.8) * 0.6 + detailShade * 0.55, 0.0, 1.0);
        aboveC = mix(aboveC, aboveC * CREVICE_BLUE, blueK * CREVICE_STRENGTH);
        float snow = clamp(smoothstep(0.5, 0.9, nW.y) * ao + cvx * 0.6, 0.0, 1.0);
        aboveC = mix(aboveC, max(aboveC, vec3(0.93, 0.96, 1.0) * mix(0.75, 1.0, sunK)), snow * SNOW_STRENGTH);
        // неоднорідність, як у справжнього льоду: великі плями, середні й дрібне «зерно» снігу
        float nM = iceNoise(pO * 2.6 + 11.0);
        aboveC *= 0.96 + 0.06 * nM; // ледь помітна неоднорідність, без «рваних» плям
        // круті свіжі сколи — відкритий щільний лід, блакитніший за сніг на пологих місцях
        float steepK = 1.0 - smoothstep(0.3, 0.75, nW.y);
        aboveC = mix(aboveC, aboveC * vec3(0.8, 0.9, 1.0), steepK * 0.3);
        float back = pow(clamp(dot(-nW, uSunDirIce) * 0.5 + 0.5, 0.0, 1.0), 3.0);
        aboveC += ICE_GLOW * TRANSLUCENCY * back * (1.0 - sunK);
        // день: лід лишається білим, але тіньові боки — насичено-блакитні (як уночі, лише світліше)
        float day = 1.0 - uNightIce;
        aboveC = mix(aboveC, aboveC * vec3(0.55, 0.72, 1.0), (1.0 - sunK) * 0.55 * day);
        aboveC = mix(vec3(iceLum(aboveC)), aboveC, SAT_ABOVE);
        // текстура льоду Higgsfield (тріпланарно, «прикріплена» до моделі): тріщини, прожилки, зерно снігу
        if (uIceTex > 0.5) {
          vec3 tA = triIce(uIceA, pO * 0.36, nGeo);
          float lA = iceLum(tA);
          vec3 chA = tA / max(lA, 0.05);
          // контраст відносно «білого» снігу: тріщини темніють і синіють, сніг лишається білим
          float dA = clamp(1.0 + (lA - 0.82) * 1.9, 0.35, 1.12);
          aboveC = mix(aboveC, aboveC * dA * mix(vec3(1.0), chA, 0.75), 0.9);
        }

        // ---------- ПІД ВОДОЮ: бірюзові гребені, синь у заглибинах, прожилки, градієнт глибини ----------
        float depthK = smoothstep(-0.2, -7.5, vIceW.y);
        float diff = max(dot(nW, normalize(vec3(0.5, 0.62, 0.6))), 0.0);
        vec3 turq = uIceUnder * vec3(0.82, 1.05, 1.0);
        vec3 midB = mix(uIceUnder, uIceDeep, 0.65);
        vec3 deepB = uIceDeep * 0.42;
        vec3 baseU = depthK < 0.45 ? mix(turq, midB, depthK / 0.45) : mix(midB, deepB, (depthK - 0.45) / 0.55);
        // м'яке розсіяне світло під водою (лід розсіює, а не блищить) + плями різної щільності льоду
        vec3 iceC = baseU * (0.5 + 0.8 * diff);
        float uL = iceNoise(pO * vec3(0.8, 0.4, 0.8) + 5.0), uM = iceNoise(pO * 2.8 + 2.0);
        iceC *= 0.84 + 0.22 * uM;
        iceC = mix(iceC, RIDGE_LIGHT * baseU * 1.6, pow(uL, 3.0) * 0.35 * (1.0 - depthK * 0.6));
        iceC = mix(iceC, uIceDeep * RECESS_DARK, clamp(cav * 0.85 + (1.0 - ao) * 0.6, 0.0, 1.0));
        iceC = mix(iceC, RIDGE_LIGHT, cvx * RIDGE_STRENGTH * (1.0 - depthK * 0.6));
        // мармурові прожилки (бульбашки повітря) уздовж вертикальних ребер
        float w = iceNoise(pO * vec3(1.3, 0.35, 1.3)) * 2.2;
        float v1 = pow(1.0 - abs(sin(pO.x * 3.1 + pO.z * 2.3 + w)), 16.0);
        float v2 = pow(1.0 - abs(sin(pO.x * 5.3 - pO.z * 4.1 + w * 1.7 + 2.0)), 26.0);
        float veins = (v1 + 0.6 * v2) * (0.5 + 0.5 * n1);
        iceC += RIDGE_LIGHT * veins * VEIN_STRENGTH * (1.0 - depthK * 0.75) * (0.35 + diff);
        vec2 cq = vec2(vIceW.x + vIceW.z * 0.7, vIceW.y * 1.3) * 1.7;
        float cs = sin(cq.x * 2.1 + sin(cq.y * 1.7 + uTime * 0.9)) * sin(cq.y * 2.4 + sin(cq.x * 1.3 - uTime * 0.7));
        iceC += vec3(0.5, 0.8, 1.0) * pow(max(cs, 0.0), 5.0) * (1.0 - smoothstep(-0.2, -3.0, vIceW.y)) * 0.2;
        if (uIceTex > 0.5) {
          vec3 tB = triIce(uIceB, pO * 0.2, nGeo);
          float lB = iceLum(tB);
          vec3 chB = tB / max(lB, 0.05);
          iceC = mix(iceC, iceC * (0.55 + 0.75 * lB) * mix(vec3(1.0), chB, 0.45), 0.75);
        }
        iceC = mix(vec3(iceLum(iceC)), iceC, SAT_UNDER);
        iceC = mix(iceC, uFogC, 0.2 * depthK);

        vec3 col = mix(aboveC, iceC, under);
        // лінія води: тонка піна, мокра темніша смуга над нею, зеленкуватіший темніший лід одразу під нею
        float wy = vIceW.y - 0.02 * sin(vIceW.x * 3.0 + uTime);
        float foam = 1.0 - smoothstep(0.0, 0.05, abs(wy - 0.025));
        float wet = (1.0 - smoothstep(0.05, 0.32, wy)) * step(0.0, wy);
        col *= 1.0 - 0.2 * wet;
        col *= mix(vec3(1.0), vec3(0.82, 0.94, 0.9), (1.0 - smoothstep(-0.7, 0.0, wy)) * step(wy, 0.0));
        col = mix(col, vec3(0.92, 0.96, 1.0), foam * 0.55);
        // край силуету м'яко переходить у колір повітря/води; далечінь — власний слабший туман
        vec3 Vd = normalize(cameraPosition - vIceW);
        float rim = pow(1.0 - abs(dot(nW, Vd)), 3.0);
        col = mix(col, uFogC, rim * mix(0.25, 0.12, under));
        float fd = length(cameraPosition - vIceW) * uFogD;
        col = mix(col, uFogC, (1.0 - exp(-fd * fd)) * mix(1.0, 0.3, under));
        gl_FragColor.rgb = col;`,
      );
  };
  // Геометрія приходить з GLB; до того сцена вже показує небо й воду, а айсберг потім спливає.
  // Не завантажилась або завантажується надто довго — процедурний айсберг (makeIcebergGeometry).
  const iceberg = new Mesh(new BufferGeometry(), iceMat);
  iceberg.visible = false; // небо й вода малюються одразу, айсберг — коли прийде модель
  const iceGroup = new Group();
  iceGroup.add(iceberg);
  iceGroup.rotation.y = 0.5;
  scene.add(iceGroup);
  let iceReady = false;

  // ---------- варіант «жива фотографія» ----------
  const photoMode = !!opts.icePhoto;
  const photoU = {
    uMap: { value: null as Texture | null },
    uDepth: { value: null as Texture | null },
    uOff: { value: new Vector2() },
    uUnderTint: { value: C.iceUnder },
    uFogC: { value: new Color() },
    uFogD: { value: 0 },
    uNight: nightU,
    uTime: { value: 0 },
    uReveal: { value: 0 },
  };
  const reflU = {
    uMap: photoU.uMap,
    uFogC: photoU.uFogC,
    uNight: nightU,
    uTime: photoU.uTime,
    uReveal: photoU.uReveal,
    uV0: { value: 0.3 },
    uAbove: { value: 1 },
  };
  const sway = { roll: 0, lift: 0 }; // згладжене гойдання кадру на хвилях
  // висота прямого зрізу кадру (ватерлінія на фото) відносно поверхні: компроміс між висотою айсберга і помітністю зрізу
  // (+0,035 — зріз над водою, видно пряму лінію; −0,006 — лінії нема, але айсберг занизько; 0,012 — ледь помітний край, хвилі й піна його прикривають)
  const PHOTO_LIFT = 0.012;
  const PHOTO_H = 10.5; // висота кадру у світових одиницях (айсберг на кадрі ≈ розмір 3D-моделі)
  const photo = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: PHOTO_VERT,
      fragmentShader: PHOTO_FRAG,
      uniforms: photoU,
      transparent: true,
      depthWrite: true,
    }),
  );
  photo.renderOrder = 1; // до води: поверхня ляже зверху на підводну частину
  photo.visible = false;
  scene.add(photo);
  // відображення — та сама площина, малюється поверх води (після неї) і лише нижче поверхні
  const refl = new Mesh(
    photo.geometry,
    new ShaderMaterial({
      vertexShader: PHOTO_VERT,
      fragmentShader: REFL_FRAG,
      uniforms: reflU,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  refl.renderOrder = 2.5;
  refl.visible = false;
  scene.add(refl);
  if (photoMode) {
    let left = 2;
    const done = () => {
      if (--left > 0) return;
      const img = photoU.uMap.value?.image as { width: number; height: number } | undefined;
      const aspect = img ? img.width / img.height : 0.75;
      photo.scale.set(PHOTO_H * aspect, PHOTO_H, 1);
      photo.visible = true;
      iceReady = true;
    };
    texLoader.load(ICE_PHOTO.map, (t) => {
      if (disposed) return t.dispose();
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      photoU.uMap.value = t;
      renderer.initTexture(t);
      done();
    });
    texLoader.load(ICE_PHOTO.depth, (t) => {
      if (disposed) return t.dispose();
      photoU.uDepth.value = t;
      renderer.initTexture(t);
      done();
    });
  }
  let iceSet = false;
  let disposed = false;
  function setIceGeometry(geo: BufferGeometry) {
    if (disposed || iceSet) {
      geo.dispose();
      return;
    }
    iceSet = true;
    // запечені AO/порожнина (COLOR_0 з Blender) → aIce; у процедурного запасного варіанта — нейтральні значення
    const baked = geo.getAttribute("color");
    if (baked) {
      geo.setAttribute("aIce", baked);
      geo.deleteAttribute("color");
    } else if (!geo.getAttribute("aIce")) {
      const n = geo.getAttribute("position").count;
      const neutral = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) neutral.set([0.85, 0.1, 0.1], i * 3);
      geo.setAttribute("aIce", new BufferAttribute(neutral, 3));
    }
    iceberg.geometry.dispose();
    iceberg.geometry = geo;
    // шейдер льоду й normal map готуються у фоні (паралельна компіляція), а не в кадрі прокрутки —
    // інакше перша поява айсберга давала «підвисання» при швидкому скролі одразу після завантаження
    iceberg.visible = !photoMode;
    const compiling = renderer.compileAsync(scene, camera);
    iceberg.visible = false;
    if (iceMat.normalMap) renderer.initTexture(iceMat.normalMap);
    compiling
      .catch(() => undefined)
      .then(() => {
        if (disposed) return;
        iceberg.visible = !photoMode;
        if (!photoMode) iceReady = true;
        render();
      });
  }
  const fallback = () => setIceGeometry(makeIcebergGeometry(high));
  // модель айсберга (glb + декодер Draco) — теж лише для ?ice=mesh
  const glbTimer = photoMode ? 0 : window.setTimeout(fallback, GLB_TIMEOUT_MS);
  // модель стиснута Draco; декодер (wasm) — копія з node_modules/three/examples/jsm/libs/draco у public/draco
  if (!photoMode) {
    const draco = new DRACOLoader().setDecoderPath("/draco/").setDecoderConfig({ type: "wasm" });
    new GLTFLoader()
      .setDRACOLoader(draco)
      .loadAsync(ICEBERG_GLB)
      .finally(() => draco.dispose())
      .then((gltf) => {
        let geo: BufferGeometry | null = null;
        let srcMat: MeshStandardMaterial | null = null;
        gltf.scene.traverse((o) => {
          if (!geo && (o as Mesh).isMesh) {
            geo = (o as Mesh).geometry as BufferGeometry;
            srcMat = (o as Mesh).material as MeshStandardMaterial;
          }
        });
        if (!geo) throw new Error("iceberg.glb: no mesh");
        const g = geo as BufferGeometry;
        if (!g.getAttribute("normal")) g.computeVertexNormals();
        // normal map, запечена з щільної моделі (~400k трикутників): гладке затінення + дрібні деталі
        const nm = (srcMat as MeshStandardMaterial | null)?.normalMap;
        if (nm) {
          iceMat.normalMap = nm;
          iceMat.normalScale
            .copy((srcMat as unknown as MeshStandardMaterial).normalScale)
            .multiplyScalar(0.75);
          iceMat.flatShading = false;
          iceMat.needsUpdate = true;
        }
        window.clearTimeout(glbTimer);
        setIceGeometry(g);
      })
      .catch(() => {
        window.clearTimeout(glbTimer);
        fallback();
      });
  }

  // вода
  const waterUniforms = {
    uTime: { value: 0 },
    uShallow: { value: C.waterTop },
    uDeep: { value: C.d1 },
    uSky: { value: C.skyHorizon },
    uSunDir: { value: sunDir },
    uNight: nightU,
    uFogColor: { value: new Color() },
    uFogDensity: { value: 0.01 },
    uPlate: { value: 0 },
  };
  const waterGeo = new PlaneGeometry(220, 220, high ? 160 : 80, high ? 160 : 80);
  waterGeo.rotateX(-Math.PI / 2);
  const water = new Mesh(
    waterGeo,
    new ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: waterUniforms,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  water.renderOrder = 2;
  scene.add(water);

  // промені під водою
  const rays: Mesh[] = [];
  const rayGeo = new PlaneGeometry(1, 1);
  rayGeo.translate(0, -0.5, 0); // верх — біля поверхні
  for (let i = 0; i < (high ? 7 : 4); i++) {
    const m = new ShaderMaterial({
      vertexShader: RAY_VERT,
      fragmentShader: RAY_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 }, uSeed: { value: i / 7 } },
    });
    const ray = new Mesh(rayGeo, m);
    ray.scale.set(1.2 + (i % 3) * 0.9, 34, 1);
    ray.position.set(-9 + i * 3.1, 0, -4 + (i % 2) * 5);
    ray.rotation.z = -0.32 + (i % 3) * 0.06;
    ray.renderOrder = 3;
    rays.push(ray);
    scene.add(ray);
  }

  // частинки
  const N = high ? 1100 : 450;
  const dustPos = new Float32Array(N * 3);
  const dustSeed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 26;
    dustPos[i * 3 + 1] = -Math.random() * 30;
    dustPos[i * 3 + 2] = -6 + Math.random() * 18;
    dustSeed[i] = Math.random();
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new BufferAttribute(dustPos, 3));
  dustGeo.setAttribute("aSeed", new BufferAttribute(dustSeed, 1));
  const dustUniforms = {
    uTime: { value: 0 },
    uSize: { value: 34 * renderer.getPixelRatio() },
    uOpacity: { value: 0 },
  };
  const dust = new Points(
    dustGeo,
    new ShaderMaterial({
      vertexShader: DUST_VERT,
      fragmentShader: DUST_FRAG,
      uniforms: dustUniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  dust.renderOrder = 4;
  scene.add(dust);

  const fog = new FogExp2(0xffffff, 0.01);
  scene.fog = fog;

  /* ---------- палітра ---------- */
  function setTheme(p: OceanPalette) {
    C.skyTop.set(p.skyTop);
    C.skyHorizon.set(p.skyHorizon);
    C.waterTop.set(p.waterTop);
    C.waterMid.set(p.waterMid);
    C.d0.set(p.d0);
    C.d1.set(p.d1);
    C.d2.set(p.d2);
    C.d3.set(p.d3);
    C.ice.set(p.ice);
    C.iceUnder.set(p.iceUnder);
    C.iceDeep.set(p.iceDeep);
    iceMat.color.copy(C.ice);
    // ніч (темна тема): холодне місячне світло замість сонця
    const night = C.skyTop.getHSL({ h: 0, s: 0, l: 0 }).l < 0.12;
    hemi.color.set(night ? 0x9cc0f0 : 0xdcefff);
    hemi.groundColor.copy(C.iceUnder).multiplyScalar(night ? 0.5 : 1.0);
    hemi.intensity = night ? 0.6 : 0.6;
    sun.color.set(night ? 0xd6e6ff : 0xfffaf0);
    sun.intensity = night ? 2.0 : 3.2;
    skyMat.uniforms.uGlow.value = night ? 0.12 : 0.35;
    nightU.value = night ? 1 : 0;
    nightNow = night;
    applyPlates();
    iceMat.envMapIntensity = night ? 0.18 : 0.3;
    const underNow = skyMat.uniforms.uUnder.value;
    skyMat.uniforms.uUnder.value = 0; // відбиття — завжди від неба
    envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02);
    skyMat.uniforms.uUnder.value = underNow;
    scene.environment = envRT.texture;
    render();
  }

  /* ---------- розмір і камера ---------- */
  let narrow = false;
  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = camera.aspect < 0.85;
    camera.fov = narrow ? 52 : 40;
    // телефон: айсберг трохи менший, щоб під водою масив не займав увесь екран за текстом
    iceGroup.scale.setScalar(narrow ? NARROW_SCALE : 1);
    camera.updateProjectionMatrix();
    render();
  }

  /* ---------- прогрес і кадр ---------- */
  let target = 0;
  let progress = 0;
  const pointer = { x: 0, y: 0 };
  const ptr = { x: 0, y: 0 }; // згладжений курсор: камера й паралакс рухаються плавно, без ривків
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener("pointermove", onPointer, { passive: true });

  const tmpColor = new Color();
  const look = new Vector3();
  const hzV = new Vector3();
  let t0 = performance.now();
  let time = 0;

  let lastUnderK = -1;
  let reveal = opts.reducedMotion ? 1 : 0;
  function frame(dt: number) {
    time += opts.reducedMotion ? 0 : dt;
    // коротке згладжування (~70 мс): камера йде за прокруткою майже без запізнення
    progress += (target - progress) * (1 - Math.exp(-dt * 15));
    const p = opts.reducedMotion ? target : progress;

    // камера: над водою дивиться на айсберг, далі опускається під воду й у глибину
    const camY = MathUtils.lerp(narrow ? 1.35 : 1.15, -17, MathUtils.smoothstep(p, 0, 1) * 0.35 + p * 0.65);
    const camX = narrow ? 0.15 : 1.2;
    // на телефоні під водою камера відходить назад: видно весь масив, а не «стіну» граней впритул
    const camZ = narrow ? MathUtils.lerp(14, 19.5, MathUtils.smoothstep(p, 0.04, 0.3)) : 12.5;
    ptr.x += (pointer.x - ptr.x) * 0.06;
    ptr.y += (pointer.y - ptr.y) * 0.06;
    camera.position.set(camX + ptr.x * 0.35, camY - ptr.y * 0.15, camZ);
    look.set(narrow ? 0.1 : -2.2, camY - (camY > 0 ? 0.55 : 0.9), 0);
    camera.lookAt(look);

    // перша поява (холодне завантаження): айсберг м'яко спливає з води; далі — повільно погойдується
    // айсберг на місці з першого кадру сцени (без «спливання» з води) — лише коротке м'яке проявлення
    if (iceReady && reveal < 1) reveal = Math.min(1, reveal + dt / 0.35);
    // плавання: дві повільні хвилі різної частоти — айсберг то трохи спливає, то осідає
    iceGroup.position.y = Math.sin(time * 0.45) * 0.07 + Math.sin(time * 0.83 + 1.1) * 0.03;
    iceGroup.rotation.y = 0.5 + Math.sin(time * 0.12) * 0.06;
    iceGroup.rotation.z = Math.sin(time * 0.3) * 0.012;
    if (photoMode && photo.visible) {
      const sc = narrow ? NARROW_SCALE : 0.86; // ноутбук: трохи менший, щоб уміщався поруч із заголовком
      photo.scale.set((photo.scale.x / photo.scale.y) * PHOTO_H * sc, PHOTO_H * sc, 1);
      // кадр стоїть там, де модель: лінія води на кадрі — на площині води; завжди «лицем» до камери по горизонталі
      const px = narrow ? 0.12 : iceGroup.position.x + 1.75; // ноутбук: правіше, щоб заголовок не наїжджав на айсберг; // телефон: рівно по центру (там, куди дивиться камера)
      // хвиля під айсбергом: коли гребінь зліва чи справа — він ледь-ледь нахиляється, на гребені — трохи спливає
      const span = 1.6 * sc;
      const hl = waveHeight(px - span, -0.5, time);
      const hr = waveHeight(px + span, -0.5, time);
      const hc = waveHeight(px, -0.5, time);
      const k = Math.min(1, dt * 2.5);
      sway.roll += (MathUtils.clamp(((hl - hr) / (2 * span)) * 0.55, -0.022, 0.022) - sway.roll) * k;
      sway.lift += (((hl + hr + hc) / 3) * 0.6 - sway.lift) * k;
      const wlY = (ICE_PHOTO.waterline - 0.5 + PHOTO_LIFT) * PHOTO_H * sc; // від центру кадру до ватерлінії
      // нахил — навколо точки на ватерлінії, а не центру кадру: лінія води лишається на воді
      photo.position.set(
        px - wlY * Math.sin(sway.roll),
        iceGroup.position.y + sway.lift + wlY * Math.cos(sway.roll),
        -0.5,
      );
      const yaw = Math.atan2(camera.position.x - photo.position.x, camera.position.z - photo.position.z);
      photo.rotation.set(0, yaw, sway.roll);
      // + повільне «дихання» (видно обʼєм і без руху миші)
      photoU.uOff.value.set(
        ptr.x * 0.03 + Math.sin(time * 0.35) * 0.01,
        0, // без нахилу на себе / від себе — лише легкий поворот вліво-вправо
      );
      photoU.uTime.value = time;
      photoU.uReveal.value = reveal;
      refl.visible = true;
      refl.position.copy(photo.position);
      refl.rotation.set(0, photo.rotation.y, 0); // відображення без нахилу — на таких кутах різниці не видно
      refl.scale.copy(photo.scale);
      // v поверхні води на кадрі (y = 0 у світі) і чи камера над водою
      reflU.uV0.value = 0.5 - photo.position.y / photo.scale.y;
      reflU.uAbove.value = MathUtils.smoothstep(camera.position.y, -0.1, 0.5);
      photoU.uFogC.value.copy(fog.color);
      photoU.uFogD.value = fog.density;
    }

    const under = camera.position.y < 0;
    const underK = Math.round(MathUtils.smoothstep(-camera.position.y, 0, 1.5) * 100) / 100;
    if (underK !== lastUnderK) {
      lastUnderK = underK;
      host.style.setProperty("--oc-under", String(underK));
    }
    const depth = MathUtils.clamp(-camera.position.y / 17, 0, 1);
    if (under) {
      // колір глибини: від бірюзи біля поверхні до темної води
      if (depth < 0.33) tmpColor.copy(C.waterMid).lerp(C.d0, depth / 0.33);
      else if (depth < 0.66) tmpColor.copy(C.d0).lerp(C.d1, (depth - 0.33) / 0.33);
      else tmpColor.copy(C.d1).lerp(C.d2, (depth - 0.66) / 0.34);
      fog.color.copy(tmpColor);
      fog.density = 0.032 + depth * 0.06;
      // біля поверхні небо видно крізь воду («вікно Снелла»); глибше — лише товща води
      sky.visible = camera.position.y > -7 || skyMat.uniforms.uHasUnder.value > 0.5;
      skyMat.uniforms.uDepth.value = MathUtils.smoothstep(depth, 0.12, 0.85);
      skyMat.uniforms.uUnder.value = 1;
      skyMat.uniforms.uFogSky.value.copy(tmpColor);
      renderer.setClearColor(tmpColor);
    } else {
      fog.color.copy(C.skyHorizon);
      fog.density = 0.006;
      sky.visible = true;
      skyMat.uniforms.uUnder.value = 0;
    }
    waterUniforms.uFogColor.value.copy(fog.color);
    waterUniforms.uFogDensity.value = fog.density;
    waterUniforms.uTime.value = time;
    skyMat.uniforms.uTime.value = time;
    iceUniforms.uTime.value = time;
    iceUniforms.uFogC.value.copy(fog.color);
    iceUniforms.uFogD.value = fog.density;

    const rayK = under ? MathUtils.smoothstep(-camera.position.y, 0.2, 2.5) * (1 - depth * 0.6) : 0;
    for (const r of rays) {
      const m = r.material as ShaderMaterial;
      m.uniforms.uOpacity.value = rayK * (high ? 0.16 : 0.12);
      m.uniforms.uTime.value = time;
      r.position.x += Math.sin(time * 0.2 + m.uniforms.uSeed.value * 9) * 0.0015;
    }
    dustUniforms.uTime.value = time;
    dustUniforms.uOpacity.value = under ? 0.45 : 0;

    if (opts.onCamera) {
      // лінія поверхні там, де її бачить око, — ватерлінія айсберга (центр моделі на площині води)
      hzV.set(iceGroup.position.x, 0, iceGroup.position.z).project(camera);
      opts.onCamera(camera.position.y, (1 - hzV.y) / 2);
    }
    render();
  }

  let first = true;
  const shownAt = performance.now();
  function render() {
    if (disposed) return;
    renderer.render(scene, camera);
    // у режимі фото — показуємо полотно, лише коли є і вода, і айсберг (запобіжник: не довше 2,5 с)
    const waitIce = photoMode && !iceReady && performance.now() - shownAt < 2500;
    if (first && !waitIce) {
      first = false;
      canvas.style.opacity = "1";
      opts.onReady();
    }
  }

  let raf = 0;
  let running = false;
  // адаптивна якість: середній час кадру за вікно з 40 кадрів порівнюємо з найкращим (≈ частота екрана)
  let winSum = 0;
  let winN = 0;
  let bestAvg = Infinity;
  let calm = 0;
  let bad = 0;
  let warm = 0; // перші кадри (завантаження текстур, компіляція шейдерів) не рахуємо
  function adapt(ms: number) {
    if (ms > 250) {
      warm = 0; // вкладка поверталась із фону
      return;
    }
    if (warm < 90) {
      warm++;
      return;
    }
    winSum += ms;
    if (++winN < 45) return;
    const avg = winSum / winN;
    winSum = 0;
    winN = 0;
    bestAvg = Math.min(bestAvg, avg);
    let next = resScale;
    // «погано» — помітно нижче за частоту екрана і нижче ~45 к/с; лише два вікна поспіль
    if (avg > Math.max(bestAvg * 1.5, 22)) {
      calm = 0;
      if (++bad >= 2 && resScale > 0.55) {
        next = Math.max(0.55, resScale - 0.15);
        bad = 0;
      }
    } else {
      bad = 0;
      if (avg < Math.max(bestAvg * 1.25, 18) && resScale < 1 && ++calm >= 3) {
        next = Math.min(1, resScale + 0.15);
        calm = 0;
      }
    }
    if (next !== resScale) {
      resScale = next;
      renderer.setPixelRatio(maxDpr * resScale); // сам перевиставляє розмір полотна
    }
  }
  function loop() {
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    adapt(now - t0);
    const dt = Math.min((now - t0) / 1000, 0.05);
    t0 = now;
    frame(dt);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(host);
  setTheme(opts.palette);
  resize();
  // усі шейдери компілюємо наперед — і для того, що зараз приховано (підводні промені, пил тощо),
  // інакше перший спуск під воду «підвисає» на компіляції
  {
    const hidden: Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    renderer.compile(scene, camera);
    hidden.forEach((o) => (o.visible = false));
  }
  frame(0);

  const api = {
    setProgress(p: number) {
      target = MathUtils.clamp(p, 0, 1);
      if (opts.reducedMotion) frame(0);
    },
    setTheme,
    /** Видно контейнер — малюємо; ні — зупиняємо цикл */
    setActive(active: boolean) {
      if (active && !running && !opts.reducedMotion) {
        running = true;
        t0 = performance.now();
        loop();
      } else if (!active && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    },
    /** Сторінка розмонтовується: від'єднуємо полотно, але модель і шейдери тримаємо для наступного монтування */
    dispose() {
      cancelAnimationFrame(raf);
      running = false;
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      canvas.remove();
    },
  };

  return {
    quality: opts.quality,
    icePhoto: !!opts.icePhoto,
    api,
    attach(newHost: HTMLElement, newOpts: OceanOptions) {
      host = newHost;
      opts = newOpts;
      reveal = 1; // вже показували — без анімації появи
      host.appendChild(canvas);
      ro.observe(host);
      window.addEventListener("pointermove", onPointer, { passive: true });
      setTheme(opts.palette);
      resize();
      frame(0);
      canvas.style.transition = "none";
      canvas.style.opacity = "1";
      opts.onReady();
    },
    destroy() {
      disposed = true;
      window.clearTimeout(glbTimer);
      api.dispose();
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as { dispose?: () => void } | undefined;
        mat?.dispose?.();
      });
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
