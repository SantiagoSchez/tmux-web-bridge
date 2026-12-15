# file-viewer Specification

## Purpose

The panel's file viewer: a file opened from the terminal, the changed files of a window's repository and each file's diff, and how its screens open over one another and close.

## Requirements

### Requirement: A changed file shows its type's icon

Each row of «Ficheros cambiados» SHALL show the icon of its file's type, the same the file explorer shows for that name, between the git status letter and the file's name.

#### Scenario: A modified source file and a new image

- **GIVEN** a repository whose changes are `src/app.ts` modified and `docs/captura.png` new
- **WHEN** «Ficheros cambiados» lists them
- **THEN** the row of `app.ts` shows «M», then the code icon, then `app.ts`
- **AND** the row of `captura.png` shows «N», then the image icon, then `captura.png`

### Requirement: An HTML file opens rendered

The file viewer SHALL show a file whose name ends in `.html` or `.htm`, in any letter case, rendered as a page inside the viewer, with a «Ver el texto» button that shows its source with line numbers. In the source, the button SHALL read «Ver renderizado» and SHALL bring the rendered page back. The explorer's preview SHALL show the page rendered, as it shows what the viewer shows.

#### Scenario: A report opens as a page

- **GIVEN** a machine with `~/informe.html`, a page with a heading «Resumen» and a table
- **WHEN** the user opens `~/informe.html` in the file viewer
- **THEN** the viewer shows the heading «Resumen» and the table as a page, not their HTML tags
- **AND** a «Ver el texto» button is shown

#### Scenario: The source on demand

- **GIVEN** `~/informe.html` open in the file viewer, rendered
- **WHEN** the user taps «Ver el texto»
- **THEN** the viewer shows the file's HTML with its line numbers and a «Ver renderizado» button
- **AND** tapping «Ver renderizado» shows the page again

#### Scenario: Upper-case extension

- **GIVEN** a machine with `~/PORTADA.HTM`
- **WHEN** the user opens it in the file viewer
- **THEN** the viewer shows it rendered

#### Scenario: A page opened through a symbolic link

- **GIVEN** `~/ultimo.html`, a symbolic link to `~/informes/informe.html`, which uses `estilo.css` of its own folder
- **WHEN** the user opens `~/ultimo.html` in the file viewer
- **THEN** the viewer shows `informe.html` rendered with the styles of `~/informes/estilo.css`

### Requirement: «Abrir aparte» opens an HTML file rendered

«Abrir aparte» on an HTML file SHALL open the rendered page, whole, in a new browser tab, with the same limits as the page inside the viewer.

#### Scenario: The page in a tab of its own

- **GIVEN** `~/informe.html` open in the file viewer
- **WHEN** the user taps «Abrir aparte»
- **THEN** a new tab shows the page rendered, with its heading «Resumen» and its table

### Requirement: A rendered page runs its scripts without the hub's session

A rendered HTML page SHALL run its JavaScript, and SHALL run it with an origin of its own that is neither the hub's nor any other site's: its scripts SHALL NOT read the hub's cookies, the panel's storage or the panel's page, and its requests SHALL NOT carry the hub's session.

#### Scenario: A chart drawn by a script

- **GIVEN** `~/grafico.html`, whose inline script draws a chart into a `<canvas>`
- **WHEN** the user opens it in the file viewer
- **THEN** the chart is drawn

#### Scenario: A script cannot use the hub's API

- **GIVEN** `~/raro.html`, whose script calls the hub's `/api/` endpoints and reads `document.cookie`
- **WHEN** the user opens it in the file viewer or with «Abrir aparte», with password login or through `tailscale serve`
- **THEN** the hub refuses its API calls, and the script reads no cookie of the hub

#### Scenario: A script cannot reach the panel

- **GIVEN** `~/raro.html`, whose script reads `window.parent.document` and `localStorage`
- **WHEN** the user opens it in the file viewer
- **THEN** the browser refuses both, and the panel keeps working

### Requirement: A rendered page loads the files of its folder

A rendered HTML page SHALL load the files its relative URLs name in its own folder and in the folders below it (stylesheets, scripts, images, fonts, data files read by its scripts and other HTML pages it links to), each with the content type of its extension.

#### Scenario: A stylesheet and an image next to the page

