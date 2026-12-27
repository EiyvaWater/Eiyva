/**
 * 3D-бутель 19 л для першого екрана головної (гілка design/marketing-style).
 * Лише three.js, без додаткових бібліотек: модель процедурна (LatheGeometry), вода — власний шейдер,
 * анімації (обертання, паралакс, прокрутка, плескіт) — пружини в цьому файлі.
 *
 * Підключається динамічно з bottle-3d.tsx, тож three.js не потрапляє в основний бандл сторінки.
 *
 * Чому пластик тепер прозорий «по-справжньому»: заломлення (transmission) у three.js бачить лише те,
 * що намальовано в сцені позаду обʼєкта. Полотно прозоре, тож раніше позаду було порожньо і пластик
 * виходив плоским і молочним. Тепер у сцені є «задник» кольору фону сторінки — він малюється ЛИШЕ
 * в проході заломлення (у самому кадрі невидимий), тож бутель на сторінці лишається без рамки.
 *
 * Що можна підкрутити — константи в TUNING нижче.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  CustomBlending,
  CylinderGeometry,
  DataTexture,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  Group,
  InstancedMesh,
  LatheGeometry,
  LinearFilter,
  Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoToneMapping,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  Timer,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/**
 * high — справжнє заломлення, мікрорельєф, бульбашки, «каустика» на підлозі;
 * low  — те саме заломлення, але в половинній роздільності й без бульбашок/каустики (телефони);
 * lite — без заломлення, простий напівпрозорий пластик (якщо телефон не тягне навіть low).
 */
export type BottleQuality = "high" | "low" | "lite";

export const TUNING = {
  /** Колір пластику (прозорий синій PET, як на референсі) */
  tint: "#6cc4ee",
  /** Колір, у який світло забарвлюється в товщі, і як швидко (менше — темніше в дні/ребрах) */
  attenuationColor: "#3d8fdc",
  attenuationDistance: 1.2,
  /** Затемнення краю силуету (Френель), 0 — вимкнено */
  edgeColor: "#123f86",
  /** Колір і щільність задньої стінки (видно крізь передню) */
  backWall: "#1b8cc8",
  backWallOpacity: 0.45,
  edgeStrength: 0.35,
  /** Шорсткість гладкого пластику і зон з «насічкою» (ребра, дно) */
  roughness: 0.03,
  gripRoughness: 0.32,
  /** Сила мікрорельєфу «насічки» на ребрах і дні (0 — гладко) */
  gripTexture: 0.7,
  /** Висота виступу ребер (1 = 10 см; 0.04 ≈ 4 мм) */
  ribDepth: 0.04,
  /** Кришка — трохи темніша й насиченіша за бутель */
  capColor: "#0a3f94",
  /** Студійне світло: бічні «софтбокси», верхнє, переднє заповнення */
  sideLight: 7,
  topLight: 2.2,
  frontLight: 0.35,
  /** Експозиція кадру */
  exposure: 1.0,
  /** Вода: колір і рівень (частка висоти до плечей) */
  waterColor: "#0b74c4",
  waterDeep: "#04447e",
  waterLevel: 0.855,
  /** Легке погойдування навколо «фасаду» (етикеткою до глядача), рад */
  idleSway: 0.28,
  /** Через скільки секунд після перетягування бутель сам повертається етикеткою вперед */
  returnDelay: 1.2,
  /** Наскільки сильно хлюпає вода (1 — як задумано) */
  sloshStrength: 1,
  /** Наскільки бутель нахиляється за курсором, рад */
  parallax: 0.12,
} as const;

/* Розміри: 1 одиниця = 10 см. D = 27 см. Висота без кришки ≈ 1,75 D. */
const R = 1.35;
const BASE_H = 0.32; // масивне дно ≈ 0,12 D
/** Ребра — опуклі кільця [центр, півширина]: пара внизу над дном і пара вгорі під плечима */
const RIBS: [number, number][] = [
  [0.52, 0.08],
  [0.74, 0.08],
  [2.96, 0.08],
  [3.16, 0.08],
];
const RIB_EDGE = 0.03;
/** Етикетка — по центру гладкої зони між парами ребер, з невеликими полями */
const LABEL_BOTTOM = 0.96;
const LABEL_TOP = 2.74;
const SHOULDER_START = 3.3;
const NECK_START = 4.25; // пологий купол ≈ 0,35 D
const NECK_TOP = 4.6;
const NECK_R = 0.27; // горло ≈ 0,2 D
const PIVOT = 2.4; // центр обертання — посередині бутля

const smooth = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Наскільки точка профілю належить ребру (0..1) */
const ribAmount = (y: number) => {
  let k = 0;
  for (const [cy, hw] of RIBS) k = Math.max(k, 1 - smooth(hw - RIB_EDGE, hw + RIB_EDGE, Math.abs(y - cy)));
  return k;
};

/** Радіус стінки на висоті y (від низу дна до верху горла). */
function wallRadius(y: number): number {
  const c = 0.1; // заокруглення нижнього краю
  if (y < c) return R - c + Math.sqrt(Math.max(0, c * c - (c - y) ** 2));
  if (y < SHOULDER_START) return R + TUNING.ribDepth * ribAmount(y);
  if (y < NECK_START) {
    // довгий пологий купол з мʼяким переходом від стінки
    const t = (y - SHOULDER_START) / (NECK_START - SHOULDER_START);
    return NECK_R + (R - NECK_R) * Math.pow(Math.cos((t * Math.PI) / 2), 0.9);
  }
  const k = Math.max(0, 1 - (y - NECK_START) / 0.07);
  return NECK_R + 0.06 * k * k;
}

