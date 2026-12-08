import { isDesktop, prefs, setPref, toggleScratchpads } from '../prefs';
import { shortcutLabel } from '../shortcuts';
import { scratchpads } from '../state';
import { ProjectTree } from './ProjectTree';
import { notesLabel, Scratchpads } from './Scratchpads';
import { IconFileTree, IconNotes, IconSidebarRight } from './icons';

// The right column, the sidebar of a wide screen and the drawer of a phone: two tabs,
// «Notas» («Programados» and the scratchpads) and «Archivos» (the open window's project
// tree), and the button that folds the sidebar. Each device remembers its tab (prefs.padsTab).

/** The tab the right column shows on this device. */
export function padsTab(): 'notes' | 'files' {
  return prefs.value.padsTab === 'files' ? 'files' : 'notes';
}

/** The tabs, the fold button on a wide screen, and the chosen tab's content. */
export function RightColumn() {
  const tab = padsTab();
  const total = scratchpads.value.reduce((n, pad) => n + pad.length, 0);
  return (
    <div class="side-col">
      <div class="side-tabs">
        <div class="side-tablist" role="tablist" aria-label="Columna derecha">
          <button
            role="tab"
            id="side-tab-notes"
            aria-controls="side-panel"
            aria-selected={tab === 'notes'}
            class={`side-tab ${tab === 'notes' ? 'on' : ''}`}
            aria-label={`Notas: ${notesLabel(total)}`}
            title={`Notas (${notesLabel(total)})`}
            onClick={() => setPref('padsTab', 'notes')}
          >
            <IconNotes />
            {total > 0 && (
              <span class="side-tab-count" aria-hidden="true">
                {total}
              </span>
            )}
          </button>
          <button
            role="tab"
            id="side-tab-files"
            aria-controls="side-panel"
            aria-selected={tab === 'files'}
            class={`side-tab ${tab === 'files' ? 'on' : ''}`}
            aria-label="Archivos"
            title="Archivos"
            onClick={() => setPref('padsTab', 'files')}
          >
            <IconFileTree />
          </button>
        </div>
        {isDesktop.value && (
          <button class="icon-btn" aria-label="Ocultar la columna derecha" title={`Ocultar la columna derecha (${shortcutLabel('foldPads')})`} onClick={toggleScratchpads}>
            <IconSidebarRight />
          </button>
        )}
      </div>
      <div class="side-panel" id="side-panel" role="tabpanel" aria-labelledby={`side-tab-${tab}`}>
        {tab === 'notes' ? <Scratchpads /> : <ProjectTree />}
      </div>
    </div>
  );
}
