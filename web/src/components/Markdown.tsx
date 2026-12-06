import { useEffect, useState } from 'preact/hooks';

// Markdown rendered with marked and cleaned up with DOMPurify, both loaded the first time (they
// are not needed until then). The file viewer shows a document's images; a card or an issue shows
// them as links, so the panel never downloads them.

export interface MarkdownOptions {
  /** Each image becomes a link to it, named by its alt text («Imagen» without one). */
  imagesAsLinks?: boolean;
}

/**
 * Markdown as sanitised HTML. With `imagesAsLinks`, each image (Markdown's `![alt](url)` and an
 * HTML `<img>`, as GitHub's editor writes a pasted screenshot) becomes a link to it. That is
 * done on DOMPurify's own DOM, in a document where nothing loads, so the panel never asks for
 * the file; `picture`, `source`, `srcset` and `style` (a CSS `url()`) are dropped there too.
 */
export async function renderMarkdown(text: string, options: MarkdownOptions = {}): Promise<string> {
  const [{ marked }, { default: DOMPurify }] = await Promise.all([import('marked'), import('dompurify')]);
  const html = marked.parse(text, { async: false, gfm: true }) as string;
  if (!options.imagesAsLinks) return DOMPurify.sanitize(html);
  const body = DOMPurify.sanitize(html, { RETURN_DOM: true, FORBID_TAGS: ['picture', 'source'], FORBID_ATTR: ['srcset', 'style'] });
  // Its <body>, typed as any node.
  if (!(body instanceof Element)) return '';
  for (const img of [...body.querySelectorAll('img')]) {
    const a = body.ownerDocument.createElement('a');
    a.setAttribute('href', img.getAttribute('src') ?? '');
    a.textContent = img.getAttribute('alt')?.trim() || 'Imagen';
    img.replaceWith(a);
  }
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
