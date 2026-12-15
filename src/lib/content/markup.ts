/**
 * Проста розмітка текстів з адмінки (сторінки, статті, акції). HTML не підтримується зовсім:
 * текст розбирається на блоки, а React виводить їх як звичайний текст — вставити скрипт чи стиль неможливо.
 *
 *   ## Заголовок          ### Підзаголовок
 *   - пункт списку        1. нумерований пункт
 *   **жирний текст**      [текст посилання](/katalog)  [сайт](https://…)  [пошта](mailto:…)  [дзвінок](tel:+380…)
 *
 * Порожній рядок — новий абзац. Посилання з іншою адресою (javascript:, data: тощо) показуються як текст.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "link"; href: string; external: boolean; children: Inline[] }
  | { type: "br" };

export type Block =
  { type: "h2" | "h3" | "p"; children: Inline[] } | { type: "ul" | "ol"; items: Inline[][] };

/** Безпечна адреса посилання або null. Внутрішні — від кореня сайту ("/katalog", "#documents"). */
export function safeHref(raw: string): { href: string; external: boolean } | null {
  const href = raw.trim();
  if (!href || /\s/.test(href)) return null;
  if (href.startsWith("#")) return /^#[\w-]+$/.test(href) ? { href, external: false } : null;
  if (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\")) {
    return /^\/[\w\-./?=&%#]*$/.test(href) ? { href, external: false } : null;
  }
  if (/^https?:\/\/[^/\s]+/i.test(href)) return { href, external: true };
  if (/^mailto:[^\s@]+@[^\s@]+$/i.test(href)) return { href, external: false };
  if (/^tel:\+?[\d\s()-]{5,20}$/i.test(href)) return { href: href.replace(/[\s()-]/g, ""), external: false };
  return null;
}

const TOKEN = /\*\*(.+?)\*\*|\[([^\]\n]+)\]\(([^)\s]+)\)/g;

export function parseInline(text: string, depth = 0): Inline[] {
  const out: Inline[] = [];
  const push = (t: string) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last?.type === "text") last.text += t;
    else out.push({ type: "text", text: t });
  };
  let index = 0;
  for (const match of text.matchAll(TOKEN)) {
    push(text.slice(index, match.index));
    index = match.index + match[0].length;
    if (match[1] !== undefined) {
      out.push({
        type: "strong",
        children: depth < 2 ? parseInline(match[1], depth + 1) : [{ type: "text", text: match[1] }],
      });
      continue;
    }
    const link = safeHref(match[3]);
    if (!link) {
      push(match[2]);
      continue;
    }
    out.push({
      type: "link",
      ...link,
      children: depth < 2 ? parseInline(match[2], depth + 1) : [{ type: "text", text: match[2] }],
    });
  }
  push(text.slice(index));
  return out;
}

function paragraph(lines: string[]): Inline[] {
  const out: Inline[] = [];
  lines.forEach((line, i) => {
    if (i > 0) out.push({ type: "br" });
    out.push(...parseInline(line));
  });
  return out;
}

export function parseMarkup(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: Inline[][] } | null = null;

  const flush = () => {
    if (para.length) blocks.push({ type: "p", children: paragraph(para) });
    para = [];
    if (list) blocks.push(list);
    list = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: heading[1].length === 2 ? "h2" : "h3", children: parseInline(heading[2]) });
      continue;
    }
    const bullet = /^[-*•]\s+(.+)$/.exec(line);
    const numbered = /^\d{1,3}[.)]\s+(.+)$/.exec(line);
    const item = bullet ?? numbered;
    if (item) {
      const type = bullet ? "ul" : "ol";
      if (para.length || (list && list.type !== type)) flush();
      list ??= { type, items: [] };
      list.items.push(parseInline(item[1]));
      continue;
    }
    if (list) flush();
    para.push(line);
  }
  flush();
  return blocks;
}

/** Текст без розмітки — для описів у пошуку та коротких анонсів. */
export function plainText(source: string, max = 200): string {
  const strip = (nodes: Inline[]): string =>
    nodes.map((n) => (n.type === "text" ? n.text : n.type === "br" ? " " : strip(n.children))).join("");
  const text = parseMarkup(source)
    .map((b) => ("items" in b ? b.items.map(strip).join("; ") : strip(b.children)))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trimEnd()}…`;
}

/** Текст вузлів без розмітки. */
export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((n) => (n.type === "text" ? n.text : n.type === "br" ? " " : inlineText(n.children)))
    .join("");
}

/** Хвилин читання (≈180 слів за хвилину), щонайменше 1. */
export function readingMinutes(source: string): number {
  const words = plainText(source, Number.MAX_SAFE_INTEGER).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 180));
}
