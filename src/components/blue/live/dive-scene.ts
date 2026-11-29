/**
 * «Живий» перший екран: занурення бутля у воду в реальному часі (three.js, без додаткових бібліотек).
 *
 * Сцена: небо → море (шейдер хвиль, відблиски сонця, брижі від курсора) → бутель падає, сплеск і краплі →
 * камера пірнає крізь поверхню → під водою: фон-«плита» Higgsfield, промені, каустика, частинки, пузирі.
 * Бутель — процедурна модель (LatheGeometry) зі справжньою етикеткою; нахиляється за курсором, крутиться від кліку.
 * HUD-підписи (DOM) проєктуються з точок на бутлі щокадру.
 *
 * Прогрес прокрутки приходить ззовні (getTarget), тут він згладжується з інерцією — сцена «пливе», а не смикається.
 * Підключається динамічно з hero-dive.tsx лише на пристроях, які це тягнуть; інакше там лишається відео.
 */
import {
  AdditiveBlending,
  BackSide,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  FogExp2,
  Group,
  HalfFloatType,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  BufferGeometry,
  Float32BufferAttribute,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

export type DiveScheme = "day" | "night";

export type DiveSceneOptions = {
  scheme: DiveScheme;
  /** телефон / вузький екран: менша роздільність, менше частинок */
  mobile: boolean;
  labelSrc: string;
  /** фон під водою (плита Higgsfield) для дня й ночі */
  backdrop: Record<DiveScheme, string>;
  /** DOM-підписи HUD, по одному на точку ANCHORS */
  hud: HTMLElement[];
  /** цільовий прогрес прокрутки 0..1 */
  getTarget: () => number;
  /** згладжений прогрес — для накладок у DOM (перехід крізь поверхню) */
  onProgress?: (p: number) => void;
  onReady: () => void;
};

/* ---------- Палітри ---------- */
type Palette = {
  skyTop: Color;
  skyHor: Color;
  sun: Color;
  sunPow: number;
  deep: Color;
  shallow: Color;
  uTop: Color;
  uMid: Color;
  uBot: Color;
  fogDensity: number;
  sunInt: number;
  hemi: number;
  rays: number;
  caustic: number;
  glow: number;
  stars: number;
};
const pal = (
  p: Omit<Palette, "skyTop" | "skyHor" | "sun" | "deep" | "shallow" | "uTop" | "uMid" | "uBot"> &
    Record<"skyTop" | "skyHor" | "sun" | "deep" | "shallow" | "uTop" | "uMid" | "uBot", string>,
): Palette => ({
  ...p,
  skyTop: new Color(p.skyTop),
  skyHor: new Color(p.skyHor),
  sun: new Color(p.sun),
  deep: new Color(p.deep),
  shallow: new Color(p.shallow),
  uTop: new Color(p.uTop),
  uMid: new Color(p.uMid),
  uBot: new Color(p.uBot),
});
const PALETTES: Record<DiveScheme, Palette> = {
  day: pal({
    skyTop: "#5fb2dc",
    skyHor: "#e4f4f8",
    sun: "#fff4dc",
    sunPow: 700,
    deep: "#0b4f66",
    shallow: "#17889c",
    uTop: "#62d6dc",
    uMid: "#137a90",
    uBot: "#04263a",
    fogDensity: 0.07,
    sunInt: 2.6,
    hemi: 0.9,
    rays: 0.55,
    caustic: 0.7,
    glow: 0,
    stars: 0,
  }),
  night: pal({
    skyTop: "#01040a",
    skyHor: "#0b1c2e",
    sun: "#b9d0e8",
    sunPow: 260,
    deep: "#020b16",
    shallow: "#062030",
    uTop: "#14525e",
    uMid: "#052231",
    uBot: "#01060c",
    fogDensity: 0.08,
    sunInt: 0.35,
    hemi: 0.22,
    rays: 0.32,
    caustic: 0.28,
    glow: 0.55,
    stars: 1,
  }),
};

/* ---------- Бутель: 1 одиниця = 10 см (D = 27 см), потім уся модель × MODEL_SCALE ---------- */
const R = 1.35;
const RIBS: [number, number][] = [
  [0.52, 0.08],
  [0.74, 0.08],
  [2.96, 0.08],
  [3.16, 0.08],
];
const LABEL_BOTTOM = 0.96;
const LABEL_TOP = 2.74;
const SHOULDER = 3.3;
const NECK = 4.25;
const NECK_TOP = 4.6;
const NECK_R = 0.27;
const MODEL_SCALE = 0.5;
const CENTER_Y = 2.4; // центр бутля в одиницях моделі

const smooth = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const ribAmount = (y: number) => {
  let k = 0;
  for (const [cy, hw] of RIBS) k = Math.max(k, 1 - smooth(hw - 0.03, hw + 0.03, Math.abs(y - cy)));
  return k;
};
function wallRadius(y: number) {
  const c = 0.1;
  if (y < c) return R - c + Math.sqrt(Math.max(0, c * c - (c - y) ** 2));
  if (y < SHOULDER) return R + 0.04 * ribAmount(y);
  if (y < NECK) {
    const t = (y - SHOULDER) / (NECK - SHOULDER);
    return NECK_R + (R - NECK_R) * Math.pow(Math.cos((t * Math.PI) / 2), 0.9);
  }
  const k = Math.max(0, 1 - (y - NECK) / 0.07);
  return NECK_R + 0.06 * k * k;
}
function bottleProfile() {
  const pts: Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new Vector2(t * (R - 0.16), 0.13 * (1 - t * t)));
  }
  for (let i = 0; i <= 420; i++) {
    const y = (NECK_TOP * i) / 420;
    pts.push(new Vector2(wallRadius(y), y));
  }
  pts.push(new Vector2(0.001, NECK_TOP));
  return pts;
}

