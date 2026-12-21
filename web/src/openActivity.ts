import { effect } from '@preact/signals';
import { ACTIVITY_HREF } from '../../shared/panel-links';
import { navigate, route } from './router';
import { sheet } from './state';

// The link a push of a Gemini limit warning carries (#/activity, shared/panel-links.ts): the panel
// opens «Actividad», where the warning and its «Cambiar a …» are. Like a folder link it asks the panel
// to show something rather than being a page, so the address becomes the list's at once and going
// back never opens it again.

effect(() => {
  void route.value; // a new route, also a link landing from outside (a tapped notification): read the address again
  if (location.hash !== ACTIVITY_HREF) return;
  navigate('#/', true);
  sheet.value = 'activity';
});
