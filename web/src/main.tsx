// First: the device's settings are read from storage before any module uses them.
import './prefsStore';
import { render } from 'preact';
import './attention';
import { boot } from './auth';
import { Root } from './components/App';
import { listenDictationKeys } from './dictationKeys';
import './launch';
import { applyLastList } from './notices';
import './openActivity';
import './openFolder';
import './panelBuild';
import { followPresence } from './presence';
import { syncPushEndpoint } from './push';
import { navigate } from './router';
import { bindShortcuts } from './shortcuts';
import './styles.css';
import './theme';

void boot();
bindShortcuts();
// After the panel's shortcuts, which the dictation's gives way to, and before what takes Escape.
listenDictationKeys();
void followPresence();
render(<Root />, document.getElementById('app')!);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('service worker:', err));
  void syncPushEndpoint();
  // From the service worker: a tapped notification while the app is already open goes to that pane,
  // and a notice just shown is checked against the hub's last list.
  navigator.serviceWorker.addEventListener('message', (ev) => {
    if (ev.data?.type === 'navigate' && typeof ev.data.url === 'string') navigate(new URL(ev.data.url).hash || '#/');
    else if (ev.data?.type === 'noticeShown') applyLastList();
  });
}
