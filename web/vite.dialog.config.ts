// The second build of web: launch-dialog.html, the dialog other programs show in a frame, as one
// file next to the panel's. `vite dev` serves it with the panel, from vite.config.ts.

import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig } from 'vite';
import { oneFile } from './one-file.ts';
import panel from './vite.config.ts';

export default defineConfig(mergeConfig(panel, oneFile(fileURLToPath(new URL('launch-dialog.html', import.meta.url)))));
