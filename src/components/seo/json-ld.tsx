/**
 * Структуровані дані для пошуковиків (schema.org, JSON-LD). Лише в серверних компонентах:
 * скрипт приходить у HTML з сервера; «<» екрануємо, щоб текст не міг закрити тег.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
