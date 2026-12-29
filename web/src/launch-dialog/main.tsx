// The second page of the panel's build: the dialog other programs show in a frame to add a task.
// It has no session, stores nothing and makes no request (.dependency-cruiser.cjs keeps the
// modules that do out of it): what it shows comes from its client, by messages.

import { render } from 'preact';
import '../styles.css';
import './launch-dialog.css';
import { connect } from './client';
import { LaunchDialog } from './LaunchDialog';

render(<LaunchDialog />, document.getElementById('app')!);
connect();
