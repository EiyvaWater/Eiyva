import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

/**
 * Звідки сторінка може щось завантажувати й куди надсилати. Новий зовнішній сервіс (аналітика, карта) — додати сюди.
 * 'unsafe-inline' для скриптів: сторінки статичні (Cache Components), а одноразовий nonce зробив би їх динамічними.
 * 'wasm-unsafe-eval' і blob: — декодер Draco для 3D-айсберга. form-action: перехід на оплату LiqPay.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self' data: blob:${dev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "form-action 'self' https://www.liqpay.ua",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  // адреса сторінки замовлення містить секретний токен: назовні передаємо лише домен
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), usb=()" },
  ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // Перевірка з телефона в тій самій Wi-Fi мережі (pnpm dev --hostname 0.0.0.0 → http://192.168.x.x:3000):
  // без цього сервер розробки блокує свої скрипти для «чужої» адреси. На боєвий сайт не впливає.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  // Картинки й відео з public/images мають версію в імені (…v7.webp), тож їх можна кешувати назавжди:
  // повторний візит не завантажує їх знову. Нова версія = нове ім'я файлу.
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        // кадри лінії води й фон айсберга: імена без версії, тож тиждень, а потім оновлення у фоні
        source: "/media/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
