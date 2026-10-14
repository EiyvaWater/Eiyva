import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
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