- **GIVEN** `~/web/index.html`, which uses `estilo.css` and `img/logo.png` of its folder
- **WHEN** the user opens `~/web/index.html` in the file viewer
- **THEN** the page shows with the styles of `estilo.css` and the image `img/logo.png`

#### Scenario: Data read by a script

- **GIVEN** `~/web/index.html`, whose script reads `datos.json` of its folder with `fetch`
- **WHEN** the user opens it in the file viewer
- **THEN** the script gets the content of `datos.json`

#### Scenario: Data read with a JSON request

- **GIVEN** `~/web/index.html`, whose script reads `datos.json` with a `fetch` that sends `Content-Type: application/json`
- **WHEN** the user opens it in the file viewer
- **THEN** the script gets the content of `datos.json`

#### Scenario: A link to another page of the folder

- **GIVEN** `~/web/index.html` rendered in the viewer, with a link to `otra.html` of its folder
- **WHEN** the user taps the link
- **THEN** `otra.html` shows rendered in the same place, with the same limits

### Requirement: A rendered page reaches nothing outside its folder or hidden

A rendered HTML page SHALL NOT get any file or folder outside the folder of the HTML file it was opened from, nor any whose path below that folder has a part starting with a dot, whatever path, encoding or symbolic link it asks through. When that folder is the root of the disk, the machine's home folder or a folder above it, or a temporary root (`/tmp`, `/var/tmp`, or the machine's `$TMPDIR`), the page SHALL get only its own HTML file. Such a request SHALL be refused with no content.

#### Scenario: A hidden file next to the page

- **GIVEN** `~/proyecto/informe.html` and `~/proyecto/.env`
- **WHEN** the page's script asks for `.env`
- **THEN** the hub refuses it and the script gets none of its content

#### Scenario: A hidden folder below the page

- **GIVEN** `~/proyecto/informe.html` and `~/proyecto/.git/config`
- **WHEN** the page asks for `.git/config`
- **THEN** the hub refuses it

#### Scenario: A file above the page's folder

- **GIVEN** `~/proyecto/docs/informe.html` and `~/proyecto/notas.txt`
- **WHEN** the page asks for `../notas.txt`, or the same path with its dots or slashes percent-encoded
- **THEN** the hub refuses it

#### Scenario: A symbolic link that points out

- **GIVEN** `~/proyecto/informe.html` and `~/proyecto/clave`, a symbolic link to `~/.ssh/id_ed25519`
- **WHEN** the page asks for `clave`
- **THEN** the hub refuses it

#### Scenario: A page in the home folder gets only itself

- **GIVEN** `~/informe.html`, which uses `estilo.css` of its folder, and `~/notas.txt`
- **WHEN** the user opens `~/informe.html` in the file viewer and its script asks for `notas.txt`
- **THEN** the page shows without the styles of `estilo.css`
- **AND** the hub refuses `notas.txt`

#### Scenario: The page's own folder may be hidden

- **GIVEN** `~/.cache/informes/informe.html` with `estilo.css` next to it
- **WHEN** the user opens `~/.cache/informes/informe.html` in the file viewer
- **THEN** the page shows with the styles of `estilo.css`

### Requirement: A rendered page loads nothing from outside the hub

A rendered HTML page SHALL NOT load or send anything to another site: scripts, styles, images, fonts, frames and requests SHALL only reach its own folder through the hub, plus inline code, `data:` and `blob:` URLs. This limit does not cover navigation (a link the user taps, or a script moving its own page, can leave the hub), nor the peer-to-peer connections (WebRTC) and the DNS lookups that some browsers let a script start.

#### Scenario: A library from a CDN

- **GIVEN** `~/grafico.html`, which loads a charting library from a public CDN
- **WHEN** the user opens it in the file viewer
- **THEN** the browser does not request the library and the page shows without it

#### Scenario: A request to another site

- **GIVEN** `~/raro.html`, whose script sends a `fetch` and loads an image from another site
- **WHEN** the user opens it in the file viewer
- **THEN** the browser blocks both and the other site receives no request

### Requirement: A page's address works only for a while

The address a rendered page is served from SHALL stop working 24 hours after the panel obtained it, even if it was used in between, and when the hub restarts. With password login it SHALL also stop working when the session that opened it ends, closed from the panel or expired. A stopped address SHALL answer with a page saying, in Spanish, to open the file again from the panel. Opening the file again in the viewer SHALL give a working address.

#### Scenario: A tab reloaded the next day

