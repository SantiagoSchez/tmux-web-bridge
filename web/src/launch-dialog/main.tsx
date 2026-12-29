// The second page of the panel's build: the dialog other programs show in a frame to add a task.
// It has no session, stores nothing and makes no request (.dependency-cruiser.cjs keeps the
// modules that do out of it): what it shows comes from its client, by messages.

import { render } from 'preact';
import '../styles.css';
import './launch-dialog.css';
import { connect } from './client';
import { LaunchDialog } from './LaunchDialog';

const app = document.getElementById('app')!;
// Opened on its own there is nobody to show anything to: it only says what it is.
if (window.parent === window) {
  render(<p class="ld-alone">Este es el diálogo de twb para añadir tareas: lo abre, dentro de su propia página, el programa que lo usa.</p>, app);
} else {
  render(<LaunchDialog />, app);
  connect();
}
