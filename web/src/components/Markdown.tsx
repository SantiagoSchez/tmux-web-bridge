import { useEffect, useState } from 'preact/hooks';

// Markdown rendered with marked and cleaned up with DOMPurify, both loaded the first time (they
// are not needed until then). The file viewer shows a document's images; a card or an issue shows
// them as links, so the panel never downloads them.

export interface MarkdownOptions {
  /** Each image becomes a link to it, named by its alt text («Imagen» without one). */
  imagesAsLinks?: boolean;
}

// What a card or an issue may hold: what Markdown writes plus the plain HTML issues use. Anything
// else (a <style>, a video, an SVG, a background…) could load a file or restyle the panel.
const ITEM_TAGS = [
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre', 'code',
  'ul', 'ol', 'li', 'input', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'a', 'img', 'strong', 'em', 'del', 'b', 'i', 'u', 's', 'sub', 'sup', 'kbd',
  'details', 'summary', 'span', 'div',
];
const ITEM_ATTRS = ['href', 'title', 'alt', 'src', 'align', 'type', 'checked', 'disabled', 'start', 'colspan', 'rowspan', 'open'];

/**
 * Markdown as sanitised HTML. With `imagesAsLinks`, only `ITEM_TAGS` and `ITEM_ATTRS` are kept,
 * and each image (Markdown's `![alt](url)` and an HTML `<img>`, as GitHub's editor writes a
 * pasted screenshot) becomes a link to it, or only its alt text inside a link. That is done on
 * DOMPurify's own DOM, in a document where nothing loads, so the panel never asks for a file.
 */
export async function renderMarkdown(text: string, options: MarkdownOptions = {}): Promise<string> {
  const [{ marked }, { default: DOMPurify }] = await Promise.all([import('marked'), import('dompurify')]);
  const html = marked.parse(text, { async: false, gfm: true }) as string;
  if (!options.imagesAsLinks) return DOMPurify.sanitize(html);
  const body = DOMPurify.sanitize(html, { RETURN_DOM: true, ALLOWED_TAGS: ITEM_TAGS, ALLOWED_ATTR: ITEM_ATTRS });
  // Its <body>, typed as any node.
  if (!(body instanceof Element)) return '';
  const doc = body.ownerDocument;
  for (const img of [...body.querySelectorAll('img')]) {
    const alt = img.getAttribute('alt')?.trim() || 'Imagen';
    if (img.closest('a')) {
      img.replaceWith(doc.createTextNode(alt));
      continue;
    }
    const a = doc.createElement('a');
    a.setAttribute('href', img.getAttribute('src') ?? '');
    a.textContent = alt;
    img.replaceWith(a);
  }
  // A task list's checkbox stays; <input type="image" src> would load its file.
  for (const input of [...body.querySelectorAll('input')]) {
    if (input.getAttribute('type')?.toLowerCase() !== 'checkbox') input.remove();
  }
  for (const el of [...body.querySelectorAll('[src]')]) el.removeAttribute('src');
  return body.innerHTML;
}

export function Markdown({ text, imagesAsLinks }: { text: string } & MarkdownOptions) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    renderMarkdown(text, { imagesAsLinks }).then(setHtml, () => setHtml(null));
  }, [text, imagesAsLinks]);
  if (html === null) return <p class="dim pad">Cargando…</p>;
  // Links of the document open apart, never inside the panel.
  return (
    <div
      class="markdown"
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(e) => {
        const a = (e.target as HTMLElement).closest('a');
        if (!a) return;
        e.preventDefault();
        if (/^https?:/.test(a.href)) window.open(a.href, '_blank', 'noopener,noreferrer');
      }}
    />
  );
}
