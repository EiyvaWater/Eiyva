/**
 * «Океан» головної: айсберг у воді й занурення під воду при прокрутці. Лише three.js, без додаткових бібліотек.
 * Айсберг — «жива фотографія» (кадр із картою глибини, паралакс), вода — власний шейдер,
 * під водою — туман, промені світла й частинки, що повільно піднімаються.
 *
 * Камера рухається вниз за прогресом прокрутки (setProgress 0…1): 0 — над водою, айсберг на першому екрані;
 * 1 — глибина, де під текстом лише темна вода, промені й частинки.
 *
 * Кольори — з палітри океану (ocean.css: --oc-*), перемикаються разом із темою (setTheme).
 * Підключається динамічно з ocean.tsx, тож three.js не потрапляє в основний бандл.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  FogExp2,
  MathUtils,
  Mesh,
  Object3D,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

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
  /** Відтінок льоду під водою */
  iceUnder: string;
};

export type OceanOptions = {
  quality: OceanQuality;
  palette: OceanPalette;
  reducedMotion: boolean;
  onReady: () => void;
  /** висота камери щокадру (y < 0 — під водою) і де на екрані лінія поверхні води (частка висоти від верху) */
  onCamera?: (y: number, waterlineY: number) => void;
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
};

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

/* ---------------- Сцена ----------------
 * Одна сцена на вкладку: при переході між мовами (uk ↔ ru) сторінка перемонтовується, але полотно,
 * модель і скомпільовані шейдери лишаються — 3D з'являється миттєво, без «сайт ще не готовий».
 */
type SceneInstance = ReturnType<typeof createScene>;
let instance: SceneInstance | null = null;

export function mountOceanScene(host: HTMLElement, opts: OceanOptions) {
  if (instance && instance.quality === opts.quality) instance.attach(host, opts);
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
    iceUnder: new Color(),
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

  // плити й текстури Higgsfield: вантажаться у фоні, сцена працює й без них (градієнти)
  const texLoader = new TextureLoader();
  const plates: Partial<Record<"skyDay" | "underDay" | "underNight", Texture>> = {};
  let skyFailed = false;
  const loadTex = (src: string, onLoad: (t: Texture) => void, onError?: () => void) =>
    texLoader.load(
      src,
      (t) => {
        if (disposed) return t.dispose();
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        onLoad(t);
        renderer.initTexture(t); // завантажити в GPU одразу, а не в мить, коли вперше знадобиться (ривок при скролі)
        applyPlates();
        render();
      },
      undefined,
      onError,
    );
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
  loadTex(
    MEDIA.sky.day,
    (t) => (plates.skyDay = t),
    () => (skyFailed = true),
  );
  loadTex(MEDIA.under.day, (t) => (plates.underDay = t));
  loadTex(MEDIA.under.night, (t) => (plates.underNight = t));
  let iceReady = false;

  // ---------- айсберг: «жива фотографія» (кадр із картою глибини) ----------
  const photoU = {
    uMap: { value: null as Texture | null },
    uDepth: { value: null as Texture | null },
    uOff: { value: new Vector2() },
    uUnderTint: { value: C.iceUnder },
    uFogC: { value: new Color() },
    uFogD: { value: 0 },
    uNight: nightU,
    uTime: { value: 0 },
    uReveal: { value: 1 },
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
  {
    let left = 2;
    const done = () => {
      if (--left > 0) return;
      const img = photoU.uMap.value?.image as { width: number; height: number } | undefined;
      const aspect = img ? img.width / img.height : 0.75;
      photo.scale.set(PHOTO_H * aspect, PHOTO_H, 1);
      photo.visible = true;
      iceReady = true;
      if (opts.reducedMotion) frame(0); // без циклу кадрів — малюємо самі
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
  let disposed = false;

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
    C.iceUnder.set(p.iceUnder);
    // ніч (темна тема): холодне місячне світло замість сонця
    const night = C.skyTop.getHSL({ h: 0, s: 0, l: 0 }).l < 0.12;
    skyMat.uniforms.uGlow.value = night ? 0.12 : 0.35;
    nightU.value = night ? 1 : 0;
    nightNow = night;
    applyPlates();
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
  function frame(dt: number) {
    // поки полотно не показане — час стоїть: перший видимий кадр точно збігається з постером (.ocean-poster)
    time += opts.reducedMotion || first ? 0 : dt;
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

    // плавання: дві повільні хвилі різної частоти — айсберг то трохи спливає, то осідає
    const bob = Math.sin(time * 0.45) * 0.07 + Math.sin(time * 0.83 + 1.1) * 0.03;
    if (photo.visible) {
      const sc = narrow ? NARROW_SCALE : 0.86; // ноутбук: трохи менший, щоб уміщався поруч із заголовком
      photo.scale.set((photo.scale.x / photo.scale.y) * PHOTO_H * sc, PHOTO_H * sc, 1);
      // кадр стоїть там, де модель: лінія води на кадрі — на площині води; завжди «лицем» до камери по горизонталі
      const px = narrow ? 0.12 : 1.75; // ноутбук: правіше, щоб заголовок не наїжджав на айсберг; // телефон: рівно по центру (там, куди дивиться камера)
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
      photo.position.set(px - wlY * Math.sin(sway.roll), bob + sway.lift + wlY * Math.cos(sway.roll), -0.5);
      const yaw = Math.atan2(camera.position.x - photo.position.x, camera.position.z - photo.position.z);
      photo.rotation.set(0, yaw, sway.roll);
      // + повільне «дихання» (видно обʼєм і без руху миші)
      photoU.uOff.value.set(
        ptr.x * 0.03 + Math.sin(time * 0.35) * 0.01,
        0, // без нахилу на себе / від себе — лише легкий поворот вліво-вправо
      );
      photoU.uTime.value = time;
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
      hzV.set(0, 0, 0).project(camera);
      opts.onCamera(camera.position.y, (1 - hzV.y) / 2);
    }
    render();
  }

  let first = true;
  function render() {
    if (disposed) return;
    renderer.render(scene, camera);
    // полотно показуємо, лише коли є все: айсберг і небо (інакше кадр «перемальовувався» б на очах).
    // Поки чогось бракує — на екрані постер із тим самим кадром, поспішати нікуди
    const complete = iceReady && (nightNow || !!plates.skyDay || skyFailed);
    if (first && complete) {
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
    api,
    attach(newHost: HTMLElement, newOpts: OceanOptions) {
      host = newHost;
      opts = newOpts;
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
      api.dispose();
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose?.();
        const mat = m.material as { dispose?: () => void } | undefined;
        mat?.dispose?.();
      });
      renderer.dispose();
    },
  };
}