type ProfilePoint = { p: Vector2; kind: "base" | "rib" | "wall" | "dome" };

/** Зовнішній профіль: увігнуте дно → ребра → стінка → купол → горло. Кожна точка знає свою «зону». */
function outerProfile(): ProfilePoint[] {
  const pts: ProfilePoint[] = [];
  // увігнуте («куполом всередину») дно
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const r = t * (R - 0.16);
    const y = 0.13 * (1 - t * t);
    pts.push({ p: new Vector2(r, y), kind: "base" });
  }
  const steps = 560;
  for (let i = 0; i <= steps; i++) {
    const y = (NECK_TOP * i) / steps;
    const kind = y < BASE_H ? "base" : y < SHOULDER_START ? (ribAmount(y) > 0.05 ? "rib" : "wall") : "dome";
    pts.push({ p: new Vector2(wallRadius(y), y), kind });
  }
  pts.push({ p: new Vector2(0.001, NECK_TOP), kind: "dome" });
  return pts;
}

/** Профіль внутрішньої порожнини (для води): тонка стінка ≈ 1,5 мм, товсте дно. */
function cavityProfile(top: number): Vector2[] {
  const pts: Vector2[] = [new Vector2(0, 0.3)];
  const steps = 260;
  for (let i = 0; i <= steps; i++) {
    const y = 0.3 + ((top - 0.3) * i) / steps;
    pts.push(new Vector2(Math.max(0.01, wallRadius(y) - 0.03), y));
  }
  pts.push(new Vector2(0, top));
  return pts;
}

/* ---------- Процедурні текстури в UV-просторі Lathe: u — навколо, v — рядок профілю ---------- */

