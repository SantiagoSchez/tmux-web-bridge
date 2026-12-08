import { useEffect } from 'preact/hooks';
import { auth } from '../auth';
import { columnDrag, columnState } from '../columns';
import { isDesktop } from '../prefs';
import { route } from '../router';
import { findWindow, hosts, wsStatus } from '../state';
import { ActivitySheet } from './Activity';
import { ColumnEdge } from './ColumnEdge';
import { Connections } from './Connections';
import { FilePeek } from './FilePeek';
import { FileViewerSheet, fileViewer } from './Files';
import { Dialogs, Toasts } from './Dialogs';
import { Drawer, ScratchpadsDrawer } from './Drawer';
import { Grid } from './Grid';
import { Header } from './Header';
import { HoverTip } from './HoverTip';
import { LimitsBar } from './LimitsBar';
import { Login } from './Login';
import { Palette } from './Palette';
import { Rail } from './Rail';
import { ScratchpadsRail } from './Scratchpads';
import { Settings } from './Settings';
import { RightColumn } from './SideTabs';
import { Tasks } from './Tasks';
import { loadTrelloInfo } from './TrelloSettings';
import { Tree } from './Tree';
import { UpdateBanner } from './UpdateBanner';
import { WindowView } from './WindowView';

/** The app, or the password screen when the hub asks for one. */
export function Root() {
  const a = auth.value;
  if (!a) return null;
  if (!a.authenticated) return <Login />;
  return <App />;
}

export function App() {
  const r = route.value;
  const desktop = isDesktop.value;
  const target = r.name === 'window' ? findWindow(r.host, r.window) : null;
  useEffect(() => void loadTrelloInfo(), []);

  // Close the notification of a window (one per window) once it is on screen.
  useEffect(() => {
    if (r.name !== 'window' || !('serviceWorker' in navigator)) return;
    const tag = `${r.host}:${r.window}`;
    navigator.serviceWorker.getRegistration().then((reg) => reg?.getNotifications({ tag }).then((ns) => ns.forEach((n) => n.close())));
  }, [r.name === 'window' ? `${r.host}:${r.window}` : '']);

  // The «Tareas» board takes the whole screen, on a computer as on a phone.
  if (r.name === 'tasks') {
    return (
      <div class="layout tasks-layout">
        <LimitsBar />
        <UpdateBanner />
        <Tasks />
        <Overlays />
      </div>
    );
  }

  const main =
    r.name === 'window' ? (
      target ? (
        <WindowView key={`${r.host}`} host={target.host} session={target.session} window={target.window} paneId={r.pane} />
      ) : (
        <Missing loading={wsStatus.value !== 'open' || hosts.value.find((h) => h.id === r.host)?.status !== 'ok'} />
      )
    ) : r.name === 'grid' ? (
      <Grid />
    ) : null;

  if (desktop) {
    const list = columnState('list');
    const pads = columnState('pads');
    // One aside per column, whatever its fold, with its edge first: the edge stays mounted when the
    // content swaps for the strip mid-drag, and keeps the pointer.
    return (
      <div
        class={`layout desktop ${list.folded ? 'folded' : ''} ${pads.folded ? 'pads-folded' : ''} ${columnDrag.value ? 'column-dragging' : ''}`}
        style={{ '--list-pref': `${list.width}px`, '--pads-pref': `${pads.width}px` }}
      >
        <LimitsBar />
        <UpdateBanner />
        <aside class={`sidebar ${list.folded ? 'rail' : ''}`}>
          <ColumnEdge column="list" />
          {list.folded ? (
            <Rail />
          ) : (
            <>
              <Header />
              <Tree />
            </>
          )}
        </aside>
        <main class="main">{main ?? <Empty />}</main>
        <aside class={`pads-side ${pads.folded ? 'rail' : ''}`}>
          <ColumnEdge column="pads" />
          {pads.folded ? <ScratchpadsRail /> : <RightColumn />}
        </aside>
        <Overlays />
      </div>
    );
  }
  return (
    <div class="layout mobile">
      <LimitsBar />
      <UpdateBanner />
      {main ?? (
        <>
          <Header />
          <Tree />
        </>
      )}
      {r.name === 'window' && <Drawer />}
      <ScratchpadsDrawer />
      <Overlays />
    </div>
  );
}

function Overlays() {
  // Opened from a dialog («Abrir» in «Nueva carpeta»): the file viewer goes over it; else below the dialogs.
  const overDialog = !!fileViewer.value?.overDialog;
  return (
    <>
      <Connections />
      <Settings />
      <ActivitySheet />
      {!overDialog && <FileViewerSheet />}
      <FilePeek />
      <HoverTip />
      <Dialogs />
      {overDialog && <FileViewerSheet />}
      <Palette />
      <Toasts />
    </>
  );
}

function Empty() {
  return (
    <div class="empty">
      <div class="empty-mark">›_</div>
      <p>Elige una ventana a la izquierda.</p>
      <p class="dim">Los pendientes (🙋 💬 ✅) aparecen arriba del todo.</p>
    </div>
  );
}

function Missing({ loading }: { loading: boolean }) {
  return (
    <div class="empty">
      {loading ? (
        <p class="dim">Cargando…</p>
      ) : (
        <>
          <p>Esa ventana ya no existe.</p>
          <a class="btn" href="#/">
            Volver a la lista
          </a>
        </>
      )}
    </div>
  );
}
