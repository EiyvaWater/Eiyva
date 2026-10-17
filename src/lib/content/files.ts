/**
 * Заголовки для віддачі файлів документів.
 * Зображення — у «пісочниці» (CSP sandbox): навіть якщо файл підробний, сторінка нічого не запустить.
 * PDF у пісочниці Chrome не показує зовсім, тож для PDF — лише nosniff: браузер відкриває його вбудованим
 * переглядачем, а не як сторінку сайту. Тип файлу перевірено за вмістом ще при завантаженні.
 */
export function fileSecurityHeaders(mimeType: string): Record<string, string> {
  const headers: Record<string, string> = { "X-Content-Type-Options": "nosniff" };
  if (mimeType !== "application/pdf") {
    headers["Content-Security-Policy"] =
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox";
  }
  return headers;
}