- **GIVEN** `~/informe.html` opened with «Abrir aparte» more than 24 hours ago, and its tab reloaded several times since
- **WHEN** the user reloads the tab
- **THEN** the tab says the link has expired and to open the file again from the panel

#### Scenario: An expired session

- **GIVEN** the hub with password login, and `~/informe.html` opened with «Abrir aparte» from a session
- **WHEN** that session expires for lack of use and the tab is reloaded
- **THEN** the tab says the link has expired


#### Scenario: A closed session

- **GIVEN** the hub with password login, and `~/informe.html` opened with «Abrir aparte» from a session
- **WHEN** that session is closed from Ajustes and the tab is reloaded
- **THEN** the tab says the link has expired

### Requirement: A page's address works only from where it was opened

The address a rendered page is served from SHALL work only for requests from the network address that obtained it. A request from another address SHALL get the same page as a stopped address, and no file.

#### Scenario: The address used from another network

- **GIVEN** `~/informe.html` opened with «Abrir aparte» from one network address
- **WHEN** its address is requested from another network address
- **THEN** the hub answers the page saying the link has expired, and serves no file

### Requirement: A rendered page plays its videos and sounds

The hub SHALL answer a rendered page's request for a part of one of its files (an HTTP `Range` request) with that part, so that a video or a sound inside the page plays and seeks in every browser.

#### Scenario: Seeking in a video of the page

- **GIVEN** `~/web/index.html`, which shows `clip.mp4` of its folder in a `<video>`
- **WHEN** the user opens it in the file viewer and moves the video to its middle
- **THEN** the video plays from there

### Requirement: «Abrir aparte» plays a video or a sound

«Abrir aparte» on a video or a sound file SHALL open it in a new tab with the browser's player, ready to play and to seek, as the viewer plays it. Opening it SHALL NOT run anything the file holds.

#### Scenario: A video in a tab of its own

- **GIVEN** `~/videos/demo.mp4` open in the file viewer
- **WHEN** the user taps «Abrir aparte»
- **THEN** a new tab shows the video with the browser's player, and it plays

### Requirement: The hub's API answers only the panel

The hub SHALL refuse a request to its API that comes from another website, from another subdomain of the hub's domain, or from a rendered page, with password login and through `tailscale serve` alike. It SHALL serve such a request when it carries an `Origin` listed in `allowedOrigins`. A file's address opened from the panel, or typed in the address bar, SHALL keep working. This holds when the hub is served over HTTPS, as browsers tell where a request comes from only there.

#### Scenario: A link from another website

- **GIVEN** a page of another website with a link to the hub's `/api/files` address of `~/informe.md`
- **WHEN** the user, logged in to the hub, follows the link
- **THEN** the hub refuses the request and serves nothing of the file

#### Scenario: A page of another subdomain

- **GIVEN** the hub at `panel.example.com` and a page at `otra.example.com` that requests `/api/files` of the hub
- **WHEN** a logged-in user opens that page
- **THEN** the hub refuses the request

#### Scenario: An allowed origin

- **GIVEN** `allowedOrigins` holding `http://localhost:5173`
- **WHEN** a script of that origin sends a `fetch` to the hub's API
- **THEN** the hub serves it as it serves the panel

### Requirement: «Abrir carpeta» shows the file in its machine's file manager

The file viewer SHALL have an «Abrir carpeta» button next to «Abrir aparte», on every device and for every kind of file. When the panel's browser has no twb extension whose helper answers, it SHALL open the file manager on the machine where the file is: on macOS, Finder showing the file's folder with the file selected; on Linux, the file's folder in the machine's graphical session. When it opens, the panel SHALL say so, naming the machine.

#### Scenario: A file on a Mac

- **GIVEN** the viewer showing `src/app.ts` of a window on a macOS machine called «mac», in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on that machine shows the folder of `src/app.ts` with the file selected, and the panel says the folder was opened on «mac»

#### Scenario: A file on a Linux desktop

- **GIVEN** the viewer showing `~/notes/plan.md` on a Linux machine with a graphical session open, in a browser without the twb extension
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the machine's file manager opens `~/notes` in that session, and the panel says the folder was opened there

#### Scenario: From the phone

- **GIVEN** the viewer open on a phone, showing a file of a macOS machine
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder opens on that machine, not on the phone

#### Scenario: The extension without its helper

