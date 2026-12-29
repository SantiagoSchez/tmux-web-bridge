# Plugin de Stream Deck de twb

Plugin para la app de Stream Deck de Elgato que pone el estado de twb en las teclas: qué agente te espera, cuántas tareas hay en el tablero, el uso de los límites de una cuenta y la carga de una máquina, con la mascota del agente animada en su tecla, y atajos que abren el espacio de una carpeta. Una pulsación abre el panel justo donde hace falta. Lee la [ruta de estado](../README.md#ruta-de-estado) del servidor central, con su token de solo lectura, y no puede cambiar nada por sí mismo: el espacio de un atajo lo abre el panel, con tu sesión.

Vive en el repo de twb y se publica con sus mismas versiones. Funciona en Mac y en Windows, con la app de Stream Deck 7.1 o posterior.

## Las teclas

Están en la categoría **twb** de la app.

- **Agente esperando**: la mascota del agente de los paneles (Clawd para Claude Code, la de Antigravity para `agy` y la de GitHub Copilot CLI para `copilot`), animada y en la pose de lo que hacen, la misma que dibuja el panel. Si alguno pregunta, pide atención o ha terminado, la tecla enseña la mascota de su agente más urgente, en la pose de su estado (con un «?», un «!» o una marca de visto) sobre el color de ese estado, con cuántos esperan en un círculo arriba a la izquierda y el nombre de la ventana del más urgente debajo. Si no espera ninguno, enseña a trabajar (con su martillo) a la mascota del primer agente ocupado, y si no hay nada, la mascota por defecto dormida, con su «z». La mascota de un panel sale con la paleta de colores que su espacio eligió en el panel («Colores de las mascotas»); la dormida, con los colores originales.
  - Una pulsación corta abre ese panel, el más urgente.
  - Mantenerla pulsada medio segundo abre el siguiente, en orden de urgencia, y vuelve al primero después del último. Así se recorren todos sin mirar el panel.
  - En sus ajustes puede seguir solo una máquina, solo los espacios con un nombre, o un espacio de una máquina: entonces cuenta, abre y anima solo esos paneles. Sin filtro sigue los de todas.
  - En sus ajustes, **Mascota por defecto** elige la que duerme cuando no hay nada: Clawd (Claude Code), la de siempre, Antigravity o GitHub Copilot CLI.
  - Si ya tenías puesta la tecla «Claude esperando», sigue en su sitio y con sus ajustes, ahora con el nombre «Agente esperando».
- **Agentes**: cuántas tareas hay en cola y en marcha. Al pulsarla abre el tablero.
- **Límites de las cuentas**: el uso de 5 h y el semanal de la cuenta que elijas, sea de Claude Code o de Gemini (en la lista, las de Gemini llevan «(Gemini)» detrás del alias), en verde, en ámbar desde el 60 % y en rojo desde el 80 %, como la tira del panel. «—» si el servidor central aún no sabe uno de los dos; «Sin cuenta» si la cuenta ya no está. Con una cuenta elegida, al pulsarla abre el panel. Con **Todas**, la tecla enseña cada cuenta por turno, 5 segundos cada una, y al pulsarla pasa en el momento a la siguiente.
  - Si ya tenías puesta la tecla «Límites de Claude», sigue en su sitio y con sus ajustes, ahora con el nombre «Límites de las cuentas». Con un servidor central anterior, que no dice de qué agente es cada cuenta, todas cuentan como de Claude Code.
- **Máquina**: el nombre de una máquina y uno o dos valores entre CPU, memoria, temperatura y disco (CPU y memoria si no eliges). Un valor por encima del umbral del panel sale en rojo. Si el servidor central no llega a la máquina, la tecla se pone roja y dice «Sin conexión». «—» para un valor que el servidor central no lee porque el panel lo oculta (⚙️ **Ajustes › Máquinas**). Al pulsarla abre la primera ventana del primer espacio de esa máquina, en el orden del panel; si está desconectada, abre el panel.
- **Atajo**: una carpeta de «Nuevo espacio» de una máquina, con su nombre y el de la máquina debajo. Al pulsarla, el panel abre el espacio de esa carpeta con el comando de la máquina o, si ya está abierto, va a él, como «Nuevo espacio». En sus ajustes eliges la máquina y una de sus carpetas; en una carpeta con subcarpetas escribes además el nombre de la subcarpeta. Si la máquina no está conectada («Sin conexión», en rojo), la carpeta ya no está en su lista («Sin carpeta») o falta la subcarpeta o su nombre no vale (lleva «/» o empieza por punto), la pulsación muestra la marca de alerta y no abre nada.

El campo **Título** de la app de Stream Deck pone tu propio nombre a la tecla, con la letra, el tamaño, el color y la posición (arriba, en medio, abajo) que elijas en el menú «T». Con un título y «Mostrar título» activado, la tecla quita su rótulo para dejarle el sitio: el nombre de la máquina en Máquina, «Agentes» en Agentes, el alias de la cuenta en Límites de las cuentas y el nombre de la carpeta en Atajo (con «Todas» se queda el alias, que es lo que distingue las cuentas). Los números se quedan; coloca el título donde no los tape. Con el título vacío o «Mostrar título» desactivado, la tecla vuelve a su rótulo. En las teclas que pusiste con la versión 1.44.0 «Mostrar título» puede estar desactivado: actívalo en el menú «T».

Si las teclas no pueden leer el servidor central, todas dicen por qué: «Configura el hub» sin dirección o sin token, «Token no válido» si el servidor central lo rechaza (por ejemplo, porque se ha revocado) y «Sin conexión» si lleva 5 segundos sin responder.

El plugin pregunta al servidor central una vez por segundo, con una sola consulta para todas las teclas, y solo mientras alguna está en pantalla.

## Instalación

1. Descarga `twb-stream-deck-vX.Y.Z.streamDeckPlugin` de la [release de GitHub](https://github.com/SantiagoSchez/tmux-web-bridge/releases/latest) de la misma versión que tu servidor central, en el ordenador que tiene la app de Stream Deck.
2. Ábrelo con doble clic. La app instala el plugin, o sustituye el que había.
3. Arrastra una tecla de la categoría **twb** al Stream Deck.
4. En los ajustes de la tecla, rellena **Hub** con la dirección del panel (`https://…`, la misma que abres en el navegador) y **Token** con un token de ⚙️ **Ajustes › Tokens de acceso** del panel, que solo se muestra una vez al crearlo y basta con que sea de solo lectura. Se ponen una vez y valen para todas las teclas, igual que **Abrir en** (ver [Que se abra en la app del panel](#que-se-abra-en-la-app-del-panel)).

Para actualizarlo, abre el `.streamDeckPlugin` de la release nueva igual. Los ajustes se conservan.

**Hub**, **Token** y **Abrir en** se guardan también en un fichero de tu carpeta de usuario, que solo puede leer tu usuario: `~/Library/Application Support/twb/stream-deck.json` en Mac y `%APPDATA%\twb\stream-deck.json` en Windows. Si desinstalas el plugin y lo vuelves a instalar, los recupera de ahí y no hay que volver a ponerlos. Para que el plugin olvide el servidor central, vacía **Hub** y **Token** en los ajustes de una tecla.

## Que se abra en la app del panel

El ajuste **Abrir en** de cualquier tecla decide dónde se abre el panel al pulsar, y vale para todas.

**App instalada** abre el panel en la app instalada, en la ventana que ya tienes abierta, sin pestaña nueva, con cualquier navegador por defecto. Sirve si instalaste el panel como app con un navegador basado en Chromium (Chrome, Edge o Brave):

1. Instala el panel como app desde ese navegador (el icono de instalar de la barra de direcciones). Si ya estaba instalado de una versión anterior y los enlaces no hacen nada, desinstálalo y vuelve a instalarlo: así la app se registra para los enlaces `web+twb:`.
2. Pon **Abrir en** en **App instalada**.
3. La primera vez que pulses una tecla, el navegador pregunta si la app puede abrir esos enlaces: permítelo y marca que lo recuerde.

La ventana abierta salta al sitio sin recargarse; si la app está cerrada, se abre en ese sitio. Con la app sin instalar, la tecla no abre nada y muestra la marca de aviso del Stream Deck.

**Navegador**, el valor por defecto, abre la dirección del panel con el navegador por defecto, en una pestaña. Con Chrome, la app instalada se queda con el enlace si en `chrome://apps` haces clic derecho sobre twb y activas **Abrir enlaces compatibles** (en algunas versiones está en `chrome://app-settings`).

## Desarrollo

Desde la raíz del repo, `pnpm typecheck` y `pnpm test` lo incluyen. Solo el plugin:

```sh
pnpm --filter stream-deck-plugin build      # dist/dev.twb.status.sdPlugin
pnpm --filter stream-deck-plugin package    # build y twb-stream-deck-vX.Y.Z.streamDeckPlugin, el de las releases
pnpm --filter stream-deck-plugin typecheck
pnpm --filter stream-deck-plugin test
```

La app de Stream Deck no existe para Linux, así que lo que se puede probar sin ella está en módulos puros con sus tests (`src/keys.ts`, `src/poll.ts`, `src/turn.ts`, `src/svg.ts`, `src/choices.ts`) y las acciones se prueban con el poller real contra un servidor HTTP local. Para probar una rama en un Mac, construye el `.streamDeckPlugin` con `package` y ábrelo allí.

Sus cambios no llegan al servidor central: el plugin se instala en el ordenador del Stream Deck.
