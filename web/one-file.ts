// The build of one page into one HTML file: its script and its style inline, and in a <meta> a
// policy that allows those two texts and, of other files, only its origin's. The dialog's page needs
// it: a site that shows it in a frame may have it ask for its subresources over https
// (`upgrade-insecure-requests`), which a hub on http:// does not answer, so drawing it asks for
// nothing but its fonts. A dictation, which needs https, asks for its worklet and its socket.

import { createHash } from 'node:crypto';
import type { Plugin, UserConfig } from 'vite';

/** What a config adds to the panel's to build `page` alone, into the folder the panel is built in. */
export function oneFile(page: string): UserConfig {
  return {
    plugins: [inline()],
    build: {
      // After the panel's build: its files stay, and the public ones are there already.
      emptyOutDir: false,
      copyPublicDir: false,
      // One script and one stylesheet, with nothing that names or asks for another file.
      sourcemap: false,
      cssCodeSplit: false,
      modulePreload: { polyfill: false },
      rolldownOptions: { input: page, output: { codeSplitting: false } },
    },
  };
}

const CHARSET = '<meta charset="UTF-8" />';

const hashOf = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

// No `frame-ancestors`: any client may show the page, and alone it has nothing to show.
const policy = (script: string, style: string) =>
  `default-src 'none'; script-src ${hashOf(script)} 'self'; style-src ${hashOf(style)}; font-src 'self'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'`;

function inline(): Plugin {
  return {
    name: 'twb:one-file',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = Object.values(bundle);
      const pages = files.filter((f) => f.type === 'asset' && f.fileName.endsWith('.html'));
      const scripts = files.filter((f) => f.type === 'chunk');
      const styles = files.filter((f) => f.type === 'asset' && f.fileName.endsWith('.css'));
      const [html] = pages;
      const [script] = scripts;
      const [style] = styles;
      if (files.length !== 3 || html?.type !== 'asset' || script?.type !== 'chunk' || style?.type !== 'asset') {
        this.error(`Una página, un script y una hoja de estilos, no: ${files.map((f) => f.fileName).join(', ')}`);
      }
      // Inside its element, a text that names the closing tag would end it: `\/` is the same character to both.
      const js = script.code.replace(/<\/(script)/gi, '<\\/$1');
      const css = String(style.source).replace(/<\/(style)/gi, '<\\/$1');
      let page = String(html.source);
      const put = (tag: RegExp | string, text: string) => {
        const next = page.replace(tag, () => text);
        if (next === page) this.error(`Falta ${tag} en ${html.fileName}`);
        page = next;
      };
      put(CHARSET, `${CHARSET}\n    <meta http-equiv="Content-Security-Policy" content="${policy(js, css)}" />`);
      put(/<script type="module" crossorigin src="[^"]*"><\/script>/, `<script type="module">${js}</script>`);
      put(/<link rel="stylesheet" crossorigin href="[^"]*">/, `<style>${css}</style>`);
      html.source = page;
      delete bundle[script.fileName];
      delete bundle[style.fileName];
    },
  };
}
