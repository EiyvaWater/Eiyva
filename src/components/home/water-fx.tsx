"use client";

import { useEffect, useRef } from "react";

/**
 * Жива вода першого екрана (WebGL, ~1 повноекранний шейдер):
 *  — поверхня води ледь хвилюється, по ній біжать відблиски;
 *  — під поверхнею — каустика (світлові «сітки» від хвиль), що згасає з глибиною;
 *  — косі промені світла повільно гойдаються;
 *  — дрібні частинки повільно піднімаються вгору.
 *
 * Полотно лежить ПІД айсбергом (-z-10 у .scene), тож на сам лід ефекти не потрапляють — жодного «світіння» довкола.
 * Без WebGL / JavaScript лишається статичний CSS-фон (.scene-waterline, .scene-rays).
 * prefers-reduced-motion: малюємо один нерухомий кадр. Поза екраном і у фоновій вкладці анімація стоїть.
 */

// Скільки CSS-пікселів полотна над лінією води (простір для хвиль, що піднімаються над нею).
const ABOVE = 24;

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 u_res;      // розмір полотна в пікселях пристрою
uniform float u_dpr;
uniform float u_time;
uniform float u_above;   // CSS-пікселі над лінією води
uniform vec3 u_sky;      // колір неба біля горизонту
uniform vec3 u_water;    // колір води біля поверхні
uniform vec3 u_light;    // колір світла
uniform float u_fx;      // загальна сила ефектів (світла / темна тема)

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float wave(float x, float t) {
  return 1.4 * sin(x * 0.017 + t * 0.85)
       + 0.8 * sin(x * 0.041 - t * 1.25)
       + 0.35 * sin(x * 0.113 + t * 2.1);
}