/** Точки HUD у координатах моделі: кришка, край етикетки праворуч, плече ліворуч, низ ліворуч */
export const ANCHORS: [number, number, number][] = [
  [0.0, NECK_TOP + 0.35, 0],
  [R * 0.92, 1.9, R * 0.35],
  [-R * 0.7, 3.65, R * 0.5],
  [-R * 0.92, 0.6, R * 0.35],
];

/* ---------- Шейдери ---------- */
const CAUSTIC_GLSL = /* glsl */ `
float caustic(vec2 p, float t) {
  vec2 q = mod(p * 6.2831, 6.2831) - 250.0;
  vec2 i = q;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = q + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(q.x / (sin(i.x + tt) / inten), q.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}
`;

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}`;
const skyFrag = /* glsl */ `
uniform vec3 uSkyTop, uSkyHor, uSun, uSunDir, uDeep, uUTop, uUMid, uUBot;
uniform float uUnder, uStars, uTime;
varying vec3 vDir;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  vec3 above = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.5, d.y));
  above = mix(above, uDeep, smoothstep(0.0, -0.05, d.y));
  float s = max(dot(d, uSunDir), 0.0);
  above += uSun * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.18) * (1.0 - uStars);
  vec3 cell = floor(d * 380.0);
  float st = step(0.9975, hash(cell)) * smoothstep(0.05, 0.4, d.y);
  above += vec3(0.75, 0.85, 1.0) * st * uStars * (0.6 + 0.4 * sin(uTime * 2.0 + hash(cell) * 40.0));
  vec3 under = mix(uUBot, uUMid, smoothstep(-0.7, 0.1, d.y));
  under = mix(under, uUTop, smoothstep(0.1, 0.9, d.y));
  gl_FragColor = vec4(mix(above, under, uUnder), 1.0);
}`;

const waterVert = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const waterFrag = /* glsl */ `
uniform float uTime;
uniform vec3 uSkyTop, uSkyHor, uSun, uSunDir, uDeep, uShallow, uUTop, uUMid;
uniform float uSunPow;
uniform vec4 uRip[8];
varying vec3 vWorld;
vec2 waveGrad(vec2 p) {
  vec2 g = vec2(0.0);
  vec2 d1 = normalize(vec2(1.0, 0.35)), d2 = normalize(vec2(-0.6, 1.0)), d3 = normalize(vec2(0.2, -1.0)), d4 = normalize(vec2(-1.0, -0.2));
  g += d1 * 0.9 * 0.060 * cos(dot(p, d1) * 0.9 + uTime * 0.9);
  g += d2 * 1.7 * 0.034 * cos(dot(p, d2) * 1.7 + uTime * 1.3);
  g += d3 * 3.1 * 0.016 * cos(dot(p, d3) * 3.1 + uTime * 1.9);
  g += d4 * 6.3 * 0.007 * cos(dot(p, d4) * 6.3 + uTime * 2.7);
  g += d1 * 11.0 * 0.0016 * cos(dot(p, d2.yx) * 11.0 + uTime * 3.6);
  for (int i = 0; i < 8; i++) {
    vec4 r = uRip[i];
    float age = uTime - r.z;
    if (age > 0.0 && age < 5.0 && r.w > 0.0) {
      vec2 q = p - r.xy;
      float dist = length(q) + 1e-4;
      float k = dist - age * 1.4;
      float env = exp(-k * k * 2.5) * exp(-age * 0.8) * r.w;
      g += (q / dist) * sin(dist * 9.0 - age * 12.0) * env * 0.35;
    }
  }
  return g;
}
void main() {
  vec2 g = waveGrad(vWorld.xz);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  if (gl_FrontFacing) {
    float fres = 0.02 + 0.55 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    vec3 Rr = reflect(-V, n);
    vec3 sky = mix(mix(uSkyHor, uSkyTop, 0.45), uSkyTop, smoothstep(0.0, 0.35, Rr.y));
    float spec = pow(max(dot(Rr, uSunDir), 0.0), uSunPow);
    float glit = pow(max(dot(Rr, uSunDir), 0.0), uSunPow * 0.08) * 0.25;
    float face = clamp(0.5 + (g.x * 0.3 - g.y) * 4.0, 0.0, 1.0);
    vec3 body = mix(uShallow, uDeep, smoothstep(2.0, 40.0, dist)) * (0.75 + 0.5 * face);
    vec3 col = mix(body, sky, fres) + uSun * (spec * 4.0 + glit);
    float haze = smoothstep(60.0, 190.0, dist);
    col = mix(col, uSkyHor, haze * 0.7);
    float a = mix(0.84, 1.0, max(fres, haze));
    gl_FragColor = vec4(col, a);
  } else {
    float cosA = abs(dot(V, n));
    float win = smoothstep(0.6, 0.78, cosA);
    vec3 col = mix(uUMid * 1.1, uUTop * 1.25 + uSkyHor * 0.35, win);
    col += uSun * pow(win, 6.0) * 0.6 * (0.6 + 0.4 * sin(vWorld.x * 3.0 + uTime * 2.0));
    col += (g.x + g.y) * 3.0 * win * uUTop;
    col = mix(col, uUMid, smoothstep(6.0, 45.0, dist));
    gl_FragColor = vec4(col, 0.96 * (1.0 - smoothstep(8.0, 34.0, dist)));
  }
}`;

const planeVert = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const seabedFrag = /* glsl */ `
uniform float uTime, uUnder, uCaustic;
uniform vec3 uUMid, uUBot, uSand;
varying vec3 vWorld;
${CAUSTIC_GLSL}
void main() {
  float c = caustic(vWorld.xz * 0.12, uTime * 0.45);
  vec3 col = uSand * (0.55 + c * uCaustic * 1.6);
  float dist = length(cameraPosition - vWorld);
  col = mix(col, mix(uUBot, uUMid, 0.4), smoothstep(4.0, 26.0, dist));
  gl_FragColor = vec4(col, uUnder);
}`;
const backdropFrag = /* glsl */ `
uniform sampler2D uMap;
uniform float uUnder, uHasMap;
uniform vec3 uUMid;
varying vec2 vUv;
void main() {
  vec3 col = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uUMid;
  gl_FragColor = vec4(col, uUnder);
}`;
const rayFrag = /* glsl */ `
uniform float uTime, uAlpha, uSeed;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float edge = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
  float fall = pow(vUv.y, 1.6);
  float flick = 0.65 + 0.35 * sin(uTime * 0.7 + uSeed * 6.0 + vUv.y * 3.0);
  gl_FragColor = vec4(uColor, edge * edge * fall * flick * uAlpha);
}`;

const bubbleVert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const bubbleFrag = /* glsl */ `
uniform vec3 uTint;
uniform float uAlpha;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float rim = pow(f, 2.2);
  float spot = pow(max(dot(normalize(vN), normalize(vec3(-0.4, 0.7, 0.6))), 0.0), 40.0);
  vec3 col = mix(uTint * 0.4, vec3(1.0), rim) + spot * 1.6;
  gl_FragColor = vec4(col, (0.08 + rim * 0.75 + spot) * uAlpha);
}`;

const dotsVert = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
uniform float uPR, uTime, uDrift;
varying float vA;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.2 + position.y * 2.0) * uDrift;
  p.y += sin(uTime * 0.15 + position.x * 1.7) * uDrift;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aSize * uPR * 60.0 / max(-mv.z, 0.1);
  vA = aAlpha;
  gl_Position = projectionMatrix * mv;
}`;
const dotsFrag = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.15, d);
  gl_FragColor = vec4(uColor, a * vA * uAlpha);
}`;

const grainShader = {
  uniforms: { tDiffuse: { value: null as Texture | null }, uTime: { value: 0 }, uAmount: { value: 0.035 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse; uniform float uTime, uAmount; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
void main(){
  vec4 c = texture2D(tDiffuse, vUv);
  float n = h(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 100.0) - 0.5;
  c.rgb += n * uAmount;
  gl_FragColor = c;
}`,
};