- **GIVEN** the panel in a browser with the twb extension, on a computer whose kit has not installed the extension's helper
- **WHEN** the owner presses «Abrir carpeta» on a file of «mac»
- **THEN** Finder opens on «mac», and the panel says the folder was opened on «mac»

### Requirement: «Abrir carpeta» says why it could not open

When the file manager cannot be opened, the panel SHALL show an error that says why, and nothing SHALL open. A Linux machine with no graphical session SHALL be reported as having none. A file that no longer exists SHALL be reported as missing on its machine.

#### Scenario: A server with no graphical session

- **GIVEN** the viewer showing a file of a Linux machine that has no graphical session
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that the machine has no graphical session to open the folder in

#### Scenario: The file was deleted

- **GIVEN** the viewer showing a file that has since been deleted on its machine
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that the file does not exist on that machine

### Requirement: «Abrir carpeta» opens on the panel's computer through the extension

When the panel's browser has the twb extension and its helper answers, «Abrir carpeta» SHALL open the folder that holds the file on the computer the browser runs on, and nothing SHALL open on the file's machine. On macOS, Finder SHALL show that folder with the file selected; on Linux, the folder SHALL open in the file manager. The panel SHALL say the folder was opened on this computer, naming it.

#### Scenario: A Linux file opened on the Mac in front of the owner

- **GIVEN** the panel in a browser with the extension and its helper on a Mac, and the viewer showing `~/Dropbox/notes/plan.md` of «linux-box», a file the Mac also has under its home
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** Finder on the Mac shows `~/Dropbox/notes` with `plan.md` selected, nothing opens on «linux-box», and the panel says the folder was opened on this computer

#### Scenario: A Mac file opened on a Linux desktop

- **GIVEN** the panel in a browser with the extension and its helper on a Linux desktop, and the viewer showing a file of «mac» under its home that the Linux desktop also has under its home
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the Linux desktop's file manager opens the folder that holds that file

### Requirement: The panel's computer finds the file under its own home

On the panel's computer, a file under its machine's home SHALL be looked up at the same place under the local home, and any other path SHALL be looked up as it is.

#### Scenario: A path under the home

- **GIVEN** a file `/home/ana/Dropbox/notes/plan.md` of a Linux machine whose home is `/home/ana`, and the panel on a Mac whose home is `/Users/ana`
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the Mac looks for `/Users/ana/Dropbox/notes/plan.md`

#### Scenario: A path outside the home

- **GIVEN** a file `/srv/data/report.pdf` of its machine, and the panel on a computer that has `/srv/data/report.pdf`
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** that computer opens `/srv/data`

### Requirement: «Abrir carpeta» on the panel's computer says when the file is not there

When the file is not on the panel's computer at the path it looks up, the panel SHALL show an error that names that path and says it is not on this computer, and nothing SHALL open on any machine.

When the panel's computer denies access to that path, the error SHALL say that permission is missing, not that the file is not there.

#### Scenario: A file only on its machine

- **GIVEN** the panel in a browser with the extension and its helper, and the viewer showing `~/work/log.txt` of «linux-box», which this computer does not have
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that `~/work/log.txt` is not on this computer, and no file manager opens on this computer or on «linux-box»

#### Scenario: A file the browser has no permission to see

- **GIVEN** the panel in a browser with the extension and its helper on a Mac whose privacy settings deny the browser access to `~/Documents`, and the viewer showing `~/Documents/plan.md` of «linux-box», which the Mac has at the same path
- **WHEN** the owner presses «Abrir carpeta»
- **THEN** the panel shows an error saying that macOS does not let the browser see `~/Documents/plan.md` and that access is granted in System Settings › Privacy & Security › Files and Folders, not that the file is missing, and no file manager opens

### Requirement: The changed files show as a tree on demand

«Ficheros cambiados» SHALL have a switch between the list and a tree of folders. Each device SHALL remember the switch across reloads; a device that never used it SHALL show the list. The tree SHALL show the same files as the list, search included, under their folders, folders before files, each group in name order, ignoring letter case. Each file SHALL keep its status, its type's icon and its former path when renamed.

#### Scenario: Switching to the tree

- **GIVEN** «Ficheros cambiados» listing `web/src/app.ts`, `web/src/styles.css` and `README.md`
- **WHEN** the owner turns the tree on
- **THEN** it shows the folder `web/src` holding `app.ts` and `styles.css`, and then `README.md` at the root, each file with its status

#### Scenario: The choice survives a reload