// Каустика: класичний ітеративний патерн, ціна — 5 ітерацій на піксель.
float caustic(vec2 uv, float t) {
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p;
  float c = 1.0;
  float inten = 0.005;
  for (int n = 0; n < 5; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 5.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}

void main() {
  // CSS-пікселі, y — вниз від верху полотна
  vec2 px = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_dpr;
  float t = u_time;

  float surface = u_above + wave(px.x, t);
  float depth = px.y - surface;       // > 0 — під водою
  float css = px.y - u_above;         // > 0 — там, де CSS-фон уже малює воду

  // 1. Хвиля: де хвиля нижча за CSS-лінію — домальовуємо небо, де вища — воду.
  vec3 base = vec3(0.0);
  float baseA = 0.0;
  if (depth < 0.0 && css >= 0.0) { base = u_sky; baseA = 1.0; }
  if (depth >= 0.0 && css < 0.0) { base = u_water; baseA = 1.0; }
  // м'яке згладжування межі хвилі (1 піксель)
  float edge = clamp(abs(depth) * u_dpr, 0.0, 1.0);
  baseA *= edge;

  float light = 0.0;
  float shade = 0.0;
  if (depth >= -1.0) {
    float d = max(depth, 0.0);

    // 2. Відблиски на поверхні: тонка світла лінія, яскравість біжить уздовж
    float glint = 0.55 + 0.45 * sin(px.x * 0.06 + t * 1.6) * sin(px.x * 0.021 - t * 0.55);
    light += exp(-d * d / 0.9) * (0.55 + 0.45 * glint) * 0.85;
    // ледь темніша смуга одразу під поверхнею (меніск)
    shade += smoothstep(1.5, 4.0, d) * (1.0 - smoothstep(4.0, 16.0, d)) * 0.10;

    // 3. Каустика — найяскравіша біля поверхні, з глибиною розчиняється
    vec2 uv = vec2(px.x / 640.0, d / 380.0 + 0.13);
    float c = caustic(uv, t * 0.32 + 23.0);
    // повільні «плями» яскравості, щоб повтори патерну не читались
    float patch = 0.55 + 0.45 * sin(px.x * 0.0041 + t * 0.07) * sin(px.x * 0.0017 - d * 0.004 - t * 0.05);
    float cFade = smoothstep(0.0, 22.0, d) * exp(-d / 230.0) * patch;
    light += c * cFade * 0.55;
    // світліший шар під самою поверхнею (світло, що проходить крізь тонкий шар води)
    light += smoothstep(2.0, 10.0, d) * exp(-d / 55.0) * 0.09;

    // 4. Промені: косі смуги, що повільно гойдаються
    float x = (px.x + d * 0.42) * 0.0052;
    float r = pow(0.5 + 0.5 * sin(x * 3.1 + t * 0.19 + 2.0 * sin(x * 1.3 - t * 0.11)), 7.0) * 0.65
            + pow(0.5 + 0.5 * sin(x * 5.7 - t * 0.15 + 1.7), 10.0) * 0.45;
    light += r * smoothstep(0.0, 70.0, d) * exp(-d / 380.0) * 0.16;

    // 5. Частинки, що піднімаються
    vec2 q = px + vec2(sin(t * 0.5 + px.y * 0.012) * 5.0, t * 11.0);
    vec2 cell = floor(q / 64.0);
    float h = hash(cell);
    vec2 center = (cell + 0.2 + 0.6 * vec2(hash(cell + 7.3), hash(cell + 3.1))) * 64.0;
    float rad = 0.5 + 1.3 * h;
    float dot1 = (1.0 - smoothstep(rad * 0.25, rad, length(q - center))) * step(0.62, h);
    float tw = 0.6 + 0.4 * sin(t * 1.3 + h * 40.0);
    light += dot1 * tw * smoothstep(30.0, 120.0, d) * exp(-d / 650.0) * 0.55;
  }

  // плавно гасимо все біля нижнього краю полотна, щоб не було видно межі
  float bottomFade = 1.0 - smoothstep(u_res.y / u_dpr - 180.0, u_res.y / u_dpr, px.y);
  light = clamp(light * u_fx * bottomFade, 0.0, 1.0);
  shade = shade * u_fx;

  // Порядок: база (небо/вода від хвилі) → затінення → світло. Вихід — premultiplied alpha.
  vec3 rgb = base * baseA;
  float a = baseA;
  rgb = rgb * (1.0 - shade);
  a = a + shade * (1.0 - a);
  rgb = rgb * (1.0 - light) + u_light * light;
  a = a + light * (1.0 - a);
  gl_FragColor = vec4(rgb, a);
}
`;

function parseColor(value: string): [number, number, number] {
  const v = value.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const rgb = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(v);
  if (rgb) return [Number(rgb[1]) / 255, Number(rgb[2]) / 255, Number(rgb[3]) / 255];
  return [0, 0, 0];
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.warn("[WaterFx]", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function WaterFx() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scene = canvas?.closest<HTMLElement>(".scene");
    if (!canvas || !scene) return;

    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = (name: string) => gl.getUniformLocation(prog, name);
    const uRes = u("u_res");
    const uDpr = u("u_dpr");
    const uTime = u("u_time");
    const uAbove = u("u_above");
    const uSky = u("u_sky");
    const uWater = u("u_water");
    const uLight = u("u_light");
    const uFx = u("u_fx");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dpr = 1;
    let raf = 0;
    let visible = true;
    const start = performance.now();

    const applyTheme = () => {
      const cs = getComputedStyle(scene);
      const dark = document.documentElement.dataset.theme === "dark";
      gl.uniform3fv(uSky, parseColor(cs.getPropertyValue("--sky-horizon")));
      gl.uniform3fv(uWater, parseColor(cs.getPropertyValue("--water-top")));
      gl.uniform3fv(uLight, dark ? [0.72, 0.9, 1] : [0.9, 0.97, 1]);
      gl.uniform1f(uFx, dark ? 0.8 : 1);
    };

    const resize = () => {
      // Обмежуємо роздільність: ефекти м'які, а GPU телефона не нескінченний.
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uDpr, dpr);
      gl.uniform1f(uAbove, ABOVE);
    };

    const draw = (now: number) => {
      // Час по колу, щоб не втрачати точність float за довгу сесію.
      const t = reduced.matches ? 8 : ((now - start) / 1000) % 3600;
      gl.uniform1f(uTime, t);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(loop);
    };

    const run = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (reduced.matches || !visible || document.hidden) {
        draw(performance.now());
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    applyTheme();
    resize();
    run();
    scene.dataset.water = "live";

    const ro = new ResizeObserver(() => {
      resize();
      if (!raf) draw(performance.now());
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      run();
    });
    io.observe(canvas);

    const mo = new MutationObserver(() => {
      applyTheme();
      if (!raf) draw(performance.now());
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    document.addEventListener("visibilitychange", run);
    reduced.addEventListener("change", run);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", run);
      reduced.removeEventListener("change", run);
      delete scene.dataset.water;
      // Контекст не «вбиваємо» (loseContext): у dev React запускає ефект двічі на тому ж полотні.
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="scene-water pointer-events-none absolute inset-x-0 -z-10" />;
}
