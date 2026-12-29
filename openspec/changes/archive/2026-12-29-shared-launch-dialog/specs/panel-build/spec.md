# Spec Delta

## MODIFIED Requirements

### Requirement: Browsers never keep the panel's shell

The hub SHALL serve the panel's shell, its page `index.html`, its service worker `sw.js` and its manifest `manifest.webmanifest`, and the page of the dialog other programs show, `launch-dialog.html`, with `Cache-Control: no-store`. The panel's built files whose name carries their content's hash (under `assets/`) SHALL be served as cacheable for a year and immutable. Every other file of the panel (fonts, icons) SHALL be served with `Cache-Control: no-cache`.

#### Scenario: The page is never stored

- **WHEN** a browser asks the hub for `/`, `/index.html`, `/sw.js` or `/manifest.webmanifest`
- **THEN** the answer carries `Cache-Control: no-store`

#### Scenario: The dialog's page is never stored

- **WHEN** a browser asks the hub for `/launch-dialog.html`
- **THEN** the answer carries `Cache-Control: no-store`

#### Scenario: A hashed built file is kept

- **WHEN** a browser asks the hub for `/assets/index-1a2b3c.js`
- **THEN** the answer carries `Cache-Control: public, max-age=31536000, immutable`

#### Scenario: A font or an icon is checked again

- **WHEN** a browser asks the hub for `/icons/icon-192.png` or a font under `/fonts/`
- **THEN** the answer carries `Cache-Control: no-cache`
