import { useEffect, useState } from 'preact/hooks';
import type { Marked } from 'marked';

// Markdown rendered with marked and cleaned up with DOMPurify, both loaded the first time (they
// are not needed until then). The file viewer shows a document's images; a card or an issue shows
// them as links, so the panel never downloads them.

export interface MarkdownOptions {
  /** Each image becomes a link to it, named by its alt text («Imagen» without one). */
  imagesAsLinks?: boolean;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

/** The instance that writes images as links, made once; the global `marked` is left as it is. */
let linkedImages: Marked | undefined;

export async function renderMarkdown(text: string, options: MarkdownOptions = {}): Promise<string> {
  const [{ marked, Marked }, { default: DOMPurify }] = await Promise.all([import('marked'), import('dompurify')]);
  let parser: Pick<Marked, 'parse'> = marked;
  if (options.imagesAsLinks) {
    linkedImages ??= new Marked({
      renderer: {
        image({ href, text: alt, tokens }) {
          const name = tokens ? this.parser.parseInline(tokens, this.parser.textRenderer) : alt;
          return `<a href="${escapeHtml(href)}">${escapeHtml(name.trim() || 'Imagen')}</a>`;
        },
      },
    });
    parser = linkedImages;
  }
  return DOMPurify.sanitize(parser.parse(text, { async: false, gfm: true }) as string);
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