/* ---------- Ключові кадри камери й бутля від прогресу p ---------- */
type Key = { p: number; cam: [number, number, number]; look: [number, number, number] };
const CAM_KEYS: Key[] = [
  { p: 0.0, cam: [0, 1.2, 10.2], look: [0, 1.5, 0] },
  { p: 0.28, cam: [0, 1.0, 8.6], look: [0, 1.4, 0] },
  { p: 0.4, cam: [0, 0.4, 7.4], look: [0, -0.3, 0] },
  { p: 0.5, cam: [0, -1.5, 7.6], look: [0, -2.4, 0] },
  { p: 0.72, cam: [0, -3.9, 8.6], look: [0, -4.05, 0] },
  { p: 1.0, cam: [0, -4.0, 8.2], look: [0, -4.1, 0] },
];
const ease = (t: number) => t * t * (3 - 2 * t);
function sampleKeys(p: number, out: { cam: Vector3; look: Vector3 }) {
  let i = 0;
  while (i < CAM_KEYS.length - 2 && p > CAM_KEYS[i + 1].p) i++;
  const a = CAM_KEYS[i];
  const b = CAM_KEYS[i + 1];
  const t = ease(MathUtils.clamp((p - a.p) / (b.p - a.p), 0, 1));
  out.cam.set(...a.cam).lerp(new Vector3(...b.cam), t);
  out.look.set(...a.look).lerp(new Vector3(...b.look), t);
}
/** висота центру бутля (світові одиниці) */
function bottleY(p: number) {
  if (p < 0.28) return 2.0;
  if (p < 0.4) {
    const t = (p - 0.28) / 0.12;
    return 2.0 - 3.6 * t * t; // вільне падіння
  }
  if (p < 0.72) {
    const t = (p - 0.4) / 0.32;
    return -1.6 - 3.0 * (1 - Math.pow(1 - t, 2.4)); // гальмує у воді
  }
  return -4.6;
}

