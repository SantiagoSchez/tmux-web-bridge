// The messages between the dialog that adds a task (the hub's launch-dialog.html) and the
// program that shows it in a frame over its own page, the client. The two update apart: each
// ignores the messages and the fields it does not know, and a new field is optional.

/** What every message carries as `twb`, so neither side takes another script's for its own. */
export const LAUNCH_DIALOG = 'launch-dialog';

/** The dialog has loaded and listens. It goes to whoever holds the frame, so it says nothing else. */
export interface LaunchDialogReady {
  twb: typeof LAUNCH_DIALOG;
  type: 'ready';
  /** The version of the hub the dialog comes from. */
  version: string;
}

/** The client's answer to `ready`, once the frame has the focus: what the dialog is drawn with. */
export interface LaunchDialogInit {
  twb: typeof LAUNCH_DIALOG;
  type: 'init';
  title: string;
  theme: 'light' | 'dark';
}