- **GIVEN** the tree turned on in «Ficheros cambiados» on one computer
- **WHEN** the owner reloads the panel and opens «Ficheros cambiados» again
- **THEN** it shows the tree

#### Scenario: Searching in the tree

- **GIVEN** the tree of «Ficheros cambiados» with `web/src/app.ts`, `web/src/styles.css` and `server/src/app.ts`
- **WHEN** the owner types `app` in the search box
- **THEN** the tree shows `web/src` with `app.ts` and `server/src` with `app.ts`, and no `styles.css`

### Requirement: The tree of changed files joins single folders and folds

In the tree of «Ficheros cambiados», a folder whose only content is one folder SHALL show joined to it in one row (`web/src/components`), and each folder row SHALL show how many changed files it holds. Every folder SHALL start unfolded, and tapping a folder row SHALL fold or unfold it. What is folded SHALL be kept going into a diff and back to its tab, and cleared when «Ficheros cambiados» opens again after its tab was closed.

#### Scenario: A chain of single folders

- **GIVEN** the changed files `web/src/components/Files.tsx` and `web/src/components/Tree.tsx`, and no other file under `web`
- **WHEN** the tree shows them
- **THEN** one folder row reads `web/src/components` with «2», holding `Files.tsx` and `Tree.tsx`

#### Scenario: Folding a folder

- **GIVEN** the tree showing the folder `web/src` with 3 files
- **WHEN** the owner taps the `web/src` row
- **THEN** its files are no longer shown, and the row still reads «3»

#### Scenario: A diff keeps the folds

- **GIVEN** the tree with `server/src` folded
- **WHEN** the owner opens the diff of `web/src/app.ts` and goes back to the tab «Ficheros cambiados»
- **THEN** `server/src` is still folded

### Requirement: The tree of changed files shows a line per level

In the tree of «Ficheros cambiados», lines SHALL join each row to its folder as in the project tree: a vertical line down from the folder's arrow, unbroken, a horizontal line to each row, and the vertical line ending at the folder's last row.

#### Scenario: Nested folders

- **GIVEN** the tree of «Ficheros cambiados» with `server/src/app.ts` and `server/src/routes/files.ts` changed
- **WHEN** the owner looks at the row of `files.ts`
- **THEN** a horizontal line joins it to the vertical line from the arrow of `routes`, and the line from the arrow of `server/src` runs beside it only when `server/src` has a row after `routes`

### Requirement: The changed files show in compact rows

The rows of «Ficheros cambiados», in its list and in its tree, SHALL be as tall as the rows of the project tree: on a computer each row SHALL take the height of one line of text and a small margin, and on a touch screen the height a finger needs, no more.

#### Scenario: Many changed files on a computer

- **GIVEN** a window of a computer 800 px tall and 40 changed files
- **WHEN** the owner opens «Ficheros cambiados»
- **THEN** each file's row is as tall as a row of the project tree, and more than 20 files show without scrolling

### Requirement: Text files show highlighted, with their lines wrapped on demand

A text file's tab, a Markdown or HTML file's text view and the explorer's preview of a text file SHALL show the text with line numbers, highlighted by the type its name gives, plain for a name of no known type. An «Ajustar líneas» switch SHALL wrap the long lines to the width shown, remembered by each device across reloads and off on a device that never used it. A file opened at a line SHALL show that line marked and in view.

#### Scenario: A TypeScript file

- **GIVEN** the file `src/app.ts`
- **WHEN** the owner opens it
- **THEN** its keywords, strings and comments show each in a colour of the theme, with the line numbers on the left

#### Scenario: A name of no known type

- **WHEN** the owner opens `LICENSE`
- **THEN** its text shows plain, with its line numbers

#### Scenario: Wrapping a long line

- **GIVEN** the tab of a Markdown file's text whose line 3 is 400 characters long, on a phone
- **WHEN** the owner turns «Ajustar líneas» on
- **THEN** line 3 continues on the following rows within the tab's width, under its single line number, and nothing scrolls sideways

#### Scenario: The switch survives a reload

- **GIVEN** «Ajustar líneas» on, on one computer
- **WHEN** the owner reloads the panel and opens a text file
- **THEN** its long lines are wrapped

#### Scenario: Opened at a line

- **WHEN** the owner taps `src/app.ts:120` in the terminal
- **THEN** the tab shows line 120 marked and in view