/* ---------- Монтування ---------- */
export function mountDiveScene(host: HTMLElement, opts: DiveSceneOptions) {
  const mobile = opts.mobile;
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  let dprCap = mobile ? 1.35 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
  renderer.transmissionResolutionScale = mobile ? 0.4 : 0.5;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

  let time = 0;
  let disposed = false;
  let scheme = opts.scheme;

  const scene = new Scene();
  scene.fog = new FogExp2(0x000000, 0);
  const camera = new PerspectiveCamera(32, 1, 0.05, 400);

  /* поточна палітра (плавно переходить між днем і ніччю) */
  const cur = structuredClonePalette(PALETTES[opts.scheme]);
  let target = PALETTES[opts.scheme];

  const sunDir = new Vector3(-0.55, 0.62, 0.35).normalize();

  /* небо — сфера навколо камери */
  const skyU = {
    uSkyTop: { value: cur.skyTop },
    uSkyHor: { value: cur.skyHor },
    uSun: { value: cur.sun },
    uSunDir: { value: sunDir },
    uDeep: { value: cur.deep },
    uUTop: { value: cur.uTop },
    uUMid: { value: cur.uMid },
    uUBot: { value: cur.uBot },
    uUnder: { value: 0 },
    uStars: { value: cur.stars },
    uTime: { value: 0 },
  };
  const sky = new Mesh(
    track(new SphereGeometry(200, 48, 24)),
    track(
      new ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        uniforms: skyU,
        side: BackSide,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  sky.renderOrder = -10;
  scene.add(sky);

  /* світло й оточення для пластику */
  const sun = new DirectionalLight(cur.sun, cur.sunInt);
  sun.position.copy(sunDir).multiplyScalar(20);
  scene.add(sun);
  const hemi = new HemisphereLight(cur.skyTop, cur.uMid, cur.hemi);
  scene.add(hemi);
  const glowLight = new PointLight(new Color("#5fe8e2"), 0, 6, 1.6);
  scene.add(glowLight);
  const pmrem = new PMREMGenerator(renderer);
  let envTex: Texture | null = null;
  const buildEnv = () => {
    const env = new Scene();
    const m = new Mesh(
      new SphereGeometry(10, 32, 16),
      new ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        uniforms: { ...skyU, uUnder: { value: 0.35 } },
        side: BackSide,
      }),
    );
    env.add(m);
    envTex?.dispose();
    envTex = pmrem.fromScene(env, 0.04).texture;
    scene.environment = envTex;
    m.geometry.dispose();
    (m.material as ShaderMaterial).dispose();
  };
  buildEnv();

  /* море */
  const ripples = Array.from({ length: 8 }, () => new Vector4(0, 0, -100, 0));
  let ripI = 0;
  const addRipple = (x: number, z: number, s: number) => {
    ripples[ripI].set(x, z, time, s);
    ripI = (ripI + 1) % ripples.length;
  };
  const waterU = {
    uTime: { value: 0 },
    uSkyTop: { value: cur.skyTop },
    uSkyHor: { value: cur.skyHor },
    uSun: { value: cur.sun },
    uSunDir: { value: sunDir },
    uDeep: { value: cur.deep },
    uShallow: { value: cur.shallow },
    uUTop: { value: cur.uTop },
    uUMid: { value: cur.uMid },
    uSunPow: { value: cur.sunPow },
    uRip: { value: ripples },
  };
  const water = new Mesh(
    track(new PlaneGeometry(400, 400, 1, 1)),
    track(
      new ShaderMaterial({
        vertexShader: waterVert,
        fragmentShader: waterFrag,
        uniforms: waterU,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  water.rotation.x = -Math.PI / 2;
  water.renderOrder = 2;
  scene.add(water);

  /* дно з каустикою */
  const seabedU = {
    uTime: { value: 0 },
    uUnder: { value: 0 },
    uCaustic: { value: cur.caustic },
    uUMid: { value: cur.uMid },
    uUBot: { value: cur.uBot },
    uSand: { value: new Color("#c9d9cf") },
  };
  const seabed = new Mesh(
    track(new PlaneGeometry(160, 160)),
    track(
      new ShaderMaterial({
        vertexShader: planeVert,
        fragmentShader: seabedFrag,
        uniforms: seabedU,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -9.5;
  scene.add(seabed);

  /* фон під водою — плита Higgsfield на великій площині позаду бутля */
  const backdropU = {
    uMap: { value: null as Texture | null },
    uHasMap: { value: 0 },
    uUnder: { value: 0 },
    uUMid: { value: cur.uMid },
  };
  const backdrop = new Mesh(
    track(new PlaneGeometry(1, 1)),
    track(
      new ShaderMaterial({
        vertexShader: planeVert,
        fragmentShader: backdropFrag,
        uniforms: backdropU,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  backdrop.renderOrder = -5;
  scene.add(backdrop);
  const backdropTex: Partial<Record<DiveScheme, Texture>> = {};
  const applyBackdrop = () => {
    const t = backdropTex[scheme];
    backdropU.uMap.value = t ?? null;
    backdropU.uHasMap.value = t ? 1 : 0;
  };
  const loader = new TextureLoader();
  (Object.keys(opts.backdrop) as DiveScheme[]).forEach((s) => {
    loader.load(opts.backdrop[s], (tex) => {
      if (disposed) return tex.dispose();
      tex.colorSpace = SRGBColorSpace;
      backdropTex[s] = track(tex);
      applyBackdrop();
    });
  });

  /* промені світла під водою */
  const rays: Mesh[] = [];
  const rayGeo = track(new PlaneGeometry(1, 1));
  for (let i = 0; i < 7; i++) {
    const m = new Mesh(
      rayGeo,
      track(
        new ShaderMaterial({
          vertexShader: planeVert,
          fragmentShader: rayFrag,
          uniforms: {
            uTime: { value: 0 },
            uAlpha: { value: 0 },
            uSeed: { value: Math.random() },
            uColor: { value: new Color("#d8fffb") },
          },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          fog: false,
        }),
      ),
    );
    const w = 0.6 + Math.random() * 1.4;
    m.scale.set(w, 13, 1);
    m.position.set((i - 3) * 1.5 + (Math.random() - 0.5), -6, -2.5 - Math.random() * 3);
    m.rotation.z = -0.32 + (Math.random() - 0.5) * 0.12;
    m.renderOrder = 4;
    rays.push(m);
    scene.add(m);
  }

  /* бутель */
  const bottle = new Group(); // позиція й нахил
  const model = new Group(); // масштаб і центрування
  model.scale.setScalar(MODEL_SCALE);
  model.position.y = -CENTER_Y * MODEL_SCALE;
  bottle.add(model);
  scene.add(bottle);
  const causticU = { uCTime: { value: 0 }, uCAmt: { value: 0 }, uGlow: { value: 0 } };
  const withCaustic = <T extends MeshPhysicalMaterial | MeshStandardMaterial>(mat: T) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, causticU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCW;")
        .replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nvCW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 vCW;\nuniform float uCTime, uCAmt, uGlow;\n${CAUSTIC_GLSL}`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.75, 1.0, 0.98) * caustic(vCW.xy * 0.35 + vCW.z * 0.1, uCTime * 0.5) * uCAmt + vec3(0.25, 0.75, 0.85) * uGlow;",
        );
    };
    return mat;
  };
  const plastic = track(
    withCaustic(
      new MeshPhysicalMaterial({
        color: "#d3efff",
        transmission: 1,
        thickness: 1.6,
        roughness: 0.07,
        ior: 1.42,
        attenuationColor: new Color("#4fb0e6"),
        attenuationDistance: 3.2,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        specularIntensity: 1,
        envMapIntensity: 1.25,
      }),
    ),
  );
  const body = new Mesh(track(new LatheGeometry(bottleProfile(), mobile ? 72 : 112)), plastic);
  model.add(body);
  const capMat = track(
    withCaustic(new MeshPhysicalMaterial({ color: "#1f56d6", roughness: 0.32, clearcoat: 0.6 })),
  );
  const cap = new Mesh(track(new CylinderGeometry(0.31, 0.31, 0.34, 48)), capMat);
  cap.position.y = NECK_TOP + 0.13;
  model.add(cap);
  const capTop = new Mesh(track(new CylinderGeometry(0.29, 0.31, 0.05, 48)), capMat);
  capTop.position.y = NECK_TOP + 0.32;
  model.add(capTop);
  // етикетка
  const labelMat = track(
    withCaustic(
      new MeshPhysicalMaterial({
        roughness: 0.3,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
        envMapIntensity: 0.8,
      }),
    ),
  );
  let labelLoaded = false;
  loader.load(
    opts.labelSrc,
    (tex) => {
      if (disposed) return tex.dispose();
      track(tex);
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const img = tex.image as { width: number; height: number };
      const h = LABEL_TOP - LABEL_BOTTOM;
      const r = R + 0.004;
      const theta = Math.min((h * (img.width / img.height)) / r, Math.PI * 1.9);
      const geo = track(new CylinderGeometry(r, r, h, 160, 1, true, -theta / 2, theta));
      labelMat.map = tex;
      labelMat.needsUpdate = true;
      const m = new Mesh(geo, labelMat);
      m.position.y = LABEL_BOTTOM + h / 2;
      model.add(m);
      labelLoaded = true;
    },
    undefined,
    () => (labelLoaded = true),
  );
  // віддзеркалення над водою (дешевий матеріал), видно лише коли бутель над водою, а камера — над нею
  const mirror = new Group();
  const mirrorMat = track(
    new MeshStandardMaterial({
      color: "#7fc6e6",
      transparent: true,
      opacity: 0.35,
      roughness: 0.2,
      depthWrite: false,
    }),
  );
  const mirrorBody = new Mesh(body.geometry, mirrorMat);
  mirror.add(mirrorBody);
  mirror.scale.set(MODEL_SCALE, -MODEL_SCALE, MODEL_SCALE);
  scene.add(mirror);

  /* пузирі */
  const BUB = mobile ? 160 : 280;
  const bubMat = track(
    new ShaderMaterial({
      vertexShader: bubbleVert,
      fragmentShader: bubbleFrag,
      uniforms: { uTint: { value: new Color("#bff6ff") }, uAlpha: { value: 1 } },
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  const bubbles = new InstancedMesh(track(new IcosahedronGeometry(1, 2)), bubMat, BUB);
  bubbles.instanceMatrix.setUsage(DynamicDrawUsage);
  bubbles.renderOrder = 6;
  bubbles.frustumCulled = false;
  scene.add(bubbles);
  const bub = Array.from({ length: BUB }, () => ({
    alive: false,
    p: new Vector3(),
    v: new Vector3(),
    s: 0,
    ph: 0,
    life: 0,
  }));
  let bubI = 0;
  const spawnBubble = (x: number, y: number, z: number, size: number, vy = 0.9) => {
    const b = bub[bubI];
    bubI = (bubI + 1) % BUB;
    b.alive = true;
    b.p.set(x, y, z);
    b.v.set((Math.random() - 0.5) * 0.3, vy * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 0.3);
    b.s = size;
    b.ph = Math.random() * 6.28;
    b.life = 0;
  };

  /* краплі сплеску */
  const DROPS = mobile ? 260 : 480;
  const dropPos = new Float32Array(DROPS * 3);
  const dropSize = new Float32Array(DROPS);
  const dropAlpha = new Float32Array(DROPS);
  const dropVel = new Float32Array(DROPS * 3);
  const dropGeo = track(new BufferGeometry());
  dropGeo.setAttribute("position", new Float32BufferAttribute(dropPos, 3).setUsage(DynamicDrawUsage));
  dropGeo.setAttribute("aSize", new Float32BufferAttribute(dropSize, 1));
  dropGeo.setAttribute("aAlpha", new Float32BufferAttribute(dropAlpha, 1).setUsage(DynamicDrawUsage));
  const dropsU = {
    uPR: { value: renderer.getPixelRatio() },
    uTime: { value: 0 },
    uDrift: { value: 0 },
    uColor: { value: new Color("#f2ffff") },
    uAlpha: { value: 1 },
  };
  const drops = new Points(
    dropGeo,
    track(
      new ShaderMaterial({
        vertexShader: dotsVert,
        fragmentShader: dotsFrag,
        uniforms: dropsU,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  drops.frustumCulled = false;
  drops.renderOrder = 7;
  scene.add(drops);
  let dropI = 0;
  const splash = (x: number, z: number, power: number) => {
    const n = Math.floor(DROPS * 0.7 * power);
    for (let k = 0; k < n; k++) {
      const i = dropI;
      dropI = (dropI + 1) % DROPS;
      const a = Math.random() * Math.PI * 2;
      const rr = 0.55 + Math.random() * 0.2;
      dropPos.set([x + Math.cos(a) * rr, 0.02, z + Math.sin(a) * rr], i * 3);
      const out = 0.6 + Math.random() * 1.6;
      dropVel.set([Math.cos(a) * out, (2.2 + Math.random() * 3.2) * power, Math.sin(a) * out], i * 3);
      dropSize[i] = 0.02 + Math.random() * 0.05;
      dropAlpha[i] = 1;
    }
    (dropGeo.attributes.aSize as Float32BufferAttribute).needsUpdate = true;
    addRipple(x, z, 1.6 * power);
    addRipple(x, z, 0.9 * power);
    // повітря, захоплене бутлем
    for (let k = 0; k < (mobile ? 50 : 90); k++)
      spawnBubble(
        x + (Math.random() - 0.5) * 1.2,
        -0.2 - Math.random() * 1.6,
        z + (Math.random() - 0.5) * 0.8,
        0.02 + Math.random() * 0.07,
        1.4,
      );
  };

  /* мікрочастинки під водою */
  const MOTES = mobile ? 700 : 1400;
  const motePos = new Float32Array(MOTES * 3);
  const moteSize = new Float32Array(MOTES);
  const moteAlpha = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) {
    motePos.set([(Math.random() - 0.5) * 22, -0.6 - Math.random() * 9, -8 + Math.random() * 14], i * 3);
    moteSize[i] = 0.01 + Math.random() * 0.025;
    moteAlpha[i] = 0.25 + Math.random() * 0.6;
  }
  const moteGeo = track(new BufferGeometry());
  moteGeo.setAttribute("position", new Float32BufferAttribute(motePos, 3));
  moteGeo.setAttribute("aSize", new Float32BufferAttribute(moteSize, 1));
  moteGeo.setAttribute("aAlpha", new Float32BufferAttribute(moteAlpha, 1));
  const motesU = {
    uPR: { value: renderer.getPixelRatio() },
    uTime: { value: 0 },
    uDrift: { value: 0.25 },
    uColor: { value: new Color("#dffcff") },
    uAlpha: { value: 0 },
  };
  const motes = new Points(
    moteGeo,
    track(
      new ShaderMaterial({
        vertexShader: dotsVert,
        fragmentShader: dotsFrag,
        uniforms: motesU,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        fog: false,
      }),
    ),
  );
  motes.frustumCulled = false;
  motes.renderOrder = 5;
  scene.add(motes);

  /* постобробка: легке світіння й зерно */
  const rt = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: mobile ? 0 : 2 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.32, 0.55, 0.88);
  composer.addPass(bloom);
  const grain = new ShaderPass(grainShader);
  composer.addPass(grain);
  composer.addPass(new OutputPass());

  /* розмір */
  let W = 1;
  let H = 1;
  const resize = () => {
    W = Math.max(1, host.clientWidth);
    H = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
    renderer.setSize(W, H, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    dropsU.uPR.value = motesU.uPR.value = renderer.getPixelRatio();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  /* вказівник: нахил бутля, паралакс камери, брижі над водою, пузирі під водою, клік — оберт */
  const ptr = new Vector2(0, 0);
  const ptrS = new Vector2(0, 0);
  const ndc = new Vector2();
  const ray = new Raycaster();
  let lastRipple = 0;
  let lastBubble = 0;
  let spinVel = 0;
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) return;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ptr.copy(ndc);
    ray.setFromCamera(ndc, camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    if (o.y > 0 && d.y < 0 && time - lastRipple > 0.12) {
      const t = -o.y / d.y;
      addRipple(o.x + d.x * t, o.z + d.z * t, 0.35);
      lastRipple = time;
    } else if (o.y < -0.3 && time - lastBubble > 0.035) {
      const t = (bottle.position.z + 0.6 - o.z) / d.z;
      if (t > 0) {
        for (let k = 0; k < 2; k++)
          spawnBubble(
            o.x + d.x * t + (Math.random() - 0.5) * 0.2,
            o.y + d.y * t,
            o.z + d.z * t,
            0.015 + Math.random() * 0.04,
            0.8,
          );
      }
      lastBubble = time;
    }
  };
  const onDown = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) return;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(body, false).length) {
      spinVel += 7;
      if (camera.position.y < 0)
        for (let k = 0; k < 24; k++)
          spawnBubble(
            bottle.position.x + (Math.random() - 0.5),
            bottle.position.y + (Math.random() - 0.5) * 1.6,
            bottle.position.z + 0.7,
            0.02 + Math.random() * 0.05,
            1.2,
          );
    }
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });

  /* стан анімації */
  let last = performance.now();
  let p = opts.getTarget();
  let prevBottom = 99;
  let yaw = 0;
  let tilt = 0;
  let roll = 0;
  let hudA = 0;
  let readyCalled = false;
  let raf = 0;
  let running = true;
  const keys = { cam: new Vector3(), look: new Vector3() };
  const tmpV = new Vector3();
  const tmpM = new Matrix4();
  const dummy = new Object3D();
  const anchorsV = ANCHORS.map((a) => new Vector3(...a));
  // швидкість кадрів: якщо пристрій не тягне — знижуємо роздільність і вимикаємо світіння
  let frames = 0;
  let acc = 0;
  let downgraded = 0;

  const lerpPalette = (k: number) => {
    for (const key of ["skyTop", "skyHor", "sun", "deep", "shallow", "uTop", "uMid", "uBot"] as const)
      cur[key].lerp(target[key], k);
    for (const key of ["sunPow", "fogDensity", "sunInt", "hemi", "rays", "caustic", "glow", "stars"] as const)
      cur[key] += (target[key] - cur[key]) * k;
  };

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    // прогрес з інерцією
    const tgt = opts.getTarget();
    p += (tgt - p) * (1 - Math.exp(-dt * 3.2));
    opts.onProgress?.(p);

    lerpPalette(1 - Math.exp(-dt * 2.5));
    (scene.fog as FogExp2).color.copy(cur.uMid);

    // камера
    sampleKeys(p, keys);
    ptrS.lerp(ptr, 1 - Math.exp(-dt * 3));
    const narrow = W / H < 1 ? 1 + (1 - W / H) * 1.05 : 1;
    camera.position.copy(keys.cam);
    camera.position.z *= narrow;
    camera.position.x += ptrS.x * 0.35;
    camera.position.y += ptrS.y * 0.2 + Math.sin(time * 0.6) * 0.04;
    tmpV.copy(keys.look);
    if (narrow > 1) tmpV.y -= 0.25 * (narrow - 1);
    camera.lookAt(tmpV);
    const under = MathUtils.clamp((0.25 - camera.position.y) / 0.5, 0, 1);

    // бутель
    const by =
      bottleY(p) + (p < 0.28 ? Math.sin(time * 1.1) * 0.05 : p > 0.72 ? Math.sin(time * 0.8) * 0.06 : 0);
    const falling = p > 0.28 && p < 0.72;
    bottle.position.set(0, by, 0);
    spinVel *= Math.exp(-dt * 1.8);
    const settle = smooth(0.6, 0.8, p);
    const yawTarget = ptrS.x * 0.55 + (falling ? Math.sin(p * 40) * 0.25 * (1 - settle) : 0);
    yaw += (yawTarget - yaw) * (1 - Math.exp(-dt * 4)) + spinVel * dt;
    if (Math.abs(spinVel) < 0.05) yaw = MathUtils.euclideanModulo(yaw + Math.PI, Math.PI * 2) - Math.PI;
    const tiltTarget = -ptrS.y * 0.16 + (falling ? Math.sin(time * 1.7) * 0.18 * (1 - settle) : 0);
    tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt * 3));
    roll +=
      ((falling ? Math.sin(time * 1.3) * 0.12 * (1 - settle) : ptrS.x * -0.05) - roll) *
      (1 - Math.exp(-dt * 3));
    bottle.rotation.set(tilt, yaw, roll);

    // сплеск, коли дно перетинає воду донизу
    const bottom = by - CENTER_Y * MODEL_SCALE;
    if (prevBottom > 0 && bottom <= 0 && tgt > p)
      splash(0, 0, MathUtils.clamp((prevBottom - bottom) / dt / 6, 0.35, 1));
    prevBottom = bottom;
    // пузирі за бутлем під час занурення
    if (falling && by < 0 && Math.random() < 0.8)
      spawnBubble(
        (Math.random() - 0.5) * 0.4,
        by + 1.25,
        (Math.random() - 0.5) * 0.4,
        0.015 + Math.random() * 0.05,
        1.1,
      );
    if (under > 0.5 && Math.random() < 0.15)
      spawnBubble((Math.random() - 0.5) * 10, -9, -2 - Math.random() * 4, 0.01 + Math.random() * 0.03, 0.7);

    // віддзеркалення
    mirror.visible = under < 0.5 && bottom > 0.05;
    mirror.position.set(0, -bottom, 0);
    mirror.rotation.set(-tilt, yaw, -roll);

    // небо, вода, підводний світ
    sky.position.copy(camera.position);
    skyU.uUnder.value = under;
    skyU.uStars.value = cur.stars;
    skyU.uTime.value = time;
    water.position.x = camera.position.x;
    water.position.z = camera.position.z - 150;
    waterU.uTime.value = time;
    waterU.uSunPow.value = cur.sunPow;
    seabedU.uTime.value = time;
    seabedU.uUnder.value = backdropU.uHasMap.value > 0.5 ? 0 : under;
    seabedU.uCaustic.value = cur.caustic;
    backdropU.uUnder.value = under;
    {
      const dist = 16;
      backdrop.position.set(camera.position.x * 0.6, camera.position.y - 0.2, camera.position.z - dist);
      const hh = 2 * dist * Math.tan(MathUtils.degToRad(camera.fov / 2)) * 1.25;
      backdrop.scale.set(
        Math.max(hh * camera.aspect, (hh * 16) / 9),
        Math.max(hh, (hh * camera.aspect * 9) / 16),
        1,
      );
    }
    for (const m of rays) {
      const u = (m.material as ShaderMaterial).uniforms;
      u.uTime.value = time;
      u.uAlpha.value = under * cur.rays * 0.35;
    }
    motesU.uTime.value = time;
    motesU.uAlpha.value = under;
    dropsU.uTime.value = time;
    causticU.uCTime.value = time;
    causticU.uCAmt.value = under * cur.caustic * 0.55;
    causticU.uGlow.value = under * cur.glow * 0.18;
    (scene.fog as FogExp2).density = cur.fogDensity * under;
    sun.color.copy(cur.sun);
    sun.intensity = cur.sunInt * (1 - under * 0.55);
    hemi.color.copy(under > 0.5 ? cur.uTop : cur.skyTop);
    hemi.groundColor.copy(cur.uMid);
    hemi.intensity = cur.hemi;
    glowLight.position.set(0, by, 1.6);
    glowLight.intensity = under * cur.glow * 3;

    // пузирі
    for (let i = 0; i < BUB; i++) {
      const b = bub[i];
      if (!b.alive) {
        dummy.position.set(0, -999, 0);
        dummy.scale.setScalar(0.0001);
      } else {
        b.life += dt;
        b.v.y += dt * 0.6;
        b.p.addScaledVector(b.v, dt);
        b.p.x += Math.sin(time * 6 + b.ph) * 0.004;
        if (b.p.y > -0.05 || b.life > 9) b.alive = false;
        dummy.position.copy(b.p);
        dummy.scale.set(b.s, b.s * (0.85 + 0.15 * Math.sin(time * 9 + b.ph)), b.s);
      }
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    bubMat.uniforms.uAlpha.value = Math.max(under, 0.0);

    // краплі
    for (let i = 0; i < DROPS; i++) {
      if (dropAlpha[i] <= 0) continue;
      dropVel[i * 3 + 1] -= 9.8 * dt;
      dropPos[i * 3] += dropVel[i * 3] * dt;
      dropPos[i * 3 + 1] += dropVel[i * 3 + 1] * dt;
      dropPos[i * 3 + 2] += dropVel[i * 3 + 2] * dt;
      if (dropPos[i * 3 + 1] < 0) dropAlpha[i] = 0;
    }
    (dropGeo.attributes.position as Float32BufferAttribute).needsUpdate = true;
    (dropGeo.attributes.aAlpha as Float32BufferAttribute).needsUpdate = true;

    // HUD
    hudA += ((p > 0.76 ? 1 : 0) - hudA) * (1 - Math.exp(-dt * 5));
    model.updateMatrixWorld(true);
    tmpM.copy(model.matrixWorld);
    opts.hud.forEach((el, i) => {
      const a = anchorsV[i];
      if (!a) return;
      tmpV.copy(a).applyMatrix4(tmpM).project(camera);
      const x = (tmpV.x * 0.5 + 0.5) * W;
      const y = (-tmpV.y * 0.5 + 0.5) * H;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = hudA.toFixed(3);
    });

    grain.uniforms.uTime.value = time;
    composer.render(dt);

    if (!readyCalled && labelLoaded) {
      readyCalled = true;
      opts.onReady();
    }
    frames++;
    acc += dt;
    if (acc > 1.5) {
      const fps = frames / acc;
      frames = 0;
      acc = 0;
      if (fps < 45 && downgraded < 2) {
        downgraded++;
        if (downgraded === 1) {
          dprCap = Math.max(1, dprCap - 0.5);
          resize();
        } else {
          bloom.enabled = false;
          renderer.transmissionResolutionScale = 0.4;
          dprCap = 1;
          resize();
        }
      }
    }
  };

  // зупиняємо, коли перший екран не видно або вкладка прихована
  const start = () => {
    if (running || disposed) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  const io = new IntersectionObserver(([e]) => (e?.isIntersecting && !document.hidden ? start() : stop()));
  io.observe(host);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVis);
  raf = requestAnimationFrame(frame);

  return {
    setScheme(s: DiveScheme) {
      scheme = s;
      target = PALETTES[s];
      applyBackdrop();
      window.setTimeout(() => !disposed && buildEnv(), 900);
    },
    destroy() {
      disposed = true;
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      for (const d of disposables) d.dispose();
      envTex?.dispose();
      pmrem.dispose();
      rt.dispose();
      composer.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

function structuredClonePalette(p: Palette): Palette {
  return {
    ...p,
    skyTop: p.skyTop.clone(),
    skyHor: p.skyHor.clone(),
    sun: p.sun.clone(),
    deep: p.deep.clone(),
    shallow: p.shallow.clone(),
    uTop: p.uTop.clone(),
    uMid: p.uMid.clone(),
    uBot: p.uBot.clone(),
  };
}