/** Пара текстур: карта нормалей (насічка, лінія шва від форми) і шорсткості (плями, мікроподряпини). */
function surfaceMaps(profile: ProfilePoint[], width: number) {
  const h = profile.length;
  const grip = new Float32Array(h);
  for (let j = 0; j < h; j++) {
    const k = profile[j].kind;
    grip[j] = k === "base" ? 1 : k === "rib" ? Math.min(1, ribAmount(profile[j].p.y) * 1.4) : 0;
  }
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // висотна карта насічки: дрібний шум, трохи розмитий
  const raw = new Float32Array(width * h);
  for (let i = 0; i < raw.length; i++) raw[i] = rnd();
  const hgt = new Float32Array(width * h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < width; i++) {
      const a = raw[j * width + i];
      const b = raw[j * width + ((i + 1) % width)];
      const c = raw[Math.min(h - 1, j + 1) * width + i];
      hgt[j * width + i] = (a * 2 + b + c) / 4;
    }

  const nData = new Uint8Array(width * h * 4);
  const rData = new Uint8Array(width * h * 4);
  // плавні «плями» (відбитки, розводи) для шорсткості гладких зон
  const blobs = Array.from({ length: 9 }, () => ({ u: rnd(), v: rnd(), s: 0.04 + rnd() * 0.08 }));
  // кілька мікроподряпин
  const scratches = Array.from({ length: 14 }, () => ({
    u: rnd(),
    v: 0.2 + rnd() * 0.6,
    a: (rnd() - 0.5) * 0.6,
    len: 0.01 + rnd() * 0.03,
  }));
  const seamCols = [Math.round(width * 0.25), Math.round(width * 0.75)];
  for (let j = 0; j < h; j++) {
    const v = j / (h - 1);
    const g = grip[j] * TUNING.gripTexture;
    for (let i = 0; i < width; i++) {
      const idx = j * width + i;
      const dx = (hgt[j * width + ((i + 1) % width)] - hgt[idx]) * g * 2.2;
      const dy = (hgt[Math.min(h - 1, j + 1) * width + i] - hgt[idx]) * g * 2.2;
      let nx = -dx;
      const ny = -dy;
      // ледь помітний вертикальний шов від прес-форми з двох боків
      if (profile[j].kind !== "base") {
        for (const sc of seamCols) {
          const d = i - sc;
          if (Math.abs(d) <= 1) nx += d === 0 ? 0 : d * 0.18;
        }
      }
      const len = Math.hypot(nx, ny, 1);
      nData[idx * 4] = ((nx / len) * 0.5 + 0.5) * 255;
      nData[idx * 4 + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      nData[idx * 4 + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      nData[idx * 4 + 3] = 255;

      const u = i / width;
      let smudge = 0;
      for (const b of blobs) {
        const du = Math.min(Math.abs(u - b.u), 1 - Math.abs(u - b.u));
        smudge += Math.exp(-((du * du + (v - b.v) ** 2 * 4) / (b.s * b.s)));
      }
      let rough = TUNING.roughness + Math.min(1, smudge) * 0.07;
      rough = MathUtils.lerp(rough, TUNING.gripRoughness, grip[j]);
      const rv = Math.round(MathUtils.clamp(rough, 0, 1) * 255);
      rData[idx * 4] = rv;
      rData[idx * 4 + 1] = rv;
      rData[idx * 4 + 2] = rv;
      rData[idx * 4 + 3] = 255;
    }
  }
  // мікроподряпини малюємо окремо — вздовж лінії, а не перевіркою кожного пікселя (так у рази швидше)
  for (const sc of scratches) {
    const steps = Math.ceil(sc.len * 2 * width);
    for (let k = 0; k <= steps; k++) {
      const t = (k / steps) * 2 - 1;
      const i = Math.round(((((sc.u + Math.cos(sc.a) * sc.len * t) % 1) + 1) % 1) * (width - 1));
      const j = Math.round(MathUtils.clamp(sc.v + Math.sin(sc.a) * sc.len * t, 0, 1) * (h - 1));
      if (grip[j] > 0.5) continue;
      const idx = (j * width + i) * 4;
      const rv = Math.max(rData[idx], 46); // ≈ 0.18
      rData[idx] = rData[idx + 1] = rData[idx + 2] = rv;
    }
  }
  const mk = (data: Uint8Array) => {
    const t = new DataTexture(data, width, h, RGBAFormat);
    t.wrapS = RepeatWrapping;
    t.wrapT = ClampToEdgeWrapping;
    t.magFilter = LinearFilter;
    t.minFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  return { normal: mk(nData), rough: mk(rData) };
}

/** Карта товщини: дно й ребра товщі — там пластик темніший і насиченіший. */
function thicknessMap(profile: ProfilePoint[]) {
  const h = profile.length;
  const d = new Uint8Array(h * 4);
  for (let j = 0; j < h; j++) {
    const { kind, p } = profile[j];
    let t = 0.22;
    if (kind === "base") t = 1;
    else if (kind === "rib") t = 0.22 + 0.5 * ribAmount(p.y);
    else if (kind === "dome") t = 0.3 + 0.25 * smooth(NECK_START - 0.3, NECK_TOP, p.y);
    const v = Math.round(t * 255);
    d[j * 4] = v;
    d[j * 4 + 1] = v;
    d[j * 4 + 2] = v;
    d[j * 4 + 3] = 255;
  }
  const tex = new DataTexture(d, 1, h, RGBAFormat);
  tex.magFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Мʼяка «контактна» тінь або кольорова пляма світла на підлозі — радіальний градієнт. */
function radialTexture(stops: [number, string][]): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

/**
 * Студійне оточення з «лайтформерів»: два високі софтбокси зліва й справа (довгі вертикальні смуги бліків),
 * велике мʼяке верхнє світло, слабке переднє заповнення і нейтральний світло-сірий фон.
 */
function studioEnvironment(): Scene {
  const env = new Scene();
  const sky = new SphereGeometry(20, 32, 16);
  const pos = sky.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = MathUtils.clamp((pos.getY(i) / 20) * 0.5 + 0.5, 0, 1);
    const v = 0.12 + 0.22 * t * t; // тьмяна студія: контрастні відблиски й темніші краї, як на фото
    col[i * 3] = v;
    col[i * 3 + 1] = v;
    col[i * 3 + 2] = v * 1.02;
  }
  sky.setAttribute("color", new BufferAttribute(col, 3));
  env.add(new Mesh(sky, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));

  const panel = (w: number, h: number, power: number, x: number, y: number, z: number) => {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(1, 1, 1).multiplyScalar(power), side: DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(1.6, 16, TUNING.sideLight, -6, 0, 2.2); // лівий софтбокс
  panel(1.6, 16, TUNING.sideLight, 6, 0, 2.2); // правий софтбокс
  panel(10, 10, TUNING.topLight, 0, 10, 0); // верхнє світло
  panel(8, 6, TUNING.frontLight, 0, 1, 10); // переднє заповнення
  return env;
}

/** Темніший синій край силуету (фактор Френеля) — без «світіння» по контуру. */
function withEdgeTint<T extends Material>(mat: T, strength: number, raiseAlpha = false): T {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEdgeColor = { value: new Color(TUNING.edgeColor) };
    shader.uniforms.uEdgeStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 uEdgeColor;\nuniform float uEdgeStrength;\nvoid main() {")
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
        float edgeF = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * uEdgeColor * 1.6, clamp(edgeF * uEdgeStrength, 0.0, 1.0));
        ${raiseAlpha ? "gl_FragColor.a = max(gl_FragColor.a, edgeF * uEdgeStrength);" : ""}`,
      );
  };
  mat.customProgramCacheKey = () => `edge-${strength}-${raiseAlpha}`;
  return mat;
}

const waterVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const waterFragment = /* glsl */ `
  uniform vec3 uCenter;
  uniform float uLevel;
  uniform vec2 uWobble;
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uDeep;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    // площина поверхні горизонтальна у світових координатах, нахил — лише від плескоту
    vec3 n = normalize(vec3(uWobble.x, 1.0, uWobble.y));
    float h = dot(vWorld - uCenter, n) - uLevel;
    h += sin(vWorld.x * 5.5 + uTime * 1.9) * 0.006 + sin(vWorld.z * 6.5 - uTime * 1.6) * 0.006;
    if (h > 0.0) discard;

    vec3 viewDir = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - abs(dot(normalize(vNormalW), viewDir)), 2.0);
    float depth = clamp(-h / 3.0, 0.0, 1.0);
    vec3 col = mix(uColor, uDeep, depth * 0.6 + fres * 0.4);
    float alpha = 0.7 + fres * 0.2 + depth * 0.1;

    // меніск: тонка яскрава лінія біля поверхні і трохи темніша смужка під нею
    float line = smoothstep(-0.035, -0.008, h) * (1.0 - smoothstep(-0.008, 0.0, h));
    float under = smoothstep(-0.09, -0.035, h) * (1.0 - smoothstep(-0.035, -0.02, h));
    col = mix(col, uDeep, under * 0.5);
    col = mix(col, vec3(1.0), line * 0.85);
    alpha = max(alpha, line * 0.9 + under * 0.25);

    if (!gl_FrontFacing) {
      // зворотні грані у відрізаній частині = поверхня води, яку видно згори
      col = mix(uColor, vec3(1.0), 0.25);
      alpha = 0.22;
    }
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export type BottleSceneOptions = {
  quality: BottleQuality;
  labelSrc: string;
  reducedMotion: boolean;
  /** Бутель завжди рівно й у повний розмір: без нахилу/зменшення від прокрутки та анімації входу (компʼютер) */
  steady?: boolean;
  /** Чи можна крутити мишкою (лише точний вказівник, не телефон) */
  allowDrag: boolean;
  onReady: () => void;
  onQualityChange?: (q: BottleQuality) => void;
  /** Для режиму перевірки (?bottle-debug=1): середній FPS кожні ~2,5 с */
  onFps?: (fps: number) => void;
  /** Лише для перевірки: фіксований кут повороту (рад) у статичному режимі */
  staticYaw?: number;
};

export function mountBottleScene(host: HTMLElement, opts: BottleSceneOptions) {
  let quality = opts.quality;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping; // зберігає насичений синій (ACES/AgX його сірять)
  renderer.toneMappingExposure = TUNING.exposure;
  const maxDpr = () =>
    quality === "high" ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1.5);
  const applyQualityToRenderer = () => {
    renderer.setPixelRatio(maxDpr());
    renderer.transmissionResolutionScale = quality === "high" ? 1 : 0.5;
  };
  applyQualityToRenderer();
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .8s ease;" +
    (opts.allowDrag ? "cursor:grab;touch-action:pan-y;" : "pointer-events:none;");
  host.appendChild(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envScene = studioEnvironment();
  const envTex = pmrem.fromScene(envScene, 0.015).texture;
  scene.environment = envTex;
  pmrem.dispose();
  envScene.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as Material).dispose();
    }
  });

  // ключове світло — для кришки й простого режиму (lite)
  const key = new DirectionalLight(0xffffff, 1.3);
  key.position.set(-4, 6, 6);
  scene.add(key);

  const camera = new PerspectiveCamera(30, 1, 0.1, 100);
  const CAM_LIFT = 0.12; // камера трохи згори, як на предметній зйомці

  const root = new Group(); // анімації (прокрутка, паралакс)
  const bottle = new Group(); // сам бутель, центр — посередині
  root.add(bottle);
  scene.add(root);
  const body = new Group();
  body.position.y = -PIVOT;
  bottle.add(body);

  const disposables: { dispose: () => void }[] = [envTex];
  const track = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

  /* ---------- Задник для заломлення: колір фону сторінки, видно лише крізь пластик ---------- */
  const backdropMat = track(
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false, toneMapped: false }),
  );
  const backdropGeo = track(new SphereGeometry(30, 32, 16));
  const backdrop = new Mesh(backdropGeo, backdropMat);
  backdrop.renderOrder = -10;
  backdrop.frustumCulled = false;
  // у звичайному кадрі не пишемо колір (полотно лишається прозорим), у проході заломлення — пишемо
  backdrop.onBeforeRender = (r) => {
    backdropMat.colorWrite = r.getRenderTarget() !== null;
  };
  const paintBackdrop = () => {
    const base = new Color();
    try {
      base.setStyle(getComputedStyle(document.body).backgroundColor || "#f7fbf8");
    } catch {
      base.set("#f7fbf8");
    }
    const p = backdropGeo.attributes.position;
    const cols = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      // ледь помітний вертикальний градієнт: трохи темніше донизу
      const t = MathUtils.clamp((p.getY(i) / 30) * 0.5 + 0.5, 0, 1);
      const k = 0.93 + 0.07 * t;
      cols[i * 3] = base.r * k;
      cols[i * 3 + 1] = base.g * k;
      cols[i * 3 + 2] = base.b * k;
    }
    backdropGeo.setAttribute("color", new BufferAttribute(cols, 3));
    requestRender();
  };
  scene.add(backdrop);
  // зміна теми (світла/темна) — перефарбовуємо задник
  const themeObserver = new MutationObserver(() => paintBackdrop());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme", "style"],
  });

  /* ---------- Пластик ---------- */
  const profile = outerProfile();
  const outerGeo = track(
    new LatheGeometry(
      profile.map((x) => x.p),
      180,
    ),
  );
  // на телефонах карта вдвічі вужча — швидше генерується, різниці на маленькому екрані не видно
  const maps = surfaceMaps(profile, quality === "high" ? 512 : 256);
  track(maps.normal);
  track(maps.rough);
  const thickTex = track(thicknessMap(profile));

  // Синій PET: справжнє заломлення, видно задню стінку й задні ребра (DoubleSide = окремий прохід для звороту)
  const glass = track(
    withEdgeTint(
      new MeshPhysicalMaterial({
        color: TUNING.tint,
        transmission: 1,
        ior: 1.57,
        thickness: 0.6,
        thicknessMap: thickTex,
        attenuationColor: new Color(TUNING.attenuationColor),
        attenuationDistance: TUNING.attenuationDistance,
        roughness: 1,
        roughnessMap: maps.rough,
        normalMap: maps.normal,
        normalScale: new Vector2(0.6, 0.6),
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: 1,
        clearcoatRoughnessMap: maps.rough,
        dispersion: 0.15,
        specularIntensity: 1,
        envMapIntensity: 1,
        side: FrontSide,
      }),
      TUNING.edgeStrength,
    ),
  );
  // Задня стінка — окремий шар зі змішуванням (а не другий прохід заломлення): так у проході заломлення
  // спершу малюються задник, зворот етикетки, задня стінка з ребрами, а ПОТІМ вода — і все це видно крізь передню стінку.
  const backWall = track(
    new MeshPhysicalMaterial({
      color: TUNING.backWall,
      roughness: 1,
      roughnessMap: maps.rough,
      normalMap: maps.normal,
      normalScale: new Vector2(0.6, 0.6),
      clearcoat: 1,
      clearcoatRoughness: 1,
      clearcoatRoughnessMap: maps.rough,
      transparent: false,
      blending: CustomBlending,
      opacity: TUNING.backWallOpacity,
      depthWrite: false,
      side: BackSide,
    }),
  );
  // lite: без заломлення — напівпрозорий синій шар, край темніє так само
  const glassLite = track(
    withEdgeTint(
      new MeshLambertMaterial({
        color: "#3a8fe0",
        emissive: "#1660b8",
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        side: FrontSide,
      }),
      TUNING.edgeStrength,
      true,
    ),
  );
  const outer = new Mesh<LatheGeometry, MeshPhysicalMaterial | MeshLambertMaterial>(
    outerGeo,
    quality === "lite" ? glassLite : glass,
  );
  outer.renderOrder = 1;
  const back = new Mesh(outerGeo, backWall);
  back.renderOrder = 2;
  body.add(outer, back);

  /* ---------- Горло: комір, пломба з язичком, кришка, термоплівка ---------- */
  const capMat = track(
    new MeshPhysicalMaterial({
      color: TUNING.capColor,
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.1,
    }),
  );

  const collarPts = [
    [NECK_R - 0.01, 0],
    [0.34, 0],
    [0.355, 0.018],
    [0.355, 0.052],
    [0.34, 0.07],
    [NECK_R - 0.01, 0.07],
  ].map(([x, y]) => new Vector2(x, y));
  const collar = new Mesh(
    track(new LatheGeometry(collarPts, 96)),
    track(
      new MeshPhysicalMaterial({
        color: "#2f78c4",
        roughness: 0.1,
        clearcoat: 1,
        transmission: 0.6,
        thickness: 0.1,
        envMapIntensity: 1.1,
      }),
    ),
  );
  collar.position.y = NECK_START + 0.04;
  body.add(collar);

  const CAP_Y = NECK_START + 0.24;
  const sealPts = [
    [NECK_R, 0],
    [0.282, 0],
    [0.29, 0.012],
    [0.29, 0.05],
    [0.282, 0.062],
    [NECK_R, 0.062],
  ].map(([x, y]) => new Vector2(x, y));
  const seal = new Mesh(track(new LatheGeometry(sealPts, 96)), capMat);
  seal.position.y = CAP_Y - 0.075;
  body.add(seal);
  const tab = new Mesh(track(new CylinderGeometry(0.03, 0.03, 0.16, 8)), capMat);
  tab.rotation.z = Math.PI / 2;
  tab.position.set(0.36, CAP_Y - 0.045, 0.12);
  tab.rotation.y = -0.33;
  body.add(tab);

  const capPts = [
    [0.28, 0],
    [0.296, 0.012],
    [0.296, 0.33],
    [0.288, 0.352],
    [0.272, 0.362],
    [0.19, 0.362],
    [0.178, 0.354],
    [0.166, 0.338],
    [0, 0.338],
  ].map(([x, y]) => new Vector2(x, y));
  const capGeo = track(new LatheGeometry(capPts, 240));
  {
    const p = capGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const y = p.getY(i);
      const rr = Math.hypot(x, z);
      if (rr > 0.29 && y > 0.025 && y < 0.32) {
        const a = Math.atan2(z, x);
        const k = 1 - 0.022 * Math.pow(Math.abs(Math.sin(a * 30)), 0.6);
        p.setX(i, x * k);
        p.setZ(i, z * k);
      }
    }
    capGeo.computeVertexNormals();
  }
  const cap = new Mesh(capGeo, capMat);
  cap.position.y = CAP_Y;
  body.add(cap);

  const filmPts: Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    filmPts.push(new Vector2(0.3 + 0.006 * Math.sin(t * 9), t * 0.2));
  }
  const filmGeo = track(new LatheGeometry(filmPts, 96));
  {
    const p = filmGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const k = 1 + 0.012 * Math.sin(a * 17 + p.getY(i) * 40) * Math.sin(a * 5);
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    filmGeo.computeVertexNormals();
  }
  const film = new Mesh(
    filmGeo,
    track(
      new MeshPhysicalMaterial({
        color: "#eaf6ff",
        roughness: 0.25,
        clearcoat: 0.6,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  );
  film.position.y = CAP_Y - 0.09;
  film.renderOrder = 7;
  body.add(film);

  /* ---------- Етикетка: ламінована плівка зверху ≈0,3 мм над пластиком; зворот — білий папір ---------- */
  const labelH = LABEL_TOP - LABEL_BOTTOM;
  const labelR = R + 0.003;
  const labelFront = track(
    new MeshPhysicalMaterial({
      roughness: 0.25,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.9,
    }),
  );
  const labelBack = track(new MeshStandardMaterial({ color: "#f2efe8", roughness: 0.9, side: BackSide }));
  const labelMeshes: Mesh[] = [];
  // бутель показуємо лише разом з етикеткою — щоб на місці картинки-заглушки не зʼявлявся «голий» бутель
  let labelReady = false;
  const labelTimeout = window.setTimeout(() => (labelReady = true), 5000);
  new TextureLoader().load(
    opts.labelSrc,
    (tex) => {
      if (disposed) return tex.dispose();
      track(tex);
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      // кут обгортання — з пропорцій файлу, щоб нічого не розтягнулося; шов — ззаду
      const aspect = tex.image.width / tex.image.height;
      const theta = Math.min((labelH * aspect) / labelR, Math.PI * 2 * 0.96);
      const geo = track(new CylinderGeometry(labelR, labelR, labelH, 192, 1, true, -theta / 2, theta));
      labelFront.map = tex;
      labelFront.needsUpdate = true;
      for (const m of [labelFront, labelBack]) {
        const mesh = new Mesh(geo, m);
        mesh.position.y = LABEL_BOTTOM + labelH / 2;
        body.add(mesh);
        labelMeshes.push(mesh);
      }
      labelReady = true;
      window.clearTimeout(labelTimeout);
      requestRender();
    },
    undefined,
    () => {
      labelReady = true; // етикетка не завантажилась — показуємо бутель без неї, ніж не показувати взагалі
      requestRender();
    },
  );

  /* ---------- Вода: окремий обʼєм трохи менший за порожнину ---------- */
  // Непрозорий за класом матеріал зі змішуванням: так вода потрапляє в прохід заломлення
  // і її видно КРІЗЬ пластик (із заломленням і відтінком), а не намальованою поверх.
  const fillY = TUNING.waterLevel * SHOULDER_START;
  const waterGeo = track(new LatheGeometry(cavityProfile(SHOULDER_START + 0.7), 128));
  const waterUniforms = {
    uCenter: { value: new Vector3() },
    uLevel: { value: 0 },
    uWobble: { value: new Vector2() },
    uTime: { value: 0 },
    uColor: { value: new Color(TUNING.waterColor) },
    uDeep: { value: new Color(TUNING.waterDeep) },
  };
  const waterMats: ShaderMaterial[] = [];
  const waterPass = (side: typeof FrontSide | typeof BackSide, order: number) => {
    const mat = track(
      new ShaderMaterial({
        vertexShader: waterVertex,
        fragmentShader: waterFragment,
        transparent: false,
        blending: CustomBlending,
        depthWrite: false,
        side,
        uniforms: waterUniforms,
      }),
    );
    waterMats.push(mat);
    const m = new Mesh(waterGeo, mat);
    m.renderOrder = order;
    body.add(m);
  };
  // спершу задні грані (поверхня й дальня стінка), потім передні — без видимого «шва»
  waterPass(BackSide, 3);
  waterPass(FrontSide, 4);
  const setWaterTransparent = (lite: boolean) => {
    // у простому режимі заломлення немає — вода звичайна прозора, поверх пластику
    for (const m of waterMats) {
      m.transparent = lite;
      m.blending = lite ? 1 : CustomBlending; // 1 = NormalBlending
      m.needsUpdate = true;
    }
  };
  setWaterTransparent(quality === "lite");

  /* ---------- Бульбашки (лише висока якість) ---------- */
  const BUBBLES = 16;
  const bubbleGeo = track(new SphereGeometry(1, 10, 8));
  const bubbleMat = track(
    new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  const bubbles = new InstancedMesh(bubbleGeo, bubbleMat, BUBBLES);
  bubbles.renderOrder = 5;
  const bubbleState = Array.from({ length: BUBBLES }, () => ({
    a: Math.random() * Math.PI * 2,
    r: Math.random() * 0.95,
    y: 0.4 + Math.random() * (fillY - 0.6),
    s: 0.01 + Math.random() * 0.018,
    v: 0.08 + Math.random() * 0.14,
  }));
  const tmp = new Object3D();
  const placeBubbles = (dt: number) => {
    for (let i = 0; i < BUBBLES; i++) {
      const b = bubbleState[i];
      b.y += b.v * dt;
      if (b.y > fillY - 0.08) {
        b.y = 0.4;
        b.a = Math.random() * Math.PI * 2;
        b.r = Math.random() * 0.95;
      }
      tmp.position.set(Math.cos(b.a) * b.r, b.y, Math.sin(b.a) * b.r);
      tmp.scale.setScalar(b.s);
      tmp.updateMatrix();
      bubbles.setMatrixAt(i, tmp.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
  placeBubbles(0);

  /* ---------- Підлога: мʼяка контактна тінь + блакитна пляма світла крізь пластик ---------- */
  const shadow = new Mesh(
    track(new PlaneGeometry(4.4, 4.4)),
    track(
      new MeshBasicMaterial({
        map: track(
          radialTexture([
            [0, "rgba(8,40,80,0.5)"],
            [0.45, "rgba(8,40,80,0.2)"],
            [1, "rgba(8,40,80,0)"],
          ]),
        ),
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -PIVOT - 0.01;
  shadow.renderOrder = 8;
  root.add(shadow);
  const caustic = new Mesh(
    track(new PlaneGeometry(3.4, 2.2)),
    track(
      new MeshBasicMaterial({
        map: track(
          radialTexture([
            [0, "rgba(90,170,240,0.55)"],
            [0.5, "rgba(90,170,240,0.18)"],
            [1, "rgba(90,170,240,0)"],
          ]),
        ),
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    ),
  );
  caustic.rotation.x = -Math.PI / 2;
  caustic.position.set(1.3, -PIVOT, 0.9); // світло зліва — пляма праворуч-спереду
  caustic.renderOrder = 9;
  root.add(caustic);

  const applyQualityToScene = () => {
    outer.material = quality === "lite" ? glassLite : glass;
    setWaterTransparent(quality === "lite");
    const rich = quality === "high";
    if (rich) body.add(bubbles);
    else body.remove(bubbles);
    caustic.visible = rich;
    backdrop.visible = quality !== "lite";
    back.visible = quality !== "lite";
  };
  applyQualityToScene();

  /* ---------- Розмір і камера ---------- */
  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // бутель (≈6 одиниць з тінню) вміщується і в висоту, і в ширину
    const vFov = MathUtils.degToRad(camera.fov);
    const needH = camera.aspect < 0.9 ? 7.6 : 6.6; // на вузьких екранах — трохи менший бутель, щоб не ховався під картками
    const needW = 4.2;
    const distH = needH / 2 / Math.tan(vFov / 2);
    const distW = needW / 2 / (Math.tan(vFov / 2) * camera.aspect);
    const dist = Math.max(distH, distW);
    camera.position.set(0, dist * CAM_LIFT, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    requestRender();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  /* ---------- Взаємодія ---------- */
  const pointer = { x: 0, y: 0 };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return; // нахил за курсором — лише для миші
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  let dragging = false;
  let lastX = 0;
  let dragVel = 0;
  let dragYaw = 0;
  let releasedAt = 0;
  /** Найближчий «фасад» (кратне повному оберту) — щоб повертатися коротшим шляхом */
  const nearestFront = (yaw: number) => Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
  // Пальцем теж можна крутити: touch-action: pan-y лишає вертикальну прокрутку браузеру,
  // а горизонтальний свайп по бутлю обертає його. Почав гортати вгору-вниз — браузер шле pointercancel.
  const onDown = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    dragYaw += dx * 0.012;
    dragVel = dx * 0.012 * 60;
  };
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    releasedAt = performance.now();
    canvas.releasePointerCapture?.(e.pointerId);
    canvas.style.cursor = "grab";
  };
  if (!opts.reducedMotion) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    if (opts.allowDrag) {
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
    }
  }

  // прогрес прокрутки: 0 — поки блок із бутлем повністю на екрані, 1 — блок пішов за верхній край.
  // Рахуємо від самого блока, а не від секції: на телефоні бутель стоїть під текстом.
  const scrollProgress = () => {
    const r = host.getBoundingClientRect();
    return MathUtils.clamp(-r.top / Math.max(1, r.height), 0, 1);
  };

  // прогрес «входу» знизу: 1 — блок із бутлем ще під нижнім краєм екрана, 0 — повністю видно.
  // Дає анімацію, коли гортаєш згори вниз до бутля (на телефоні він під текстом).
  const enterProgress = () => {
    const r = host.getBoundingClientRect();
    return MathUtils.clamp((r.bottom - window.innerHeight) / Math.max(1, r.height), 0, 1);
  };

  /* ---------- Анімація ---------- */
  const clock = new Timer();
  let raf = 0;
  let visible = true;
  let disposed = false;
  let firstFrame = true;
  let revealedAt = 0;
  const s = {
    t: 0,
    spin: 0,
    scroll: 0,
    enter: 0,
    tiltX: 0,
    tiltZ: 0,
    yaw: 0,
    prevYaw: 0,
    prevTiltX: 0,
    prevTiltZ: 0,
    wob: new Vector2(),
    wobVel: new Vector2(),
  };
  const center = new Vector3();
  let frames = 0;
  let fpsTime = 0;

  function frame(dt: number) {
    s.t += dt;
    const p = opts.reducedMotion || opts.steady ? 0 : scrollProgress();
    s.scroll += (p - s.scroll) * Math.min(1, dt * 6);
    const pe = opts.reducedMotion || opts.steady ? 0 : enterProgress();
    s.enter += (pe - s.enter) * Math.min(1, dt * 5);
    // плавний вихід на фасад: швидко на початку, мʼяко в кінці
    const en = s.enter * s.enter * (3 - 2 * s.enter);

    if (!opts.reducedMotion && !dragging) {
      dragYaw += dragVel * dt;
      dragVel *= Math.pow(0.04, dt); // інерція згасає
      // трохи покрутили і відпустили — за мить бутель плавно повертається етикеткою вперед
      if ((performance.now() - releasedAt) / 1000 > TUNING.returnDelay && Math.abs(dragVel) < 0.6) {
        dragYaw += (nearestFront(dragYaw) - dragYaw) * Math.min(1, dt * 2.2);
      }
    }
    // етикетка завжди спереду: лише легке погойдування; прокрутка дає повний оберт і знову фасад
    const sway = opts.reducedMotion ? 0 : Math.sin(s.t * 0.55) * TUNING.idleSway;
    const yawTarget =
      (opts.reducedMotion ? (opts.staticYaw ?? 0) : sway + dragYaw) +
      s.scroll * Math.PI * 2 -
      en * Math.PI * 1.5;
    s.yaw = yawTarget;
    const tilt = opts.steady ? 0 : 1; // рівний бутель: без нахилу за курсором
    const tx = -pointer.y * TUNING.parallax * tilt + Math.sin(s.scroll * Math.PI) * 0.1;
    const tz = -pointer.x * TUNING.parallax * 0.6 * tilt + Math.sin(s.scroll * Math.PI) * 0.22 - en * 0.35;
    s.tiltX += (tx - s.tiltX) * Math.min(1, dt * 3);
    s.tiltZ += (tz - s.tiltZ) * Math.min(1, dt * 3);

    bottle.rotation.set(s.tiltX, s.yaw, s.tiltZ);
    const float = opts.reducedMotion ? 0 : Math.sin(s.t * 1.1) * 0.06;
    // вхід знизу: бутель «виринає» — піднімається, наближається й розвертається етикеткою вперед
    root.position.y = float + s.scroll * 0.9 - en * 1.1;
    root.position.z = -s.scroll * 2.5 - en * 1.6;
    root.scale.setScalar((1 - s.scroll * 0.18) * (1 - en * 0.22));
    shadow.material.opacity = (1 - s.scroll * 0.8) * (1 - en);
    caustic.material.opacity = (1 - s.scroll) * (1 - en);

    // плескіт води: пружина, яку «штовхають» нахил і обертання
    if (dt > 0) {
      const dTiltX = (s.tiltX - s.prevTiltX) / dt;
      const dTiltZ = (s.tiltZ - s.prevTiltZ) / dt;
      const dYaw = (s.yaw - s.prevYaw) / dt;
      const k = TUNING.sloshStrength;
      s.wobVel.x += (-dTiltZ * 0.9 + dYaw * 0.02) * k * dt * 6;
      s.wobVel.y += dTiltX * 0.9 * k * dt * 6;
      // пружина з загасанням
      s.wobVel.x += (-s.wob.x * 38 - s.wobVel.x * 4.2) * dt;
      s.wobVel.y += (-s.wob.y * 38 - s.wobVel.y * 4.2) * dt;
      s.wob.x = MathUtils.clamp(s.wob.x + s.wobVel.x * dt, -0.35, 0.35);
      s.wob.y = MathUtils.clamp(s.wob.y + s.wobVel.y * dt, -0.35, 0.35);
    }
    s.prevTiltX = s.tiltX;
    s.prevTiltZ = s.tiltZ;
    s.prevYaw = s.yaw;

    root.updateMatrixWorld();
    bottle.getWorldPosition(center);
    const u = waterUniforms;
    u.uCenter.value.copy(center);
    u.uLevel.value = (fillY - PIVOT) * root.scale.y;
    u.uWobble.value.copy(s.wob);
    u.uTime.value = s.t;

    if (quality === "high") placeBubbles(dt);
    renderer.render(scene, camera);
    if (firstFrame && labelReady) {
      firstFrame = false;
      revealedAt = performance.now();
      canvas.style.opacity = "1";
      opts.onReady();
    }
  }

  // якщо пристрій не тягне — тихо знижуємо якість (без перезавантаження): high → low → lite
  // FPS міряємо за реальним часом кадру; поодинокі «зависання» (перемикання вкладки, перебудова в dev,
  // фонова робота браузера) не рахуємо, а якість знижуємо лише якщо повільно два заміри поспіль (~5 с).
  let slowStrikes = 0;
  function checkPerf(rawDt: number) {
    // перші ~1,5 с після появи не рахуємо: там догружаються шейдери й текстури
    if (firstFrame || performance.now() - revealedAt < 1500) return;
    if (rawDt > 0.25) return; // разове зависання — не про потужність пристрою
    frames++;
    fpsTime += rawDt;
    if (fpsTime < 2.5) return;
    const fps = frames / fpsTime;
    frames = 0;
    fpsTime = 0;
    opts.onFps?.(fps);
    const limit = quality === "high" ? 42 : quality === "low" ? 30 : 0;
    slowStrikes = fps < limit ? slowStrikes + 1 : 0;
    if (slowStrikes >= 2) {
      slowStrikes = 0;
      setQuality(quality === "high" ? "low" : "lite");
    }
  }

  function setQuality(q: BottleQuality) {
    if (q === quality) return;
    quality = q;
    applyQualityToRenderer();
    applyQualityToScene();
    resize();
    opts.onQualityChange?.(q);
  }

  function loop() {
    raf = 0;
    if (disposed) return;
    // секції не видно (прокрутили далі або вкладка у фоні) — не малюємо, лише чекаємо
    const r = host.getBoundingClientRect();
    visible = r.bottom > 0 && r.top < window.innerHeight && document.visibilityState === "visible";
    if (!visible) {
      // поки бутля не видно — тихо ставимо його етикеткою вперед, щоб при поверненні він «зустрічав» фасадом
      dragVel = 0;
      dragYaw = nearestFront(dragYaw);
      // щоб при появі анімація входу/виходу стартувала з правильного місця, а не «відкочувалася»
      if (!opts.reducedMotion && !opts.steady) {
        s.enter = enterProgress();
        s.scroll = scrollProgress();
      }
      clock.update();
      raf = requestAnimationFrame(loop);
      return;
    }
    clock.update();
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    frame(dt);
    checkPerf(rawDt);
    raf = requestAnimationFrame(loop);
  }

  // при «зменшенні руху» — лише статична подача, перемальовуємо за потреби
  let pending = false;
  function requestRender() {
    if (!opts.reducedMotion || pending || disposed) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      frame(0);
    });
  }

  const onVisibility = () => {
    if (opts.reducedMotion) requestRender();
  };
  document.addEventListener("visibilitychange", onVisibility);

  paintBackdrop();
  resize();
  // шейдери (особливо скла) компілюємо паралельно, не блокуючи сторінку; потім стартуємо.
  // Коли секції не видно, цикл лише чекає й не малює (див. loop)
  const start = () => {
    if (disposed) return;
    if (opts.reducedMotion) requestRender();
    else {
      frame(0); // перший кадр — ще за межами екрана: текстури вже у відеокарті, коли бутель з'явиться
      raf = requestAnimationFrame(loop);
    }
  };
  // Скло малюється у два проходи: перший — у проміжну текстуру, без тонмапінгу, і для нього потрібні свої шейдери.
  // Без цього вони збирались би в кадрі, коли бутель входить на екран (ривок прокрутки ~0,1 с)
  const passTarget = new WebGLRenderTarget(1, 1);
  const toneMapping = renderer.toneMapping;
  renderer.setRenderTarget(passTarget);
  renderer.toneMapping = NoToneMapping;
  const passReady = renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  renderer.toneMapping = toneMapping;
  Promise.allSettled([passReady, renderer.compileAsync(scene, camera)]).then(() => {
    passTarget.dispose();
    start();
  });

  return {
    setQuality,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(labelTimeout);
      ro.disconnect();
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      for (const d of disposables) d.dispose();
      bubbles.dispose();
      for (const m of labelMeshes) m.removeFromParent();
      renderer.dispose();
      canvas.remove();
    },
  };
}
