# Extensión de twb

Extensión de Chrome que añade a cada tarjeta de Trello y a cada issue de GitHub un botón para convertirla en una tarea del tablero «Agentes» de twb, a la cola o para lanzarla ya con Claude Code, Antigravity o GitHub Copilot CLI, sin salir del tablero o del repositorio. En Chrome se llama «twb». Vive en el repo de twb y se publica con sus mismas versiones: su versión es la del fichero `VERSION`.

Hasta la 1.39 se llamaba «Trello → twb» y solo servía en Trello. Si la tenías, mira [Si tenías la extensión de Trello](#si-tenías-la-extensión-de-trello).

## Dónde está el botón

- **Trello**: al pasar el ratón por una tarjeta aparece un botón con el icono de un terminal.
- **GitHub**: en la página de un issue, junto a su título (o flotando arriba a la derecha si la página no tiene un título que la extensión reconozca); en la lista de issues de un repositorio, en cada fila al pasar el ratón, sin abrir el issue. Las pull requests no tienen botón.

Lo pulsas y se abre el diálogo de twb, el mismo del panel, con sus desplegables, la mascota de cada agente y sus colores, claros u oscuros según el tema del sitio. Lo sirve tu servidor central, así que se actualiza con él. Eliges:

- **Carpeta**: una de «Nuevo espacio» (⚙️ Ajustes › Carpetas en twb), de todas las máquinas en una sola lista: la que tienen varias sale una vez, y cada una dice en qué máquina está o en cuántas. Una nota dice de qué máquinas no se listan las carpetas, porque no están conectadas o no se han podido leer. Al lanzarse, la tarea abre un agente nuevo en el espacio de esa carpeta, o lo crea si no está abierto. No se elige un espacio abierto: una tarea puede esperar horas en la cola, y ese espacio puede haberse cerrado.
- **Máquina**: una de las que tienen esa carpeta, con sus tareas en curso y su límite («3/10 en curso», en rojo si ha llegado a él) y la ruta de la carpeta en ella. Propone la menos cargada; si eliges otra a mano, se mantiene al cambiar de carpeta mientras la tenga. El límite solo avisa: «Ejecutar ya» lanza igualmente.
- **Agente**: Claude Code, Antigravity (`agy`) o GitHub Copilot CLI (`copilot`). Propone el de la última tarea que añadiste para esa máquina y esa carpeta; si no hay ninguna, el que arranca la máquina con su «Comando al abrir» (Claude Code si ese comando no arranca ninguno).
- **Prompt**: sale de la plantilla del panel, en ⚙️ Ajustes › Trello (`Haz la tarjeta {url}` por defecto) o ⚙️ Ajustes › GitHub (`Haz el issue {url}`), y se puede retocar antes de añadirla, también [dictando](#dictar-el-prompt).
- **En un worktree nuevo**: el agente trabaja en un worktree de ese nombre, que por defecto es la rama: `bugfix/` si la tarjeta o el issue tiene una etiqueta «bug», «bugfix», «fix» o «issue» (o sus plurales) (`feature/` en cualquier otro caso, también sin etiquetas), seguido del número y el título (`feature/142-arreglar-login-movil`), y se puede cambiar. El nombre entero cabe en los 64 caracteres que admite Claude Code. Recuerda su último valor. Parte de la rama de `origin` que elijas en «Rama base»: la lista se lee de la máquina al elegir la carpeta y propone la última que usaste en ese tablero o repositorio o, si no, la base del proyecto. Si el repositorio no tiene ramas en `origin`, o la lista no se ha podido leer, lo dice, deja añadirla sin rama base y ofrece «Volver a leer».
- **Saltar permisos**: arranca con `--dangerously-skip-permissions` en lugar del modo automático del agente (`--permission-mode auto` en Claude Code, `--mode auto` en Antigravity). GitHub Copilot CLI no tiene modo automático: sin marcarla pregunta antes de actuar, y marcada arranca con `--yolo`. Recuerda su último valor.

Mientras el diálogo está abierto, las teclas son suyas: lo que escribes no dispara los atajos de Trello ni los de GitHub. Escape descarta el dictado que esté grabando; si no lo hay, cierra la lista abierta y, sin ninguna, el diálogo.

Si el diálogo no se puede abrir, una tarjeta dice por qué: falta la dirección, el token o el permiso (con un botón que abre las opciones), el panel no contesta, no admite este navegador porque la dirección no es la misma con la que abres el panel (con el mismo botón), o es anterior a la extensión y hay que actualizarlo.

El diálogo tiene dos botones:

- **A la cola**: la tarea va a «En cola», en el tablero «Agentes» del panel, con el último puesto, y la cola la lanza cuando hay sitio dentro de sus límites (en el panel, el botón «Agentes» de la cabecera). El aviso dice su puesto en la cola de su máquina.
- **Ejecutar ya** (o Ctrl/Cmd+Enter): la lanza en ese momento, aunque la cola esté llena o en pausa. El aviso dice la máquina, el espacio y el agente, y si la tarjeta se ha movido o el issue se ha asignado.

Una tarjeta o un issue que ya tiene una tarea en cola o en marcha no admite otra: el diálogo lo dice y no añade nada.

Al lanzarse la tarea, con un botón o con la cola:

1. twb abre el agente, llamado como la tarjeta o el issue (o como el worktree, con `feat/` o `bug/` en lugar de `feature/` o `bugfix/`), y escribe el comando del agente elegido con el prompt: `claude … '<prompt>'`, `agy … '<prompt>'` o `copilot … -i '<prompt>'` (o `cd <worktree> && …` cuando crea él el worktree, en una máquina sin hook `WorktreeCreate`, y también con Antigravity y GitHub Copilot CLI, que no crean worktrees). Lo primero que hace ese agente es cambiarse el nombre por un resumen del título.
2. Con una tarjeta, el panel la mueve al final de la lista «Doing» de su tablero (la que se llame así, con emoji o sin él). Con un issue, se lo asigna al usuario del token de GitHub del panel.
3. Y lo comenta: en la tarjeta, «🤖 Lanzada en Mac › proyecto · agente «…»»; en el issue, «🤖 Lanzada con twb · agente «…»», sin la máquina ni el espacio, porque un issue de un repositorio público lo lee cualquiera.

El panel lo hace con sus propias cuentas, la de Trello (⚙️ Ajustes › Trello) y la de GitHub (⚙️ Ajustes › GitHub): la extensión no habla con Trello ni con GitHub. Si falla el paso 2 o el 3, la tarea ya está en marcha: sale un aviso, que también queda en la tarea del tablero, y no se deshace nada. Cuando la tarea termina, porque cierras su agente o la marcas como hecha, el tablero la pasa a «Hechas» y mueve la tarjeta a la lista «Done» o cierra el issue. El diálogo recuerda la última carpeta y la última rama base de cada tablero y de cada repositorio, no la máquina, que propone según la carga del momento, y el último agente de cada carpeta de cada máquina.

### Dictar el prompt

Junto a «Prompt» está el 🎤 de twb, con el modo de grabación, el atajo, los modelos y el glosario que tengas en el panel (⚙️ **Ajustes › Dictado** y **Ajustes › Atajos**). Lo que dictas entra donde estaba el cursor, y puedes seguir escribiendo mientras hablas. Los botones del diálogo esperan a que el dictado termine. El 🎤 aparece si el dictado está activado y el panel se abre por HTTPS.

La primera vez, Chrome pide el micrófono en nombre del sitio en el que estás («github.com quiere usar micrófonos»), no de twb. El permiso queda dado a ese sitio: con «Permitir esta vez» no se guarda, y puedes quitarlo en los ajustes del sitio. El sonido va directamente a tu servidor central.

## «Abrir carpeta» en este ordenador

Con la extensión cargada en el navegador desde el que usas el panel, «Abrir carpeta» abre la carpeta en ese ordenador, no en la máquina del fichero: el del visor de ficheros, el de cada fila del árbol «Archivos» y el de la pestaña de una carpeta. Sirve para una carpeta que tienen los dos, sincronizada bajo el home o en un disco montado en la misma ruta:

- Una ruta bajo el home de la máquina del fichero se busca en el mismo sitio de tu home (`/home/ana/Dropbox/x.md` en Linux es `/Users/ana/Dropbox/x.md` en el Mac); cualquier otra, tal cual.
- En macOS, Finder muestra la carpeta con el fichero (o la carpeta) seleccionado; en Linux, la abre el gestor de ficheros. La pestaña de una carpeta la abre por dentro, con su contenido; un ayudante de un kit anterior la muestra seleccionada en la de arriba hasta que actualices el kit.
- Si el fichero no está en este ordenador, el panel lo dice y no abre nada en ninguna máquina.

Lo hace un ayudante del kit (native messaging), que el kit registra en Chrome, Chromium, Brave y Edge (los que tengan perfil) en las máquinas con la extensión activada en ⚙️ **Ajustes › Extensión**. Sin él, o en el móvil, el botón abre la carpeta en la máquina del fichero, como siempre. Las opciones de la extensión dicen si el ayudante contesta. Si acabas de activarlo, recarga el panel.

## Instalación

1. Consíguela en la máquina donde usas Chrome. Lo más sencillo es que la ponga el kit: en el panel, ⚙️ **Ajustes › Extensión › Instalarla en las máquinas**, activa esa máquina (necesita el kit 1.40.0 o posterior). La descarga en `~/.local/share/tmux-web-bridge/browser-extension`, y el panel te dice la carpeta. Si no, descarga `twb-browser-extension-vX.Y.Z.zip` de la [release de GitHub](https://github.com/SantiagoSchez/tmux-web-bridge/releases/latest) de la misma versión que tu servidor central y descomprímelo en una carpeta que vayas a conservar; o constrúyela: en la raíz del repo, `pnpm install && pnpm --filter browser-extension build`, que la deja en `browser-extension/dist/`.
2. En `chrome://extensions`, activa el **Modo de desarrollador**, pulsa **Cargar descomprimida** y elige esa carpeta (la que tiene `manifest.json`). Chrome la carga desde ahí cada vez. Su id es el mismo en cualquier carpeta y máquina.
3. Se abren las opciones (también con el icono de la extensión). Rellena la **dirección del panel de twb** y el **token de la extensión**: el token se genera en el panel, en ⚙️ **Ajustes › Tokens de acceso**, y solo se muestra una vez. Tiene que ser de **lectura y escritura**: con uno de solo lectura las opciones dicen que está conectado, pero la extensión no puede añadir tareas.
4. **Guardar y probar** pide permiso para llegar al panel y comprueba que el panel tenga cuenta de Trello y de GitHub. La de Trello son la API key y el token de un Power-Up tuyo ([trello.com/power-ups/admin](https://trello.com/power-ups/admin)), en ⚙️ **Ajustes › Trello**; la de GitHub, un token con el permiso «Issues» de lectura y escritura, en ⚙️ **Ajustes › GitHub**. Sin una de ellas, la extensión no añade tareas sobre ese sitio.

### Si tenías la extensión de Trello

La extensión de twb la sustituye en otra carpeta. Si el kit de la máquina la tenía activada, su primera actualización a la 1.40 descarga la nueva en `~/.local/share/tmux-web-bridge/browser-extension` y lo avisa una vez. Para Chrome es otra extensión, así que hay que hacer esto una vez en cada máquina:

1. En `chrome://extensions`, quita «Trello → twb».
2. Carga la carpeta nueva con **Cargar descomprimida**.
3. En sus opciones, vuelve a poner la dirección del panel y el token: el de antes sigue valiendo.

La carpeta de antes, `~/.local/share/tmux-web-bridge/trello-extension`, se queda donde estaba: bórrala cuando quieras.

### Actualizarla

Con la máquina activada en el panel, cada actualización de su kit («Actualizar» en el panel, o un `git checkout` de la release en el clon) descarga la extensión de esa release en su carpeta. La extensión lo nota: su icono muestra **↑**, y su diálogo y sus opciones avisan con un botón que abre su tarjeta en `chrome://extensions`, donde se recarga con el botón de recargar. También se pone al día al reiniciar Chrome. No se recarga sola: en las pruebas, `chrome.runtime.reload()` dejaba la extensión desactivada.

A mano: descomprime el `.zip` de la release nueva encima de la misma carpeta (o `pnpm --filter browser-extension build`) y recárgala igual. Las opciones se conservan; después, recarga la pestaña de Trello o de GitHub. Desde la 1.45, la extensión pide dos permisos más, `nativeMessaging` (hablar con el ayudante de «Abrir carpeta») y `scripting` (su parte en las páginas del panel): Chrome los da al recargarla, sin preguntar. Una release nueva de twb puede cambiar la API (`/api/ext/*`): conviene actualizar a la vez el servidor central y la extensión. El diálogo lo sirve el servidor central: con uno anterior a esta versión, la extensión no añade tareas y pide actualizar twb.

## Cómo funciona

| Fichero | Qué hace |
| --- | --- |
| `src/content.ts` | Abre `shell.html` en un diálogo modal, dentro de un shadow DOM cerrado, enseña los avisos y tiene un adaptador por sitio. En trello.com, el botón de cada tarjeta (`li[data-testid="list-card"]`, con el id en `data-card-id`). En github.com, los issues se reconocen por su dirección, la de la página y la de cada enlace de la lista, nunca por las clases de GitHub. |
| `src/shell.ts` | La página de la extensión (`shell.html`) que va entre el sitio y el diálogo del servidor central (`/launch-dialog.html`), que enseña en un marco. Le contesta con lo que pide al service worker, y nunca ve el token. Si no hay diálogo que enseñar, dibuja la tarjeta que dice por qué. Los mensajes están en [`docs/launch-dialog.md`](../docs/launch-dialog.md). |
| `src/openings.ts` | La clave de cada diálogo abierto: el service worker solo contesta a `shell.html` con una de ellas. Con tests. |
| `src/background.ts` | El service worker: habla con twb (`/api/ext/*`, con `Authorization: Bearer`) y le pasa las tareas a `/api/ext/tasks`. Trello, GitHub y el tablero los lleva el panel. También habla con el ayudante del kit (`tmux_web_bridge.host`, `host-kit/twb-native-host.sh`), solo para las páginas del panel y las opciones, y registra `panel.js` para el origen del panel de las opciones. |
| `src/panel.ts` | En las páginas del panel: le dice si el ayudante contesta y le pasa sus «Abrir carpeta», por `window.postMessage`, solo a mensajes de su propia ventana y origen. Los mensajes se comprueban con `shared/local-folder.ts`, el mismo que usa el panel. |
| `src/options.ts` | La página de opciones. Todo se guarda en `chrome.storage.local`. |
| `src/logic.ts` | Lo que no depende del navegador: la tarjeta o el issue del diálogo, qué se guarda de sus elecciones, qué dice cuando el panel falla y qué enlaces de GitHub son issues. Las plantillas, el origen de una tarea y los mensajes del diálogo vienen de `shared/`, que comparte con el panel. Con tests. |
| `src/types.ts` | Los tipos propios de la extensión. Los de la API de twb (`Ext*`) vienen de `shared/types.ts`, los mismos que usa el servidor central (`server/src/index.ts`). |

La API está documentada en el [README de twb](../README.md#api-de-la-extensión-de-twb). El permiso para el panel se pide al guardar las opciones (`optional_host_permissions`), solo para su origen.

## Desarrollo

Desde la raíz del repo, `pnpm typecheck` y `pnpm test` la incluyen junto con el servidor y la web. Solo la extensión:

```sh
pnpm --filter browser-extension dev        # build en modo vigilancia
pnpm --filter browser-extension package    # build y twb-browser-extension-vX.Y.Z.zip, el de las releases
pnpm --filter browser-extension typecheck
pnpm --filter browser-extension test
```

Sus cambios no llegan al servidor central: la imagen de Docker no construye la extensión, y el panel solo se despliega con cada release.

Para probarla en un navegador headless contra un hub local, `TWB_EXTRA_HOSTS='http://127.0.0.1/*' pnpm --filter browser-extension build` concede de antemano el permiso del hub: un navegador sin pantalla no puede contestar al aviso de permisos.
