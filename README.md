<p align="center">
  <img src="web/public/icons/icon.svg" alt="" width="96">
</p>

<h1 align="center">tmux web bridge</h1>

<p align="center">
  <b>Tus sesiones de tmux y tus agentes (Claude Code, Antigravity y Copilot CLI), en el bolsillo.</b><br>
  Un panel web autoalojado (<b>twb</b>) para seguir, responder y dirigir a Claude Code, a Antigravity (`agy`) y a GitHub Copilot CLI (`copilot`) en todas tus máquinas desde el móvil o desde cualquier navegador, sin salir de tu tailnet de Tailscale ni de tu LAN.
</p>

<p align="center">
  <a href="https://github.com/SantiagoSchez/tmux-web-bridge/releases/latest"><img src="https://img.shields.io/github/v/release/SantiagoSchez/tmux-web-bridge?label=versi%C3%B3n&color=ca9ee6" alt="Última versión"></a>
  <img src="https://img.shields.io/badge/m%C3%A1quinas-macOS%20%C2%B7%20Linux%20%C2%B7%20WSL-8caaee" alt="macOS, Linux y WSL">
  <img src="https://img.shields.io/badge/app-PWA%20instalable-a6d189" alt="PWA instalable">
  <img src="https://img.shields.io/badge/autoalojado-sin%20nube-e5c890" alt="Autoalojado">
</p>

<p align="center">
  <a href="#qué-hace">Qué hace</a> ·
  <a href="#en-el-móvil">En el móvil</a> ·
  <a href="#cómo-funciona">Cómo funciona</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#cuentas-de-claude">Cuentas de Claude</a> ·
  <a href="#cuentas-de-gemini">Cuentas de Gemini</a> ·
  <a href="#seguridad">Seguridad</a> ·
  <a href="#licencia">Licencia</a>
</p>

<p align="center">
  <img src="docs/videos/escritorio.webp" alt="En el escritorio: se da permiso a un Claude, pasan los tests y queda terminado; se contesta la pregunta de otro con las flechas; con «Usar aquí», el MacBook pasa a otra cuenta de Claude y la barra de límites lo refleja; con el ＋ de un espacio se elige una carpeta y se abre en ella un Claude nuevo; la vista de ventanas muestra todos los agentes en vivo" width="100%">
</p>

<table>
  <tr>
    <td width="300" align="center">
      <img src="docs/videos/movil.webp" alt="En el móvil: se da permiso con el Enter de la barra de teclas, se desliza la cabecera para cambiar de ventana, se contesta una pregunta con las flechas, se abre el cajón con todas las máquinas y, desde el menú de una cuenta, la máquina pasa a otra cuenta de Claude" width="280">
    </td>
    <td>
      <h3>Y desde el móvil, igual de rápido</h3>
      <p>💬 <b>Un permiso</b>: lo abres desde Pendientes y lo das con el <code>Enter</code> de la barra de teclas.</p>
      <p>👉 <b>Otra ventana</b>: deslizas la cabecera.</p>
      <p>🙋 <b>Una pregunta</b>: eliges la respuesta con <code>↑</code> <code>↓</code>.</p>
      <p>☰ <b>Todas tus máquinas</b>: deslizas desde el borde.</p>
      <p>🔁 <b>Otra cuenta de Claude</b>: tocas su nombre en la barra de límites y eliges la máquina.</p>
      <p>🔔 Y si no estás mirando, te llega una <b>notificación</b> con la pregunta y botones para responder.</p>
    </td>
  </tr>
</table>

## Qué hace

### 🙋 Claude te avisa y tú contestas desde donde estés

- **Pendientes primero.** Los agentes que te esperan (🙋 pregunta, 💬 permiso, ✅ terminado) salen arriba, de todas las máquinas, con desde cuándo esperan y, si terminaron, cuánto trabajaron. Siguen a la vista mientras recorres los espacios: ocupan como mucho un tercio de la altura de la lista y, si no caben, tienen su propio scroll. Con «Espacios» plegado, ocupan hasta tres quintos. Al pulsar su título se pliegan y queda a la derecha cuántos hay.
- **Claude Code, Antigravity y Copilot CLI, cada uno con su mascota**: el panel sigue igual a Claude Code que a Antigravity (`agy`) y a GitHub Copilot CLI (`copilot`), en el mismo espacio y hasta en la misma ventana: su estado, los avisos con botones para responder, el título de la ventana, el dictado, 📎, las imágenes que adjuntas, los mensajes entre agentes, cerrar, recargar y recuperar la conversación. Con Copilot CLI, las preguntas se contestan con las flechas y Enter desde el panel o desde los botones de la notificación, y al lanzarlo se marca su proceso para que tmux lo reconozca desde el primer momento; «sin preguntar» usa `--yolo` con `COPILOT_ALLOW_ALL=true` (que confía en la carpeta para no preguntar), y la conversación se retoma con `--resume=<id>` o `--continue`. Cada estado (pregunta, permiso, terminado, trabajando, en espera) se dibuja con la mascota animada de su agente: Clawd para Claude Code, la de Antigravity para `agy` y la de Copilot para `copilot`. Desde el menú de un espacio, «Colores de las mascotas» elige entre 20 paletas los colores de todas sus mascotas, también en la tecla del Stream Deck; el servidor central la recuerda aunque la máquina se reinicie o el espacio cambie de nombre.
- **Actividad** (en el menú «Más», la flecha de la cabecera): lo que ha pasado en los últimos 7 días en todas las máquinas, agrupado por días. Recoge qué Claude preguntó, cuál pidió permiso y cuál terminó, y tras cuánto tiempo; qué tareas se lanzaron y desde dónde (el tablero de tareas, el panel o una automatización); y qué automatizaciones se saltaron o fallaron. Los eventos iguales y seguidos de una misma ventana salen en una sola fila, con cuántos son, que se puede desplegar. Tocar una fila abre su ventana, si sigue abierta.
- **Notificaciones push** (Web Push) con el texto de la pregunta, y botones para responder desde la propia notificación. Cuando resuelves algo en un sitio (el panel, el terminal u otro dispositivo), su notificación se cierra en los demás: en Android y en Chrome, aunque el panel esté cerrado; en el iPhone y en Firefox, al abrir el panel. Los avisos que quedan en Actividad (una automatización que no se lanzó, un cambio de cuenta…) se cierran al abrir Actividad.
- **Horario de descanso** en ⚙️ **Ajustes › Notificaciones**: una franja (por ejemplo, de 22:00 a 08:00) en los días que elijas, y días enteros (los fines de semana), en los que el servidor central no envía ninguna notificación push a ningún dispositivo. Una franja que cruza la medianoche cuenta para el día en que empieza. Lo pendiente se sigue viendo en el panel y en Actividad; «Enviar prueba» llega siempre.
- **Silenciar un rato**: la campana de la cabecera silencia las notificaciones push durante 1, 2, 3 o 5 horas, o hasta nuevo aviso, en todos los dispositivos; calla lo mismo que el horario de descanso. Mientras dura, la campana sale tachada y dice hasta cuándo; un toque las vuelve a activar.
- **Mensajes entre agentes**: un agente (Claude Code, Antigravity o Copilot CLI) puede escribir a otro de la misma máquina o de otra con la orden `twb-agent.sh` del kit, por su dirección o por el nombre de su espacio y su ventana. La tarjeta, la notificación, Actividad y el propio mensaje dicen la máquina, el espacio y la ventana del que envía y del que recibe, y el que lo recibe sabe cómo responderle. Si la ventana de destino no está abierta, o se cerró, twb la abre al aceptar el mensaje, con el agente de esa máquina y sus permisos de siempre: en el espacio abierto de ese nombre o, si no lo hay, en uno nuevo de la carpeta añadida que se llame así. Una ventana que se vuelve a abrir empieza sin la conversación anterior, y el mensaje se lo dice. Cada mensaje espera en «Pendientes», con una notificación push, a que lo aceptes o lo rechaces; en el móvil, con una ventana abierta, sale además bajo el terminal, junto a los paneles que te esperan, y se decide ahí mismo. La notificación trae siempre «Aceptar» y «Rechazar», con hasta unos 1000 caracteres del texto, y si no cabe entero dice cuántos faltan; con «Permitir siempre», los de esos dos espacios pasan sin preguntar, en los dos sentidos y también cuando hay que abrir la ventana, hasta que revoques la regla en ⚙️ **Ajustes › Mensajes entre agentes**. Se entrega en cuanto se acepta, aunque el que lo recibe esté trabajando (lo pone en su cola, sin interrumpirse) y aunque su caja de entrada tenga algo escrito, que se borra; solo espera si está pidiendo un permiso o haciendo una pregunta, o si su panel está en el modo de copia de tmux. twb abre como mucho una ventana por mensaje: si la cierras antes de la entrega, el mensaje se cancela. Si lo rechazas, caduca (24 horas) o no se puede entregar, el que lo envió recibe un aviso.
- **Vista de ventanas** (en el menú «Más», la flecha de la cabecera): todas las ventanas abiertas en miniatura y en vivo, con sus paneles y tituladas «espacio › ventana». Un toque abre la que quieras.

### 📱 Una terminal de verdad en el móvil

- **Terminal completa** (xterm.js) con una barra de teclas para el móvil que editas en ⚙️ **Ajustes › Teclas** para todos los dispositivos: reordenas los botones arrastrándolos, les cambias el nombre, los quitas o creas los tuyos (una tecla con Ctrl/Alt, o un texto como `/clear` con o sin Enter). Cada pestaña tiene su propia ventana actual, así que navegar desde el móvil no mueve el tmux del ordenador.
- **Seleccionar y copiar con el dedo**: pulsación larga, asas para ajustar cada extremo y una lupa sobre el dedo. Al copiar (con el dedo, arrastrando en tmux o con Option+arrastrar y Cmd+C), los párrafos de Claude Code salen enteros: sin los saltos de línea que pone al ancho de la pantalla, sin la barra «▎» de las citas y sin su «●» ni su sangría. Si eso cambia algo, el aviso trae «Copiar tal cual» para copiar el texto como estaba.
- **Ficheros en el panel**: las rutas que escribe Claude en la terminal (`Update(src/app.ts)`, `docs/plan.md:12`, `/tmp/captura.png`) se tocan o se pulsan para abrirlas en una pestaña de la ventana, junto a su terminal: las imágenes y los PDF tal cual, los vídeos y los audios con su reproductor, el Markdown renderizado y cualquier otro texto resaltado según su tipo y con sus números de línea, saltando a la que diga la ruta (un fichero que no es de texto solo ofrece descargarlo). Un HTML (un informe o un prototipo que te pasa el agente) se ve como página, también con «Abrir aparte»: con sus estilos, imágenes y datos de su carpeta y sus scripts, pero aislado del panel, sin acceso a internet ni a los ficheros ocultos de su carpeta; «Ver el texto» enseña su código. Si el HTML está suelto en tu carpeta personal o en `/tmp`, se ve sin los ficheros de su carpeta, para no abrir toda esa carpeta a sus scripts. Su dirección vale 24 horas y solo desde la red en la que lo abriste: después, se vuelve a abrir desde el panel. Con ratón, basta con dejarlo un momento encima para ver una miniatura. Los ficheros se leen por partes, así que valen de cualquier tamaño: de un texto muy grande la pestaña enseña los primeros 2 MB, y «Abrir aparte» lo trae entero. También se abren los enlaces que Claude escribe como texto pulsable (un `INDICE.md` cuya ruta no se ve): el kit le pide que escriba cada ruta así en sus respuestas de la terminal (no en ficheros, commits ni PR), como enlace a la ruta absoluta, para que llegue entera aunque la línea se corte. Una ruta de carpeta (`~/videos/render/`, también seguida de `:`) abre el **explorador de archivos** en esa carpeta: sus carpetas y ficheros con su tamaño y el icono de su tipo (imagen, vídeo, audio, PDF, Markdown, código, comprimido u otro), en una carpeta enorme las 2000 primeras carpetas y los 2000 primeros ficheros, y cuántos quedan fuera; un filtro por nombre, «Mostrar ocultos», «..» hasta `/` y la vista previa del fichero elegido (a la derecha en el ordenador, debajo en el móvil), con «Abrir» para verlo entero en su propia pestaña y ✕ para cerrarla (también se cierra tocando otra vez el fichero, y el botón atrás del móvil y Esc la cierran antes que el explorador). El botón **+12 −3** de la cabecera de la ventana (junto a ···; en el móvil, con las dos cifras una encima de otra) dice cuántas líneas ha cambiado Claude en el repo: en la rama principal, lo que aún no tiene commit; en cualquier otra (un worktree, una rama de una tarjeta), toda la rama desde que salió de la rama de la que partió (la base elegida al crear el worktree o, si git no lo apuntó, la principal). Abre **Ficheros cambiados**, que lista esos ficheros (cada uno con la letra de su estado en git y el icono de su tipo), con un buscador, una pestaña para pasar al otro modo, un desplegable para comparar con otra rama de `origin` y el diff de cada uno, que se abre en otra pestaña: al volver a la de la lista, sigue como la dejaste, con su búsqueda y su scroll. Su botón «Ver como árbol» la enseña por carpetas, con las carpetas que solo contienen otra unidas en una fila (`web/src/components`) y cuántos ficheros cambiados tiene cada una; una carpeta se pliega tocándola, y cada dispositivo recuerda si prefieres la lista o el árbol.
- **Pestañas en cada ventana**: lo que se abre desde una ventana (un fichero, un diff, «Ficheros cambiados», el explorador) sale en una fila de pestañas bajo su cabecera, detrás de la pestaña «tmux», que es el terminal de la ventana. Cada pestaña sigue como la dejaste al ir a otra y volver; abrir otra vez el mismo fichero o el mismo diff vuelve a su pestaña, y cada ventana tiene un solo «Ficheros cambiados» y un solo explorador. La × cierra una pestaña (también el botón central del ratón), las flechas pasan de una a otra, Ctrl+Tab y Ctrl+Shift+Tab van a la siguiente y a la anterior desde el terminal o desde una pestaña (en una pestaña del navegador, el navegador se queda Ctrl+Tab: cámbialo en Ajustes › Atajos) y, en el móvil, la fila se desliza de lado y el botón atrás cierra la pestaña y vuelve a donde la abriste: otra pestaña (de un fichero, al diff; de un diff, a «Ficheros cambiados»), el árbol de «Archivos» o el terminal. Una pestaña con cambios sin guardar no se cierra: atrás la deja en la fila con su marca. Al pasar a otra página (otra ventana, otro panel, la lista) y volver, atrás va directo al terminal. Cada ventana guarda sus pestañas mientras el panel siga abierto; al recargar, se cierran.
- **Editar ficheros**: un fichero de texto que se ha leído entero (hasta 2 MB) se edita con «Editar», con su resaltado, y se guarda con «Guardar» o ⌘S en el Mac (Ctrl+S en los demás), conservando sus permisos. Si el fichero ha cambiado en la máquina desde que lo abriste (porque Claude lo ha tocado), no se sobrescribe: el panel lo avisa y ofrece «Recargar» o «Sobrescribir». Cerrar una pestaña con cambios sin guardar, o el panel, pregunta antes. «Ajustar líneas» parte las líneas largas en vez de desplazarlas de lado, y cada dispositivo lo recuerda. «Nuevo fichero», en la cabecera del árbol de «Archivos» (desde la raíz del proyecto), en cada carpeta del árbol (su «+», dentro de ella) y en el explorador, crea un fichero vacío (y las carpetas que falten) y lo abre listo para escribir. «Borrar», tras confirmarlo, mueve el fichero a la papelera de su máquina: la del Finder en un Mac, y en Linux la del escritorio (`gio trash`) o, sin escritorio, `~/.local/share/Trash`.
- **Archivos del proyecto**: la pestaña «Archivos» de la columna derecha (junto a «Notas») enseña el árbol de la carpeta del panel elegido de la ventana abierta, la de Claude mientras trabaja en él. La flecha o el icono de una carpeta la despliegan en su sitio y tocar su nombre entra en ella, con lo que tenías desplegado dentro; la fila «..» sube a la carpeta de arriba, hasta `/`, y «Volver a la carpeta del proyecto» devuelve el árbol a la del proyecto tal como la dejaste. Un fichero se abre en una pestaña de la ventana (en el móvil, el cajón se cierra para verla), con «Abrir aparte» para verlo en una pestaña del navegador. Con el ratón encima de una fila sale su «Abrir carpeta» (abajo). Lo que git ignora (`node_modules`, `dist`…) y lo que empieza por `.` no sale hasta que activas «Mostrar ocultos», y entonces sale atenuado. Mientras el panel siga abierto, cada proyecto recuerda qué carpetas desplegaste; «Volver a mirar» las lee de nuevo.
- **Abrir carpeta**: el botón «Abrir carpeta» del visor de un fichero, el de cada fila de «Archivos» y el de la pestaña de una carpeta la enseñan en el Finder o en el gestor de ficheros: los dos primeros, la carpeta que tiene el fichero o la carpeta (en macOS, con él seleccionado); el de la pestaña, la propia carpeta por dentro. Se abre en el ordenador desde el que usas el panel si su navegador tiene la extensión de twb activada para esa máquina (⚙️ **Ajustes › Extensión**), buscando el fichero bajo tu home si estaba bajo el de su máquina; si no, por ejemplo en el móvil, en la máquina donde está.
- **Dictado sin salir de tu red**: mantienes pulsado 🎤 (o el atajo, Ctrl+Shift+Espacio por defecto) mientras hablas y cada frase aparece en el panel en cuanto haces una pausa; al soltar, el texto limpio sustituye a lo dictado en Claude Code. El 🎤 flota en la esquina inferior derecha del terminal, junto al 📎 para adjuntar ficheros a Claude Code. En ⚙️ **Ajustes › Dictado** eliges entre mantener o tocar y volver a tocar, y con «Enviar al terminar» el texto se envía solo cuando Claude Code está esperando. El atajo se cambia en ⚙️ **Ajustes › Atajos**. Lo transcribe Parakeet v3 en el servidor central, y un modelo local (Qwen3.5 4B) quita las muletillas y corrige los términos técnicos con lo que hay en la pantalla.
- **Scratchpads para lo que le dirás después a Claude**: cinco listas de notas, azul, verde, amarillo, naranja y morado, de hasta 20 notas cada una. Se guardan en el servidor central y se ven al momento en todos tus dispositivos. Una nota se escribe al pie (Enter guarda, Mayús+Enter salta de línea), se edita tocándola y se pega con su botón en el panel de la ventana abierta, sin Enter, para repasarla antes de enviarla; al pegarla desaparece, salvo que la fijes con 📌. Sin tocar el ratón, ⌃⌥N en el Mac (Ctrl+Alt+N en los demás) abre la nota rápida: escribes, eliges el color con Alt+1…5, o con Tab y las flechas, y Enter la guarda. Bajo cada nota sale la ventana en la que la escribiste (máquina · sesión · ventana): mientras siga abierta, al tocarla vuelves a ella; cerrada, se queda atenuada con sus nombres. Cerca del límite de 4000 caracteres, el campo enseña cuántos llevas. En pantallas anchas están en la pestaña «Notas» de una columna a la derecha, cuyo icono de tres círculos de colores lleva el total de notas; la columna se pliega a una tira con los cinco colores y el botón de «Archivos» (⌘. en el Mac, Ctrl+Shift+. en los demás). En el móvil, la misma columna está en un cajón que se abre deslizando desde el borde derecho.
- **Columnas a tu medida**: en pantallas anchas, arrastra el borde interior de la lista o de los scratchpads para darles entre 240 y 600 px; doble clic en el borde vuelve al ancho de siempre, las flechas lo cambian con el borde enfocado y, si lo arrastras casi hasta el final, la columna se pliega en su tira. Cada dispositivo guarda sus anchos, y las barras de scroll siguen los colores del tema claro u oscuro.
- **Atajos de teclado a tu gusto**: ⌘K busca (Ctrl+Shift+K en Windows y Linux) una ventana, una acción del panel, un fichero del proyecto abierto o una rama con la que comparar los cambios, ⌘B pliega la lista y Ctrl+1…9, Ctrl+Shift+1…9 y Ctrl+Alt+Shift+1…9 saltan a una ventana, un espacio o una máquina (el espacio, por su número en la lista, esté en la máquina que esté). En ⚙️ **Ajustes › Atajos** cambias los de búsqueda, plegar, nota rápida, tablero de tareas, pestaña siguiente y anterior de la ventana, y dictado: cada dispositivo guarda los suyos, salvo el del dictado, que vale para todos.

### 🖥️ Todas tus máquinas en un solo panel

- **Varias máquinas** (macOS, Linux, WSL) desde un único servidor central, por SSH. Se añaden, se editan y se quitan en ⚙️ **Ajustes › Máquinas**: el panel te da la línea de su clave para la máquina, comprueba que entra y le instala el kit él solo; al quitarla, se lo desinstala.
- **Control completo** de espacios (cada uno es una sesión de tmux), ventanas y paneles. La lista los enseña todos juntos, de todas las máquinas y numerados seguidos, cada espacio con el nombre de su máquina en la esquina de su fila. El título «Espacios» lleva a la derecha cuántos hay y, al pulsarlo, los pliega; cada dispositivo recuerda qué bloques tiene plegados. Las máquinas van siempre a la vista al pie, en «Máquinas», que se pliega y enseña cinco como mucho (el resto, con su propio scroll), y si una pierde la conexión un aviso encima de los espacios dice cuántos suyos no se ven. Al cerrar ese aviso se va de todos tus dispositivos, y no vuelve hasta que la máquina conecte y se pierda otra vez. «Nuevo espacio» ofrece las carpetas de todas las máquinas conectadas. Una carpeta que está en varias sale una sola vez, reconocida por su nombre: al elegirla, el panel te pregunta en cuál de las que la tienen. Si solo la tiene una, se abre allí sin preguntar, con `claude` arrancado (si el espacio de esa carpeta ya está abierto, lo arranca en una ventana nueva de ese espacio). «Otra carpeta», «Temporal» y «Vacío» preguntan antes en qué máquina. «Nueva ventana» ofrece las carpetas de la máquina de ese espacio y abre la ventana en él. Si la carpeta es un repo de git, antes pregunta dónde arranca Claude: **sin worktree**, en la carpeta del proyecto; en uno de los **worktrees que ya tiene** el repo, en su carpeta y en una ventana con su nombre; o en un **worktree nuevo**, también en una ventana con ese nombre y con un prompt opcional. El worktree nuevo parte de la rama de `origin` que elijas: el panel trae las ramas con un `git fetch` y propone la última que usaste en esa carpeta o, si no, la base del proyecto (`git.baseBranch` de `.claude/ka.json` o, si no, la rama por defecto de `origin`). Si la máquina tiene un hook `WorktreeCreate`, el servidor central crea antes la rama desde la elegida y arranca `claude --worktree <nombre>`, para que el hook la reutilice y haga su preparación; sin hook, crea él el worktree en `.claude/worktrees/` del checkout principal, con una rama que se llama como el worktree, copia los ficheros ignorados que seleccione `.worktreeinclude` y arranca Claude dentro. Si ya hay una rama con ese nombre, en el repositorio o en `origin` aunque la máquina aún no la haya traído, se usa tal cual y un aviso lo dice; si está extraída en otra carpeta, no se lanza nada. Si borraste a mano la carpeta de un worktree, se vuelve a crear en su rama. Al cerrar una ventana que trabaja en un worktree, el panel te ofrece borrarlo: te dice qué se perdería (ficheros con cambios, commits que no están en `origin`) o por qué no se puede, cierra la ventana al momento y borra después, con el hook `WorktreeRemove` de la máquina si lo hay; el resultado queda en «Actividad». Un nombre de worktree no puede empezar por `-`. Si `origin` no responde, el worktree parte de la copia local de la rama y un aviso lo dice. Un repositorio sin ramas en `origin`, o una lista que no se ha podido leer, deja lanzar sin rama base. Un hook `WorktreeCreate` tiene que reutilizar la rama que se llame como el worktree cuando ya existe, local o en `origin` (el de koalarnes lo hace); si no, el worktree no parte de la rama elegida.
- **Un título para cada ventana**: con el primer mensaje de una sesión nueva de Claude Code (al arrancar o tras `/clear`), Claude le pone a su ventana un título corto con lo que le pides, en tu idioma y de 30 caracteres como mucho, antes de ponerse con ello. Un `/comando` suelto no cuenta como primer mensaje, y una sesión que retomas o compactas conserva el título que tenía. Lo mismo vale para las ventanas que abre el panel con un nombre suyo: la de una automatización o un mensaje programado, la de un worktree y la de una carpeta temporal en un espacio. Nunca cambia un nombre que hayas puesto tú a la ventana (a mano o al crearla con «Nueva ventana») ni el de una tarea de Trello o GitHub. En la lista, un espacio de una sola ventana lleva en grande el nombre de su ventana y el del espacio en la segunda línea (en la vista compacta, en pequeño tras el título), y lo mismo hacen la cabecera de la ventana, su menú ⋯ y la búsqueda de ventanas; si es tmux quien nombra la ventana (un shell «zsh», por ejemplo), manda el nombre del espacio. «Espacios de una ventana en una fila», en ⚙️ **Ajustes › Apariencia**, activado por defecto, los enseña en una sola fila sin cabecera aparte. El título se ve con el color normal, no con el de un nombre fijado, y «Renombrar ventana» se abre vacío con el título de ejemplo; si lo renombras así o con `tmux-window-title.sh rename` del kit, el nombre pasa a ser tuyo y un `/clear` ya no lo cambia (un `rename-window` de tmux a pelo no lo marca como tuyo). Se apaga para todas las máquinas en ⚙️ **Ajustes › Claude Code › Título de las ventanas a partir del primer prompt**. Necesita el kit con esta versión o posterior.
- **Ordenar la lista arrastrando**: los espacios, las ventanas de cada espacio y las máquinas se mueven arrastrándolos, y los espacios de máquinas distintas se mezclan como quieras; con el ratón, sin más, y en el móvil, tras mantener el dedo un momento sobre la fila (un toque sigue abriéndola y deslizar sigue desplazando la lista). También desde su menú ⋯, con «Subir», «Bajar» y «Poner arriba del todo». Lo ven todos los dispositivos. El orden de los espacios y de las máquinas se guarda en el servidor central: los espacios se renumeran en la lista, y los atajos del panel para ir al espacio N lo siguen; el de las ventanas se guarda en tmux, donde cambian de índice. Cada tmux conserva su propia numeración, así que prefijo + Mayús+N, en una terminal fuera del panel, va al espacio N de esa máquina. Un espacio conserva su sitio aunque su máquina pierda la conexión o su tmux se reinicie.
- **Detalles al pasar el ratón**: con ratón, si lo dejas un instante (0,2 s) sobre una ventana de la lista ves todo lo que la lista corta con «…»: su nombre entero, su estado y desde cuándo y, de cada panel, el comando, el worktree o la rama, la carpeta, la cuenta de Claude y los cambios de OpenSpec de su repositorio. También sobre la cabecera de un espacio (su nombre, su máquina y cuántas ventanas tiene) y sobre los iconos de la lista plegada.
- **Carga de cada máquina**: en «Máquinas», al pie de la lista, bajo el nombre de cada una sale, en pequeño, «conectando…», cuánto lleva sin conexión o, si está conectada, su uso de CPU y de memoria, su temperatura y el uso de su disco principal (`/` en Linux, el volumen de datos en un Mac): «CPU 12 % · Mem 41 % · 63 °C · Disco 72 %», leídos cada 5 s por defecto. En Ajustes › Apariencia, «Carga de las máquinas» tiene una casilla por valor (CPU, Memoria, Temperatura y Disco): uno desmarcado desaparece de la línea y del detalle y el servidor central deja de leerlo; con las cuatro desmarcadas no lee nada. «Cada cuánto se lee» elige 2, 5, 10, 30 o 60 s. Un valor alto (CPU, memoria o disco por encima del 90 %, más de 80 °C) sale en color y en negrita. Con el ratón encima, o con un toque en el móvil, ves sus núcleos, la memoria usada sobre la total en GB, los cinco procesos que más CPU y más memoria usan y cada disco local, con los GB usados sobre los totales. Con una sola máquina no hay «Máquinas»: su carga sale bajo «Espacios». Un Mac solo enseña su temperatura si tiene [`macmon`](https://github.com/vladkens/macmon) instalado.
- **Cómo va cada cambio de OpenSpec**: en un repositorio que usa el harness ka (tiene `.claude/ka.json`), cada ventana enseña una línea por cambio activo de `openspec/changes/`, como «☑ 7/23 (30 %) · PR #74 · ronda 2/3 · 1 bloqueante»: las tareas hechas de su `tasks.md` y qué parte son del total (el 100 % solo cuando están todas) y, de su `review.json`, la PR, la ronda de revisión sobre el límite y los bloqueantes abiertos. Sale en la fila de la lista (no en la vista compacta) y en la tarjeta de Pendientes, así que un ✅ con el cambio terminado se distingue de uno parado a medias. En la cabecera de la ventana abierta, «☑ 7/23 (30 %)» (en una cabecera estrecha, como la del móvil, solo «☑ 30 %») abre el **grafo del cambio** en la pestaña «Cambios» de la ventana, y el menú ··· abre su propuesta y esa pestaña. Se lee cada 15 s y justo después de que Claude cambie de estado. Todo lo de OpenSpec (estas líneas, los botones, las entradas del menú y la pestaña «Cambios») se apaga para todos los dispositivos en **Ajustes › OpenSpec**, y entonces el servidor central deja de leer los cambios en las máquinas.
- **El grafo de un cambio de OpenSpec**: cada ventana tiene una pestaña «Cambios» con los cambios del worktree en el que trabaja, los activos y los que su rama ya archivó (con «Archivado» y su fecha), así que un worktree terminado sigue enseñando el suyo. Cada fila despliega el grafo de su cambio en cuatro calles, «Plan» (la propuesta, el diseño, las specs y las tareas), «Implementación» (los grupos de `tasks.md`, cada uno con su estado y sus tareas hechas), «Revisión» (cada ronda de `review.json`, los reinicios del presupuesto y las rondas extra, y todos sus hallazgos con su gravedad y su estado) y «Cierre», unidos por flechas en su orden. Se abre en el grupo en curso. Tocar un grupo enseña solo sus tareas, con sus casillas; un hallazgo, su detalle y «Abrir el fichero» en su línea; una ronda, lo que abrió, lo que dio por corregido y lo que seguía abierto; un documento del plan lo abre. Los detalles salen al lado en una pantalla ancha y en la parte de abajo en el móvil, y el botón atrás los cierra antes que la pestaña. Se acerca y se aleja con sus botones, con «100 %» y «Ajustar», con la rueda del ratón o el trackpad y pellizcando con dos dedos, y se desplaza arrastrándolo con el ratón. Mientras la pestaña se ve, se vuelve a leer cada 15 s y cuando cambia el progreso de un cambio.
- **Carpetas por máquina** en ⚙️ **Ajustes › Carpetas**, con el explorador de archivos (con la vista previa de los ficheros) o escribiendo la ruta: una sola, o todas las que tenga dentro (siempre al día, y ahí se pueden crear proyectos nuevos). Ahí se elige también el comando que se escribe al abrir. «Otra carpeta», en «Nuevo espacio» y «Nueva ventana», recorre la máquina con el mismo explorador: «Abrir esta» añade a la lista la carpeta que ves y la abre, y «Nueva aquí…» crea una dentro. Una carpeta añadida también se quita de la lista desde «Nuevo espacio» o «Nueva ventana», con su «⋯», sin borrarla del disco; el engranaje de ese diálogo lleva a Ajustes › Carpetas. Todo se guarda en el servidor central; si una config antigua tiene un bloque `projects`, el hub lo pasa a Ajustes la primera vez que arranca.
- **Automatizaciones** en ⚙️ **Ajustes › Automatizaciones**: prompts que el servidor central lanza solo, a su hora (la del servidor central; Europe/Madrid en Docker), en una ventana nueva del espacio de una carpeta y, si quieres, cada vez en un worktree nuevo (`deps-nocturnas-20261112-1800`), desde la rama de `origin` que elijas o, con «Base del proyecto», sin rama base: decide el hook `WorktreeCreate` de la máquina y, sin hook, parte de la base del proyecto de cada momento. El horario se elige por días y hora, cada N horas o con una expresión cron. Si la ejecución anterior sigue trabajando o esperándote, esa vez se salta y queda apuntado; si una no se puede lanzar (la máquina sin conexión, por ejemplo), llega una notificación. También se ejecutan a mano con «Ejecutar ahora».
- **Mensajes programados**, para gastar el límite semanal que sobra: el botón del despertador junto al «+» de «Espacios», en la lista, programa un prompt que el servidor central lanza una sola vez, a la fecha y hora que elijas, en una ventana nueva del espacio de una carpeta (con las mismas opciones que una automatización: worktree nuevo, rama base y saltarse los permisos). El formulario sugiere horas a partir de los límites de la cuenta de esa máquina: 1 día, 12 h y 3 h antes del reinicio semanal, y cuando se reinicia el límite de 5 h; la hora elegida se guarda tal cual. Se lanza aunque el límite esté agotado; si el servidor central estaba parado a esa hora, lo lanza al arrancar y lo marca como tarde. Los pendientes y los resultados de los últimos 7 días salen en «Programados», encima de los scratchpads, donde se editan, se cancelan o se abre su ventana; si uno no se puede lanzar, llega una notificación.
- **Tablero de agentes** (el botón **Agentes** de la cabecera, o ⌃⌥T en el Mac y Ctrl+Shift+L en los demás): un tablero a pantalla completa, sobre un fondo de estrellas que se queda quieto si el sistema pide reducir el movimiento, con cinco columnas para lo que encargas a Claude Code, Antigravity o Copilot CLI (tarjetas de Trello, issues de GitHub o una tarea que escribes tú): **En cola**, **En reposo**, **Trabajando**, **Te esperan** (el agente pregunta, pide permiso o ha terminado su turno sin que lo hayas visto, o la tarea no se pudo lanzar o ha perdido su ventana) y **Hechas**. Cada tarea cambia de columna sola según lo que hace su agente. Sale también cada ventana con un agente que hayas abierto por tu cuenta, en cualquier máquina, y se maneja igual que una tarea: pasa a «Hechas» al cerrar su ventana, al salir de su agente o con «Marcar como hecha», en el menú «⋯» de la tarjeta, y vuelve si su agente trabaja otra vez. Cada tarjeta lleva la mascota de su agente, que se mueve según lo que hace y salta a la columna nueva dejando un rastro de píxeles. En ⚙️ **Ajustes › Apariencia**, «Mascotas que saltan a la vez» dice cuántas saltan juntas en ese dispositivo (6 si no lo cambias; con 0, ninguna). La tarjeta enseña la máquina, la rama y el avance de su cambio de OpenSpec, y enlaza el issue, la tarjeta de Trello o el correo de la tarea y las pull requests de su rama en GitHub, con su estado; dice qué hacen los demás agentes de su ventana, y se atenúa si su máquina no está conectada. Desde la tarjeta contestas a una pregunta o a un permiso, con sus opciones o con tus palabras. Al tocarla se abre su detalle, con lo que enseña su ventana, un cuadro para escribir al agente y sus acciones. «Te esperan N» abre el de la más urgente, y las flechas del detalle recorren las demás («1/5»). «Añadir» abre «Nueva tarea», donde escribes qué hay que hacer y eliges el agente, la carpeta y la máquina. Desde ahí, «Traer una tarjeta de Trello o un issue de GitHub» abre un explorador que recorre los tableros de la cuenta de Trello del panel (⚙️ **Ajustes › Trello**) y los repositorios de la de GitHub (⚙️ **Ajustes › GitHub**), con sus tarjetas o issues abiertos, sus etiquetas, personas, el principio de la descripción y cuándo cambiaron, y un buscador por título o número. Cada uno se añade **a la cola** o se **ejecuta ya**, en la carpeta y la máquina que elijas, con el prompt de su plantilla («Haz la tarjeta …», «Haz el issue …», editables), si quieres en un worktree nuevo (`feature/142-arreglar-login-movil`, o `bugfix/…` si tiene una etiqueta «bug», «fix» o «issue»; la ventana lo abrevia a `feat/` o `bug/`) que parte de la rama de `origin` que elijas, y recuerda la carpeta y la rama por tablero o repositorio. Cada máquina tiene su cola, que lanza sus tareas por orden mientras tenga menos en curso que su límite (10 si no lo cambias en el tablero; las ventanas que abres tú también cuentan), y no lanza en una máquina cuya cuenta va por el umbral del cambio automático de cuenta; se pausa desde el tablero, y cada tarea en espera dice por qué. Primero eliges la carpeta, en una lista de todas las máquinas, y luego una de las que la tienen: propone la menos cargada, y de cada una ves cuántas tareas tiene en curso y su límite («3/10 en curso»), en rojo si ya ha llegado a él: es un aviso, y «Ejecutar ya» lanza siempre. Al lanzarse, la tarjeta pasa a la lista «Doing» de su tablero, o el issue se le asigna al usuario del token, con un comentario; el issue no nombra la máquina ni el espacio. Lo primero que hace ese Claude es cambiar el nombre de su ventana por un resumen del título, de 30 caracteres como mucho (el kit le deja ejecutar esa orden sin preguntar; con un kit anterior o instalado con `--skip-claude`, si lanzas sin saltar permisos te pide permiso). La tarea pasa a «Hechas» al cerrar su ventana o cuando la marcas tú, nunca porque lo diga su agente: entonces la tarjeta va a la lista «Done» y el issue se cierra. Una tarjeta o un issue tienen una sola tarea sin terminar; «Hechas» se vacía a los 7 días. En el móvil, las columnas son pestañas. Un cliente de correo también puede añadir una tarea sobre un correo, con un token de acceso (ver [Tareas desde un correo](#tareas-desde-un-correo)): sale con su asunto, «Correo · <cuenta>» y un enlace que abre el correo, y al terminar no avisa a nadie.
- **Extensión de twb**: una extensión de Chrome que añade un botón a cada tarjeta en trello.com y, en github.com, junto al título de cada issue y en cada fila de la lista de issues. Abre el diálogo de twb, que sirve el servidor central, con los mismos desplegables, mascotas y colores que el panel, y añade la tarea al tablero a la cola o la ejecuta ya (también con Ctrl+Enter). Se conecta con un token de acceso de lectura y escritura, de ⚙️ **Ajustes › Tokens de acceso**, y se activa en la máquina donde usas Chrome en ⚙️ **Ajustes › Extensión**: su kit la descarga y la pone al día en cada actualización. Está en [`browser-extension/`](browser-extension/README.md).
- **Ruta de estado para indicadores externos**: `GET /api/status` dice qué Claude te espera en cada máquina, para un programa fuera del panel (una tecla de una botonera que cambia de color, un widget del escritorio, un atajo): los paneles que preguntan (🙋), piden atención (💬), han terminado (✅) o trabajan (🔨), con el enlace para abrir cada uno en el panel, el recuento por estado, cuántas tareas hay en cola y en marcha, la carga de cada máquina y el uso de los límites de cada cuenta. Basta un token de acceso de solo lectura, de ⚙️ **Ajustes › Tokens de acceso**. Ver [Ruta de estado](#ruta-de-estado).
- **Tokens de acceso** en ⚙️ **Ajustes › Tokens de acceso**: uno por cada programa fuera del panel (la extensión, el plugin de Stream Deck, un cliente de correo, un widget), con su nombre y su permiso. **Solo lectura** abre la ruta de estado y las consultas de la API de la extensión; **lectura y escritura**, también añadir tareas. Cada token se enseña una sola vez, con la dirección del panel, la de la ruta de estado y un ejemplo con `curl`; la lista dice cuándo se creó y cuándo se usó por última vez, y cada uno se revoca por separado. Al actualizar, el token de la extensión pasa a la lista como «Extensión de Chrome» y el de la ruta de estado como «Ruta de estado», sin tocar nada en sus clientes.
- **Plugin de Stream Deck**: teclas que muestran qué agente te espera (su mascota animada con la postura de su estado, sobre el color del más urgente y con cuántos esperan), las tareas en cola y en marcha, el uso de los límites de una cuenta o de todas por turno, la carga de una máquina y atajos que abren el espacio de una carpeta de una máquina, o van a él si ya está abierto. El título que le pongas a una tecla en la app de Stream Deck ocupa el sitio de su rótulo. Una pulsación abre el panel en ese sitio (la primera ventana, en la tecla de una máquina), en el navegador o en la app instalada, y mantener pulsada la tecla «Agente esperando» recorre los paneles que esperan. Lee la ruta de estado con su token, para Mac y Windows, y cada release de GitHub trae su `.streamDeckPlugin`. Está en [`stream-deck-plugin/`](stream-deck-plugin/README.md).

### 📊 Límites y cuentas de Claude, Gemini y Copilot siempre a la vista

- **Límites de uso** de Claude (5 h, semanal y el semanal de cada modelo) de todas tus cuentas, y quién está conectado al panel.
- **Cambiar de cuenta de Claude con un toque**: «Usar aquí» (o el menú de la cuenta) pasa el Claude Code de una máquina a otra cuenta, sin reiniciar los Claude que estén abiertos. Ver [Cuentas de Claude](#cuentas-de-claude).
- **Cuentas de Gemini para Antigravity**: los cuatro límites de cada cuenta de Google con la que usas agy, con cuándo se agotan a tu ritmo, y el cambio de cuenta de una máquina desde el panel. Ver [Cuentas de Gemini](#cuentas-de-gemini).
- **Consumo mensual de GitHub Copilot**: por cada cuenta con la que esté iniciada Copilot CLI en tus máquinas, la franja muestra su plan, los créditos incluidos del mes («Mes», que puede pasar del 100 %) y el uso adicional sobre tu presupuesto («Extra», en dólares), con la cuenta atrás hasta el reinicio y avisos push al 90 % y al 100 % de los incluidos y al 90 % del presupuesto, una vez al mes por umbral. Si a la hora del aviso las notificaciones están silenciadas o en horario de descanso, llega después. Al pulsar la cuenta se abre un menú con esas cifras y, si la última lectura ha fallado, el motivo. La lectura la hace cada máquina contra la API de GitHub, sin que el token salga de ella, y siempre con el de la cuenta que usa Copilot CLI: el de las variables `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` o `GITHUB_TOKEN` (en ese orden, y solo si están en el entorno de tmux), el que guarda en su `config.json` o el que tenga `gh` de esa misma cuenta. Copilot CLI suele guardar el suyo en el almacén de credenciales del sistema, que twb no lee: en ese caso, inicia sesión con la misma cuenta en `gh` (`gh auth login`) para ver la fila. También hacen falta `jq` y `curl`. Sin alguna de esas cosas, la fila no aparece y no da error.

## En el móvil

<table>
  <tr>
    <td align="center" width="33%"><a href="docs/videos/navegar.webm"><img src="docs/videos/navegar.webp" width="250" alt="Abrir un pendiente, cambiar de ventana deslizando la cabecera y de espacio desde el cajón lateral"></a></td>
    <td align="center" width="33%"><a href="docs/videos/responder.webm"><img src="docs/videos/responder.webp" width="250" alt="Responder a un permiso de Claude con las flechas y Enter de la barra de teclas"></a></td>
    <td align="center" width="33%"><a href="docs/videos/seleccionar.webm"><img src="docs/videos/seleccionar.webp" width="250" alt="Seleccionar texto con pulsación larga, la lupa y las asas, y copiarlo"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Moverse</b><br>De un pendiente a su ventana, deslizar la cabecera para cambiar de ventana y el borde para abrir el cajón.</td>
    <td align="center"><b>Responder</b><br>Flechas y Enter de la barra de teclas para contestar a Claude.</td>
    <td align="center"><b>Seleccionar y copiar</b><br>Pulsación larga, lupa, asas y botón «Copiar».</td>
  </tr>
</table>

<p align="center"><sub>Toca un vídeo para verlo a más resolución (WebM).</sub></p>

## Cómo funciona

```mermaid
flowchart LR
  B["📱 Móvil / 💻 PC"] -- "HTTPS + WebSocket" --> H["Servidor central<br/>Node · Fastify · node-pty<br/>:7681"]
  H -- "SSH, una conexión por máquina" --> M["tmux de cada máquina"]
  H -. "opcional" .-> L["tmux local"]
  M -- "hooks de Claude:<br/>POST /api/notify" --> H
  H -- "Web Push" --> B
```

El servidor central lee el árbol de tmux de cada máquina cada segundo y lo manda a los navegadores por WebSocket. Cada terminal es una sesión de tmux agrupada (`_tw-*`) que se destruye al cerrar la pestaña. Los estados salen de las opciones `@pane_icon`/`@win_icon` que pone el kit de cada máquina.

| Carpeta | Contenido |
| --- | --- |
| `server/` | Servidor central (TypeScript, Fastify, node-pty, web-push) |
| `web/` | App web (Preact, xterm.js), instalable como PWA |
| `shared/` | Tipos compartidos |
| `host-kit/` | Kit de cada máquina: estados de Claude, espacios, status line, hooks e instalador |
| `browser-extension/` | La extensión de twb: extensión de Chrome que añade una tarjeta de Trello o un issue de GitHub al tablero de tareas |
| `stream-deck-plugin/` | Plugin de Stream Deck para Mac y Windows, que lee la ruta de estado |
| `deploy/` | Instalación del servidor central (systemd o Docker) |

## Instalación

Cuatro pasos. Necesitas:

- **Un Linux siempre encendido** para el servidor central (un mini PC, una Raspberry Pi, un LXC…), con Node.js 22+, `build-essential` y `python3`.
- **Tailscale** en él y en tus máquinas (macOS, Linux o WSL), cada una con **tmux 3.2+**.

### 1. Instala el servidor central

En el Linux que hará de servidor central:

```sh
git clone https://github.com/SantiagoSchez/tmux-web-bridge.git ~/tmux-web-bridge
~/tmux-web-bridge/deploy/install-hub.sh
sudo loginctl enable-linger $USER   # que siga en marcha sin tener la sesión abierta
sudo tailscale serve --bg 7681      # el panel, con HTTPS, solo en tu tailnet
```

El instalador compila, crea `config.yaml`, genera la clave SSH del servidor e instala el servicio. **Al terminar imprime los pasos siguientes**, con la URL del panel. Se entra con tu identidad de Tailscale, sin contraseña.

<details>
<summary>Alternativa: con Docker, detrás de tu proxy y con contraseña</summary>

Por ejemplo, en un LXC de Proxmox. Así funciona también desde la LAN sin Tailscale:

```sh
mkdir -p ~/docker/stacks/twb && cd ~/docker/stacks/twb
git clone https://github.com/SantiagoSchez/tmux-web-bridge.git app
cp app/deploy/docker/compose.yaml . && cp app/config.example.yaml config.yaml
mkdir -p data ssh tailscale/state && chmod 700 ssh
ssh-keygen -t ed25519 -N '' -C twb -f ssh/id_ed25519
docker compose run --rm -it twb node server/dist/index.js hash-password   # → auth.passwordHash
printf 'TS_HOSTNAME=mi-twb\nTS_AUTHKEY=tskey-auth-...\nTWB_BIND=10.0.0.5\n' > .env && chmod 600 .env
docker compose up -d --build
```

Tailscale va como contenedor auxiliar (modo userspace) y el servidor central entra a las máquinas por su proxy SOCKS5: es la vía «por la tailnet» al añadirlas en el panel. Los detalles están comentados en `compose.yaml` y `config.example.yaml`. En el proxy, admite WebSocket y sube `proxy_read_timeout`, porque las terminales pasan horas abiertas.
</details>

### 2. Añade tus máquinas

Abre el panel y ve a ⚙️ **Ajustes › Máquinas › Añadir máquina**. Por cada máquina:

1. **Sus datos**: un nombre, su destino SSH (`usuario@máquina`, con su nombre en la tailnet o su IP) y cómo llega a ella el servidor central: **directa** (misma red, o Tailscale en el propio servidor), **por la tailnet** (el proxy de Tailscale del contenedor, en Docker) o **por su IP de LAN y, si no responde, por la tailnet** (un portátil que a veces está en casa).
2. **La clave del servidor central**: copia el comando que da el panel y pégalo en una terminal de la máquina. Añade a su `~/.ssh/authorized_keys` la clave del servidor, aceptada solo desde las direcciones que pongas en **Conexión con las máquinas**, en esa misma pantalla.
3. **«Probar» y «Añadir»**: el panel comprueba que entra y que tiene tmux 3.2+, y le instala el kit (paso 3).

Las máquinas se guardan en el servidor central (`data/hosts.json`) y desde ahí se editan o se quitan. Al quitar una, el servidor le desinstala antes el kit y su propia clave. Si una config antigua tiene un bloque `hosts`, el servidor central lo pasa al panel la primera vez que arranca y lo quita de la config; si no puede escribirla (en Docker se monta de solo lectura), la ignora y avisa en Ajustes para que lo quites tú.

<details>
<summary>macOS, Linux, WSL, tmux en otra ruta y el propio servidor como máquina</summary>

- **macOS**: para ver la temperatura del Mac bajo su nombre, instala `macmon` (`brew install macmon`); sin él, la línea enseña la CPU, la memoria y el disco, sin la temperatura.
- **Linux**: activa también `sudo loginctl enable-linger $USER` en la máquina; sin él, systemd mata tus sesiones de tmux al cerrarse la última conexión SSH.
- **WSL**: instala Tailscale dentro de la distro o usa `networkingMode=mirrored`.
- **tmux fuera del `PATH`**: Homebrew y `/usr/local` ya se buscan solos; si está en otro sitio, ponlo en **Opciones avanzadas**, junto al puerto SSH, un servidor de tmux aparte (`tmux -L nombre`) y más opciones de SSH.
- **El propio servidor central** también puede ser una máquina, sin SSH: marca «Es el propio servidor central» al añadirla.
</details>

### 3. El kit de cada máquina

El panel lo instala al añadir la máquina: clona el repo en `~/tmux-web-bridge`, lo deja en la última release y ejecuta `host-kit/install.sh` con la dirección del panel que elijas (la que alcance esa máquina), su `id` y tu token. También se puede reinstalar desde **Editar**. A mano, sería:

```sh
git clone https://github.com/SantiagoSchez/tmux-web-bridge.git ~/tmux-web-bridge
~/tmux-web-bridge/host-kit/install.sh --hub https://<url-del-panel> --host <id> --token <notifyToken>
```

Con eso, el panel ya ve los estados de Claude y te avisa en el móvil. Para comprobar la conexión, `install.sh --check`; para actualizarlo, ver [Actualizaciones](#actualizaciones).

<details>
<summary>Qué toca el kit en la máquina</summary>

Sus scripts (los estados de Claude Code, de agy y de Copilot CLI, los espacios y la status line) se quedan en el clon y se llaman allí: fuera de él no enlaza nada. Lo que toca fuera es poco y está marcado: un bloque en tu `~/.tmux.conf` con el `source-file -q` de su `tmux.conf`, sus hooks y su status line en `~/.claude/settings.json` (que apuntan al clon; uno de los hooks le pide a cada Claude que arranca en tmux que escriba las rutas como enlaces; otro, que titule su ventana con el primer mensaje, y otro le deja ejecutar sin preguntarte justo esa orden, `tmux rename-window -t "$TMUX_PANE" '<título>'`, sin añadir ninguna regla de permisos); si la máquina tiene agy (la CLI de Antigravity: lo busca en el `PATH` y en su carpeta `~/.gemini/antigravity-cli`), la entrada `tmux-web-bridge` de `~/.gemini/config/hooks.json` y la `statusLine` de `~/.gemini/antigravity-cli/settings.json`, que también apuntan al clon (el resto de esos dos ficheros es tuyo y no se toca, y sin agy no se crea nada de `~/.gemini`); si tiene Copilot CLI (en el `PATH` o con su carpeta `~/.copilot`, o la de `COPILOT_HOME`), su propio fichero `~/.copilot/hooks/tmux-web-bridge.json` con los hooks que apuntan al clon (Copilot carga todos los `*.json` de esa carpeta, así que los demás no se tocan, sin Copilot no se crea nada de `~/.copilot`, y si borras el clon sus hooks no hacen nada); y lo propio de la máquina en `~/.config/tmux-web-bridge/notify.env`. Al instalar o actualizar el kit, el servidor central le escribe además `~/.config/tmux-web-bridge/agent-token`, el token de esa máquina para los mensajes entre agentes; entonces otro hook le dice a cada Claude que puede usar `twb-agent.sh`, y deja pasar sin preguntarte sus órdenes en las formas exactas que enseña su ayuda. Con la extensión de twb activada en la máquina (⚙️ Ajustes › Extensión), también la descarga en `~/.local/share/tmux-web-bridge/browser-extension` y registra su ayudante de «Abrir carpeta» en cada navegador Chromium con perfil (Chrome, Chromium, Brave, Edge): un `tmux_web_bridge.host.json` en su carpeta `NativeMessagingHosts`, que llama a `host-kit/twb-native-host.sh` del clon. Al desactivarla, se quita. Lo que hubiera antes se guarda en `.bak.<fecha>`. Un título con comillas, `;` o `#`, o la orden escrita de otra forma, pasa por tus permisos de Claude como siempre. Con `--skip-claude` no se toca nada de `~/.claude`, ni de `~/.gemini` ni de `~/.copilot`. Los kits anteriores a la 1.22 enlazaban sus scripts en `~/.scripts` y `~/.claude/scripts`: al actualizar, esos enlaces se quitan y vuelve lo que había antes.

Con el kit, el servidor de tmux sigue en marcha aunque cierres el último espacio, y el siguiente se abre en él. Para estrenar una versión nueva de tmux, o para cargar tu `~/.tmux.conf` desde cero, ejecuta `tmux kill-server`, que cierra todos los espacios.

Si usas tmux-continuum con `@continuum-restore on`, al cerrar el último espacio desde el panel o con los atajos del kit se quita el enlace `last` de la carpeta de tmux-resurrect (`~/.tmux/resurrect` o `~/.local/share/tmux/resurrect`), para que lo que has cerrado no vuelva al reiniciar la máquina. Si no los has cerrado tú (un apagado, un `tmux kill-server` o un `exit` en el último panel), los espacios vuelven cuando arranca otro servidor de tmux. Los guardados no se borran: para recuperar uno, búscalo por su fecha en esa carpeta (`ls -t tmux_resurrect_*.txt`), enlázalo con `ln -sfn <fichero> last` y restáuralo con el atajo de tmux-resurrect (`prefix + Ctrl+R`).

El `source-file` usa `~` y `-q`, así que vale aunque `~/.tmux.conf` viva en unos dotfiles compartidos entre máquinas: en las que tengan el clon en `~/tmux-web-bridge` carga el kit, y en las que no, no hace nada. Si Claude Code usa otra carpeta de configuración, `--claude-dir` (o `CLAUDE_CONFIG_DIR` al instalar); se recuerda para las siguientes actualizaciones.

Al quitar la máquina del panel, el servidor central deshace todo eso (el bloque, los hooks, el ayudante de la extensión, la configuración y el clon, si no tiene cambios), devuelve el tmux en marcha a sus atajos de siempre y, por último, quita su propia clave del `authorized_keys`. Lo que esté en unos dotfiles compartidos con otras máquinas (un enlace, o una carpeta enlazada) se deja como está, y con ello el clon si aún lo usa: el panel lo lista para que lo limpies tú si hace falta.

La status line del kit muestra los límites 5h/7d al final, salvo en un panel estrecho (el móvil, donde ya están en la franja de la app). Si la barra de tmux ya los muestra (por ejemplo, con un módulo de catppuccin), quítalos de la status line de todas las máquinas en ⚙️ **Ajustes › Claude Code › Límites en la status line**: el servidor central pone `@agent_limits_in_status` en el tmux de cada una y la vuelve a poner si tmux se reinicia, por encima de lo que diga su `~/.tmux.conf`.
</details>

<details>
<summary>Usar tu propia status line en vez de la del kit</summary>

El panel saca los límites de uso de una opción global de tmux que publica la status line (Claude Code solo le pasa `rate_limits` a ella), con una entrada por cuenta separada por `;`: `pct5h reset5h pct7d reset7d actualizado email`. El email sale de `oauthAccount.emailAddress` en `.claude.json` y la barra muestra una fila por cuenta. El servidor central también lee cada cuenta de la que tiene sesión y compara con esa lectura las horas de reinicio de cada entrada: si no coinciden, o si la ventana de la entrada ya estaba abierta cuando el servidor la vio cerrada, la entrada es de otra cuenta (un Claude que sigue con la anterior tras cambiar de cuenta), no la muestra y avisa en la fila de la cuenta. Las lecturas de una máquina que el servidor central no alcanza desde hace más de un minuto (apagada, sin red) dejan de contar hasta que vuelve a alcanzarla. Si instalas con `--skip-claude`, copia a la tuya el bloque «Límites de uso para el panel web» de [`host-kit/statusline.sh`](host-kit/statusline.sh), después de leer el JSON en `$input` y sacar de él `PCT_5H`, `RESET_5H`, `PCT_7D` y `RESET_7D`. Si lo copiaste de un kit que escribía `@claude_rate_limits`, cópialo otra vez: las opciones se llaman ahora `@agent_rate_limits`, `@agent_account` y `@agent_limits_in_status`, y el panel ya no lee las de antes.
</details>

### 4. Ábrelo en el móvil

Abre la URL del panel en Chrome (Android), **Añadir a pantalla de inicio**, y activa las notificaciones en ⚙️ **Ajustes › Notificaciones**. En el ordenador, igual: instala la PWA desde Chrome y activa allí sus notificaciones; con «Silenciar mientras lo uso», mientras lo usas te llegan solo a él. Listo.

### Extra: dictado

Se activa en ⚙️ **Ajustes › Dictado** y vale para todos los dispositivos. Mientras hablas, cada frase se escribe en el panel al hacer una pausa, sin Enter. Al terminar, con la limpieza activada, el texto limpio sustituye a lo dictado si el panel tiene un agente (Claude Code, Antigravity o Copilot CLI; vacía su caja de texto, también lo que hubieras escrito antes, salvo que tenga un adjunto como una imagen o un texto pegado largo); en una terminal u otro programa, lo dictado se queda tal y como se oyó. Con «Enviar al terminar» se pulsa Enter también, pero solo si el panel tiene uno de esos agentes esperando o terminado según su icono (🤖 o ✅): mientras trabaja, en un permiso, en una pregunta o en una terminal se escribe sin enviar. Todo corre en CPU en tu servidor central. El navegador necesita HTTPS para usar el micrófono.

<details>
<summary>Modelos, memoria y cómo activar la limpieza del texto</summary>

- **Transcripción**: Parakeet TDT 0.6B v3 (sherpa-onnx) en el propio servidor, en un proceso aparte del que atiende el panel, con el detector de pausas Silero VAD para cortar las frases. Si ese proceso se cierra, el servidor lo vuelve a arrancar. Se descargan en `data/models` la primera vez (unos 670 MB), ocupan ~1 GB de RAM, y con 4 hilos una frase sale escrita menos de un segundo después de terminarla.
- **Limpieza** (opcional): Qwen3.5 4B Q4_K_M detrás de llama-server, unos 3 GB de RAM. Con Docker es el servicio `llm` de `compose.yaml` (`docker compose up -d llm`). Sin Docker, arranca tú `llama-server -hf unsloth/Qwen3.5-4B-GGUF:Q4_K_M --jinja` y pon su URL en `dictation.llmUrl` de `config.yaml`. Limpia todo el dictado de una vez al terminar y tarda unos segundos; si pasa del tiempo máximo que elijas en Ajustes (10 s por defecto), el texto va tal y como se oyó. El glosario viene con términos habituales de Claude Code, git y Docker, y se edita ahí mismo.

Los modelos más pequeños (Qwen3.5 0.8B y 2B) se probaron con dictados en español y no sirven para esto: el 0.8B cambia el sentido de las frases y el 2B casi no limpia.
</details>

## Cuentas de Claude

El servidor central guarda los inicios de sesión de tus cuentas de Claude. Con ellos lee el uso de todas, también de las que no tienen ningún Claude abierto, y puede pasar cualquier máquina de una cuenta a otra. Se gestionan desde la franja de límites y desde ⚙️ Ajustes › Claude Code:

- **Las cuentas que ya usas aparecen solas.** El servidor central mira por SSH con qué cuenta está Claude Code en cada máquina (al arrancar y cada 10 minutos) y se queda con ella. Para añadir otra, pulsa **Añadir una cuenta de Claude**, al final de «Cuentas de Claude» en Ajustes › Claude Code: se abre el login de Claude en otra pestaña y pegas el código que muestra, como con `/login`.
- **Ajustes › Claude Code** lista tus cuentas (plan, email, sesiones libres, dónde están en uso y si necesitan iniciar sesión otra vez), con las mismas acciones que su menú en la franja; debajo, «Máquinas con Claude Code» dice con qué cuenta está cada máquina y tiene su interruptor del cambio automático. Ajustes › Antigravity tiene las mismas tarjetas para las cuentas de Gemini.
- **Sesiones libres**: el número junto al nombre de una cuenta (`·2`) dice cuántos inicios de sesión suyos guarda el servidor central sin que los use ninguna máquina. Para guardar otro, el menú de la cuenta tiene **Añadir una sesión de esta cuenta**.
- **«Usar aquí»**, con una ventana abierta, pasa el Claude Code de esa máquina a esa cuenta (en pantalla ancha; **●** marca dónde está en uso). El nombre de cada cuenta abre su menú: las máquinas donde está en uso y «Usar en una máquina…», con la de la ventana abierta la primera; en el móvil, se cambia desde ahí.
- **Sin reiniciar nada**: los Claude abiertos siguen con la cuenta nueva desde su siguiente mensaje (o en unos 30 segundos, en un Mac que guarde la sesión en el Llavero).
- **Quitar una cuenta**, aunque esté en uso: **Quitar del hub**, en su menú, dice antes qué pasará en cada máquina que la usa. Cada una pasa a otra cuenta con una sesión libre (primero una que no use ninguna otra máquina, y entre ellas la menos usada); si no queda ninguna, se le cierra la sesión de Claude Code y habrá que hacer `/login` allí. Una máquina desconectada lo hace cuando se vuelva a conectar. La cuenta sale también de la barra de límites, aunque alguna máquina guarde todavía su última lectura; vuelve a salir si la añades otra vez desde el panel. Si un Claude Code que el servidor central no revisa (en otra carpeta de configuración de la máquina) sigue usándola, tampoco se ve hasta entonces.

<details>
<summary>Cómo funciona por dentro</summary>

- **Un inicio de sesión vale para una sola máquina a la vez**, porque cada token de refresco de Claude solo se puede usar una vez: si dos copias del mismo login se renovaran por su lado, una dejaría a la otra sin sesión. Al cambiar, el login que tenía la máquina vuelve al servidor central como «sesión libre» y la máquina recibe una sesión libre de la cuenta nueva. Para tener la misma cuenta en dos máquinas a la vez hacen falta dos inicios de sesión con ella: si no hay ninguna libre, TWB te pide uno.
- **Qué toca en cada máquina**: la credencial (`~/.claude/.credentials.json`; en macOS, el ítem «Claude Code-credentials» del Llavero si Claude Code llega a él, y el mismo fichero si no) y `oauthAccount` en `~/.claude.json`, con los mismos bloqueos que usa Claude Code para que un cambio no se cruce con una renovación del token. Solo la carpeta de configuración por defecto (no `CLAUDE_CONFIG_DIR`).
- **macOS**: el Llavero de inicio de sesión no se abre por SSH ni a un tmux arrancado fuera de la sesión gráfica, y Claude Code guarda entonces la sesión en ese fichero; el hub usa lo que encuentre: el Llavero si le contesta, el fichero si no. Un Claude abierto desde la sesión gráfica del Mac (fuera de tmux) lee antes el Llavero, así que puede seguir con la cuenta que haya allí.
- **Dónde se guardan**: en `accounts.json`, dentro de `dataDir` del servidor central, legible solo por su usuario. El uso se consulta como mucho cada 5 minutos por cuenta, para no pasarse del límite de peticiones de Anthropic.
</details>

## Cuentas de Gemini

El servidor central guarda también los inicios de sesión de las cuentas de Google con las que usas Antigravity (agy), aparte de las de Claude. Se gestionan desde la franja de límites y desde ⚙️ Ajustes › Antigravity:

- **Las cuentas que ya usas aparecen solas.** El servidor central lee con qué cuenta está agy en cada máquina y se queda con ella. Para añadir otra, pulsa **Añadir una cuenta de Gemini**: el inicio de sesión corre en una máquina Linux conectada que tenga agy, sin tocar el agy de esa máquina. Abres el login de Google, entras con la cuenta que quieras añadir y pegas el código que te muestra al terminar.
- **Sus límites en la franja**: cada cuenta muestra su plan y el uso de sus cuatro cuotas («5h» y «7d» de Gemini, como las de Claude, y «Claude y GPT 5h» y «Claude y GPT 7d»), con el aviso de cuándo se agota una a tu ritmo, como los límites de Claude. El servidor central las lee cada 10 minutos con el `/usage` de agy, y la barra de estado de agy las pone al día mientras trabaja. Cada cuenta de la franja lleva delante la mascota de su agente, la de Claude Code o la de Antigravity. En una pantalla donde no caben los nombres enteros, las cuotas se llaman «5h», «7d», «C 5h» y «C 7d», y el nombre entero sale al pasar el ratón.
- **«Usar aquí»** (o «Usar en una máquina…», en el menú de la cuenta o en Ajustes › Antigravity) escribe al momento el inicio de sesión de esa cuenta en la máquina. El agy que ya está abierto sigue con la cuenta anterior hasta que se reinicia, así que el cambio queda pendiente (⏳) hasta que pulses **Reiniciar agy**, cuando te venga bien. Reiniciar agy cierra cada ventana de agy de la máquina y la vuelve a abrir en su conversación. Si alguna está trabajando o esperando una respuesta, te pide confirmarlo antes. En una máquina sin ningún agy abierto, el cambio se completa al momento.
- **«Actividad» te avisa** cuando ningún agy de esa máquina está trabajando, con su propio botón **Reiniciar agy**, y con una notificación si el cambio tuvo que esperar. El servidor central nunca reinicia un agy ni cambia de cuenta por su cuenta.
- **Aviso de límites**: cuando la cuenta de una máquina pasa un umbral de su «5h» o su «7d» de Gemini (90 % y 95 % por defecto, en Ajustes › Antigravity), «Actividad» y una notificación te lo dicen, y te ofrecen **Cambiar a** una cuenta con margen. No cambia nada hasta que lo pulsas.
- **«Necesita iniciar sesión»** sale cuando agy rechaza el inicio de sesión de la cuenta tres veces seguidas: agy contesta lo mismo cuando Google lo rechaza que cuando tarda en renovarlo, así que un fallo suelto solo dice que no pudo leer sus límites. El servidor central la sigue leyendo y quita el aviso en cuanto una lectura funciona o una máquina renueva ese inicio de sesión.
- **Quitar del hub** olvida la cuenta y su inicio de sesión. Las máquinas que la usan siguen con su agy como estaba, y el servidor central no la vuelve a añadir sola hasta que la añadas tú otra vez.

<details>
<summary>Cómo funciona por dentro</summary>

- **Un inicio de sesión sirve a todas las máquinas** que pasas a esa cuenta: a diferencia de Claude, no hace falta uno por máquina.
- **Qué toca en cada máquina**: el fichero de sesión de agy (`~/.gemini/antigravity-cli/antigravity-oauth-token-unified`); en macOS, el ítem del Llavero que usa agy, y el mismo fichero si el Llavero no contesta.
- **Mientras un cambio está pendiente**, el servidor central vuelve a escribir el inicio de sesión nuevo si el agy que sigue abierto renueva el suyo y deja la máquina en la cuenta anterior.
- **Dónde se guardan**: en `gemini-accounts.json`, dentro de `dataDir` del servidor central. Las cuotas se leen en una carpeta temporal de una máquina Linux con agy, que se borra después.
</details>

## Actualizaciones

La versión está en [`VERSION`](VERSION) y cada una se publica como release en GitHub. Una vez al día el servidor central consulta la última release (solo hace esa petición, no envía ningún dato) y, si es más nueva que él o que el kit de alguna máquina, el panel lo avisa con una franja arriba que se queda hasta que la cierras. Cerrada, no vuelve hasta la siguiente release. Se desactiva para todos los dispositivos en ⚙️ **Ajustes › Acerca de twb › Buscar actualizaciones**.

- **Servidor central**: `git pull` en su clon y otra vez `deploy/install-hub.sh` (o reconstruir la imagen de Docker).
- **Kit de las máquinas**: desde el propio panel, con el botón **Actualizar** del aviso o con **Actualizar el kit a vX.Y.Z** en el menú de cada máquina. Tras confirmar, el servidor central entra en ella por el mismo SSH de siempre, pasa el clon a la última release (`git fetch --tags` y `git checkout vX.Y.Z`, que deja el clon en HEAD separado), vuelve a aplicar el kit y recarga su `tmux.conf`. Nunca fuerza nada: con cambios locales en el clon, no lo toca. No se cierra ningún espacio y los Claude abiertos no se reinician.

A mano es lo mismo, en el clon:

```sh
git fetch --tags && git checkout vX.Y.Z   # un hook de git vuelve a aplicar el kit
```

Con el clon en una release, `git pull` ya no funciona («You are not currently on a branch»).

## Seguridad

- **Dos formas de entrar, nunca mezcladas** (`auth.method`):
  - `tailscale`: solo por `tailscale serve`, con la cabecera `Tailscale-User-Login` y la lista `auth.allowedLogins`.
  - `password`: detrás de cualquier otro proxy, con hash scrypt, cookie `HttpOnly`, límite de intentos, verificación en dos pasos opcional (TOTP) y cierre remoto de sesiones. Las cabeceras de Tailscale se ignoran.
- La API y los WebSocket exigen sesión y mismo origen; `/api/notify` exige el `notifyToken`, y `/api/agents/*`, el token de mensajes de una máquina.
- El servidor central entra en las máquinas con su propia clave, limitable con `from=`. `config.yaml`, `notify.env` y las claves VAPID se guardan con permisos 600.
- Los tokens de acceso solo abren `/api/ext/*` y `GET /api/status` (`Authorization: Bearer`), nunca el panel. Uno de solo lectura abre las consultas (`GET`), salvo `GET /api/ext/branches`, que hace un `git fetch` en la máquina; otra petición responde 403 con `code: 'read-only'`. El servidor central guarda solo su hash en `access-tokens.json`, con permisos 600, y anota el último uso como mucho una vez por hora; revocar uno lo invalida al momento sin tocar los demás. Si vuelves a una versión anterior, no encuentra los tokens y hay que generarlos otra vez en su sección. La API key y el token de Trello se guardan en `trello.json`, y el token de GitHub en `github.json`, también con permisos 600, y no vuelven a salir del servidor central. El token de GitHub solo necesita leer los issues de tus repositorios y escribir en ellos (asignar y comentar): con un token de grano fino, los permisos «Issues» de lectura y escritura y «Pull requests» de lectura (para enlazar las de cada tarea) en los repositorios que elijas; uno clásico necesita `repo`, que permite mucho más.
- Cada máquina tiene su propio token de mensajes entre agentes: el servidor central lo genera al instalar o actualizar el kit, se lo escribe por la entrada estándar en `agent-token` (permisos 600) y guarda solo su hash en `agent-tokens.json`; quitar la máquina lo revoca. Solo abre `/api/agents/*`, y el servidor central sabe por él qué máquina habla, sin creer lo que diga la petición. Con él no se puede aceptar un mensaje: eso solo se hace desde el panel, con tu sesión.
- Una tarea sobre un correo pone a un agente a leer algo que cualquiera puede haberte escrito. El servidor central nunca lee el correo: el prompt lo manda el cliente, y si pide saltarse los permisos el agente los salta, como con una tarjeta o un issue. Dale el token de lectura y escritura solo a un cliente de correo que controles.

Si encuentras una vulnerabilidad, infórmala por el formulario privado de GitHub, no en un issue público: lo explica [`SECURITY.md`](SECURITY.md).

### API de la extensión de twb

La usan [`browser-extension/`](browser-extension/README.md) y cualquier cliente con un token de acceso. Todas con `Authorization: Bearer <token>`, desde cualquier origen. Las consultas (`GET`) aceptan un token de solo lectura, salvo `GET /api/ext/branches`; esa y `POST /api/ext/tasks` necesitan uno de lectura y escritura, y con otro responden 403 `{ error, code: 'read-only' }`. Sin token, o con uno revocado, 401:

| Ruta | Qué hace |
| --- | --- |
| `GET /api/ext/ping` | Comprueba la dirección y el token: `{ ok: true, access: 'read' \| 'write' }`. |
| `GET /api/ext/trello` | Si el panel tiene cuenta de Trello, y cuál (`TrelloInfo`). |
| `GET /api/ext/card/:id` | La tarjeta y la plantilla del prompt (`TrelloCardContext`). |
| `GET /api/ext/github` | Si el panel tiene cuenta de GitHub, y cuál (`GitHubInfo`). Nunca el token. |
| `GET /api/ext/issue` | `?repo=<dueño>/<repositorio>&number=<n>`: el issue y la plantilla del prompt (`GitHubIssueContext`). Una referencia mal formada o una pull request responden 400; sin cuenta de GitHub, o con un token que GitHub rechaza, 409 con `setup: true`. |
| `GET /api/ext/targets` | Cada máquina con su estado, sus espacios abiertos y sus carpetas de «Nuevo espacio» (`ExtTargets` en `shared/types.ts`); en el nivel de arriba, `agents`, los agentes que lanza este servidor (`claude`, `agy` y `copilot`; uno anterior no lo da), y `tempTasks: true` si este servidor admite tareas en una carpeta temporal (uno anterior no lo da, y rechaza ese destino). `running` y `limit` de cada máquina son sus tareas en curso y las que admite su cola: solo informan, ya que ninguna petición se rechaza por ellos (un servidor anterior no los da). |
| `GET /api/ext/branches` | `?host&session` o `?host&folder&sub`: las ramas de `origin` del repositorio de ese destino, tras un `git fetch` en la máquina, y la base del proyecto (`BranchList`); `repo: false` si no es un repositorio git. Por ese `git fetch` necesita un token de lectura y escritura, aunque sea un `GET`: con uno de solo lectura responde 403 `code: 'read-only'` y no ejecuta nada en la máquina. |
| `POST /api/ext/tasks` | `TaskRequest`: `{ origin, host, target: { folder, sub? } \| { temp: true }, prompt, worktree?, base?, skipPermissions?, run: 'queue' \| 'now' }`, con `origin` la tarjeta de Trello (`{ kind: 'trello', card, shortLink, idShort, board, title, url }`) el issue de GitHub (`{ kind: 'github', repo, number, title, url }`) o un correo (`{ kind: 'mail', account, messageId, title, url }`, ver [Tareas desde un correo](#tareas-desde-un-correo)). Añade la tarea al tablero «Agentes» del panel y responde `TaskAddResult`: con `queue`, la deja la última de la cola y da en `place` su puesto en la cola de su máquina; con `now`, la lanza ya, sin mirar los límites, y la tarea vuelve en marcha (`column: 'doing'`), con lo que pasó con su origen en `followed` («tarjeta movida a Doing», «issue asignado»), o, si no se pudo lanzar, en cola (`column: 'inbox'`) con `error`. Una tarjeta o un issue que ya tienen una tarea en cola o en marcha responden 409 y lo dicen; una petición mal formada, o una máquina o carpeta que el panel no tiene, 400; sin cuenta de Trello o de GitHub, 409 con `setup: true`. Con `target: { temp: true }` la tarea no necesita carpeta: al lanzarse, el servidor abre un espacio `tmp-xxxx` en una carpeta temporal nueva de la máquina, que se borra al cerrar la ventana; no admite `worktree` ni `base` (400 «Una tarea en una carpeta temporal no va en un worktree»), ni mezclar `temp` con `folder` o `sub`. Lo que hace el lanzamiento se cuenta abajo, en la API del tablero. `POST /api/ext/launch` ya no existe (404): la extensión lanza siempre por el tablero. |

### Ruta de estado

`GET /api/status`, con `Authorization: Bearer <token>` y cualquier token de ⚙️ **Ajustes › Tokens de acceso** (basta uno de solo lectura), desde cualquier origen (responde al preflight de CORS). Sin el token, con otro o con uno revocado, responde 401. Lee lo que el servidor central ya tiene en memoria, así que se puede consultar cada segundo; el [plugin de Stream Deck](stream-deck-plugin/README.md) lo hace. Responde un `HubStatus` (en `shared/types.ts`):

```json
{
  "at": 1797252289458,
  "machines": [
    {
      "id": "dev-box", "name": "Dev box", "status": "ok",
      "panes": [
        { "host": "dev-box", "hostName": "Dev box", "space": "shop", "spaceNum": 1,
          "window": "@3", "windowIndex": 3, "windowName": "api", "pane": "%12", "paneIndex": 0,
          "agent": "claude", "palette": 7, "state": "question", "since": 1797252280000, "link": "#/h/dev-box/w/3/p/12" }
      ],
      "load": { "cpu": 37, "mem": 75, "temp": 62, "disk": 90 },
      "link": "#/h/dev-box/w/3",
      "folders": [{ "name": "shop", "path": "~/shop" }, { "name": "work", "path": "~/work", "subfolders": true }]
    },
    { "id": "mac", "name": "Mac", "status": "error", "error": "…", "panes": [], "folders": [] }
  ],
  "counts": { "question": 1, "attention": 0, "done": 0, "busy": 0 },
  "tasks": { "inbox": 2, "doing": 1 },
  "accounts": [
    { "id": "…", "agent": "claude", "alias": "work", "plan": "Max 5x",
      "fiveHour": { "pct": 52, "resetsAt": 1797260000 }, "sevenDay": { "pct": 30, "resetsAt": 1797600000 } },
    { "id": "agy:…", "agent": "agy", "alias": "personal", "plan": "Google AI Pro",
      "fiveHour": { "pct": 12, "resetsAt": 1797255000 }, "sevenDay": { "pct": 40, "resetsAt": 1797700000 } }
  ]
}
```

- `machines`: todas, en el orden del panel; `status` es `ok`, `connecting` o `error`. Solo una máquina conectada lista paneles. `link`, en una máquina conectada, abre la primera ventana de su primer espacio, en el orden del panel. `folders` son sus carpetas de «Nuevo espacio», conectada o no; `subfolders` marca una carpeta con subcarpetas.
- `panes`: los paneles con un agente (Claude Code, Antigravity o Copilot CLI) que preguntan (`question`), piden atención (`attention`), han terminado sin verse (`done`) o trabajan (`busy`), primero los más urgentes y, entre los igual de urgentes, en el orden de la lista del panel. `spaceNum` es el número del espacio en el tmux de su máquina, no el que enseña la lista. `agent` es el agente del panel (`claude`, `agy` o `copilot`), el de la mascota que dibuja el panel. `palette` es el número de la paleta de colores (del 1 al 20) que el espacio eligió para sus mascotas en «Colores de las mascotas» de su menú; 1, la original, si no eligió ninguna. `since`, cuando se sabe, es desde cuándo tiene ese estado. `link` se añade a la dirección del panel para abrir ese panel.
- `counts`: cuántos paneles hay en cada estado, de todas las máquinas juntas.
- `tasks`: las tareas del tablero «Agentes» en cola (`inbox`) y en marcha (`doing`), sea cual sea la columna en la que salen; en marcha cuentan también las ventanas con un agente que no lanzó ninguna tarea.
- `load`: la carga de una máquina conectada, como la enseña el panel bajo su nombre, en números enteros: CPU, memoria y disco principal en %, y temperatura en °C. Falta cada valor que el panel oculta (⚙️ **Ajustes › Apariencia**) o que la máquina no da, y falta entera si el panel no enseña ninguno.
- `accounts`: las cuentas del servidor central, primero las de Claude y después las de Gemini (Antigravity), por alias; `agent` es su agente (`claude` o `agy`). Cada una lleva su uso de las 5 h (`fiveHour`) y el semanal (`sevenDay`) en % entero, el mismo que enseña la franja de límites (0 si ya se reinició), y cuándo se reinicia cada uno (`resetsAt`, segundos desde 1970; 0 si no se sabe). En una cuenta de Gemini son sus cuotas de Gemini de 5 h y semanal, no las de Claude y GPT. Falta el límite que no se conoce. No lleva el email de la cuenta: el `id` de una cuenta de Gemini es `agy:` y un resumen de su email.

### Tareas desde un correo

Un cliente de correo que corre en tu servidor puede ofrecer «Abrir en twb» en cada correo, también desde el móvil, llamando a la API de la extensión desde su backend con un token de acceso de lectura y escritura:

1. `GET /api/ext/targets` da las máquinas y sus carpetas, para que elijas dónde; con `tempTasks: true`, también puedes mandar la tarea a una carpeta temporal (`target: { temp: true }`).
2. `POST /api/ext/tasks` con `origin: { kind: 'mail', account, messageId, title, url }`: la cuenta del correo (se guarda en minúsculas), su `Message-ID` (con o sin `<>`), su asunto y su dirección en el cliente (`http:` o `https:`). El prompt lo escribe el cliente (por ejemplo, «Revisa el correo <dirección>»); el resto de campos son los de una tarjeta o un issue.

Para elegir la carpeta, la máquina y el agente no hace falta escribir un formulario: el servidor central sirve en `/launch-dialog.html` el diálogo de twb, que el cliente enseña en un `iframe` y al que contesta con mensajes, sin darle el token. Lo explica [`docs/launch-dialog.md`](docs/launch-dialog.md) (en inglés), con un cliente de ejemplo.

Un correo tiene una sola tarea en cola o en marcha por cuenta: otra responde 409 «El correo ya tiene una tarea en …». Una cuenta, un `Message-ID` o una dirección que no se reconocen responden 400 «No se reconoce el correo», y sin asunto, 400 «Falta el asunto del correo». No hace falta cuenta de Trello ni de GitHub: al lanzarla, el servidor central no lee nada, pide renombrar la ventana con un resumen del asunto y, al terminar, no avisa a nadie. Lee el aviso de [Seguridad](#seguridad) antes de darle el token.

### API del tablero de tareas

La usa el panel, con su sesión, para la vista «Agentes» (las rutas que leen la ventana de un agente, escriben en ella o marcan sus turnos como leídos rechazan cualquier token); los cambios llegan a cada panel por el WebSocket (`{ t: 'tasks', tasks }`), y los límites y la pausa son `tasks` de los ajustes (`TaskSettings`).

| Ruta | Qué hace |
| --- | --- |
| `GET /api/tasks` | Las tareas del tablero (`BoardTask[]`). Las de `origin.kind` `session` son las ventanas con un agente que no lanzó ninguna tarea: solo las crea el servidor central, y no se pueden editar ni ejecutar. |
| `POST /api/tasks` | Una tarea nueva, como `POST /api/ext/tasks`. Admite además una escrita a mano, con `origin: { kind: 'own' }`: su título es la primera línea del prompt. `/api/ext/tasks` la rechaza con un 400. |
| `GET /api/tasks/questions` | `TaskQuestionsResponse`: lo que pregunta el agente de cada tarea en marcha marcada como que espera una respuesta o un permiso, leído de su ventana, en `questions` por tarea y panel (`"<id de la tarea> <panel>"`, con una entrada por cada agente que pregunta en la ventana de una sesión): el texto, las opciones y si admite varias o un texto libre. `null` si la pantalla no se puede leer como una pregunta; si aún no se ha leído, no sale. Los que siguen marcados pero ya no preguntan nada van en `unasked` de su tarea (`GET /api/tasks`). |
| `POST /api/tasks/:id/answer` | `TaskAnswerRequest`: `{ pane, fingerprint, options?, text? }`. Contesta a esa pregunta en el panel `pane`, el de quien la hizo: con una opción o un texto, o con todas las marcadas si admite varias. Si la pregunta ya no es la misma, 409. |
| `POST /api/tasks/:id/answers` | `TaskAnswersRequest`: `{ pane, fingerprint, answers }`. Contesta a la vez a todas las preguntas que el agente hace juntas, con una respuesta por pregunta, en orden. El 409 dice en `page` (desde 0) de qué pregunta habla. |
| `POST /api/tasks/:id/seen` | «Marcar como leída»: cuenta como vistos los turnos terminados por los que espera la tarjeta. Responde `{ ok: true }` también si ya no queda ninguno; 409 si la máquina no responde y 502 si no se pudieron marcar. |
| `POST /api/tasks/:id/message` | `{ pane, text }`, hasta 10 000 caracteres: lo escribe en el cuadro de texto del agente del panel `pane` y lo envía. 409 si el agente está preguntando, si ya hay algo escrito en el cuadro, si la ventana está en modo copia o si no tiene un agente que pueda recibirlo; 502 si no se pudo escribir. |
| `PATCH /api/tasks/:id` | Otra máquina, carpeta (o `{ temp: true }`, la carpeta temporal), prompt o worktree para una tarea en cola: se borra su error y vuelve a esperar en su puesto. |
| `POST /api/tasks/:id/run` | «Ejecutar ya» en una tarea en cola, o «Reintentar» en una que falló: la lanza sin mirar los límites. |
| `POST /api/tasks/:id/move` | `{ to: 'done' \| 'doing' }`: de en marcha a hecha (la tarjeta pasa a la lista Done, el issue se cierra) o de vuelta a en marcha (sin tocar la tarjeta ni el issue). Una tarea que volvió sola, porque su agente siguió trabajando, tampoco los toca al terminar otra vez. De la cola solo se sale al lanzarse: 400. |
| `DELETE /api/tasks/:id` | Quita una tarea en cola o hecha, sin tocar su tarjeta ni su issue; una en marcha, o una hecha con su ventana abierta con un agente, responde 409. |
| `GET /api/github/repos` | Los repositorios de la cuenta de GitHub del panel, el último actualizado primero. |
| `GET /api/github/repos/:owner/:repo/issues` | Los issues abiertos de un repositorio, sin las pull requests, el último actualizado primero. |

Al lanzar una tarea, el servidor central abre una ventana nueva en el espacio de la carpeta, que se crea si no está abierto, y escribe `claude --permission-mode auto '<prompt>'` (o `--dangerously-skip-permissions`), con `--worktree '<worktree>'` si se pide, desde la rama de `origin` `base` si se da (sin ella, decide el hook `WorktreeCreate` de la máquina y, sin hook, parte de la base del proyecto); entonces el prompt es opcional. Cuando el servidor central crea él el worktree (máquina sin hook `WorktreeCreate`), escribe `cd '<carpeta del worktree>' && claude …` sin `--worktree`. Antes del prompt, separada por una línea en blanco, va la instrucción de renombrar la ventana (`tmux rename-window -t "$TMUX_PANE" '<resumen>'`) con un resumen del título de la tarjeta o del issue. Después mueve la tarjeta a Doing y la comenta, o asigna el issue al usuario del token de GitHub del panel y comenta en él «🤖 Lanzada con twb · ventana «…»»; lo que no se pudo hacer queda en `warnings` de la tarea. La tarea pasa a hecha cuando se cierra su ventana en el mismo servidor de tmux o con `move`. El `task-done` de un kit anterior ya no la termina: `/api/notify` responde `{ done: false }`. En `links`, cada tarea lleva las pull requests de su rama, y, si no viene de un issue ni de una tarjeta, el issue o la tarjeta del número con el que empieza la rama. El servidor central los busca cuando la rama es nueva, cuando su agente termina un turno y cada 2 minutos mientras haya un panel abierto. Usa el comando de la máquina si es `claude …`; si no, `claude`.

### API de mensajes entre agentes

La usa `host-kit/twb-agent.sh`, con `Authorization: Bearer <token de la máquina>`, en el puerto del panel y en el de `notifyListen`. La máquina es la del token; `from` es el panel que envía (`TMUX_PANE`), que tiene que ejecutar un agente.

| Ruta | Qué hace |
| --- | --- |
| `GET /api/agents` | `?from=%<panel>`: los paneles con un agente (Claude Code, Antigravity o Copilot CLI) de las máquinas conectadas, menos el propio, con el agente de cada uno, y en `machines` los espacios abiertos de cada máquina (`AgentList`). |
| `POST /api/agents/messages` | `AgentSendRequest`: `{ from, to, text }`. `to` es la dirección del panel (`'<máquina>:%<panel>'`) o `{ machine, session, window }`, los nombres del espacio y la ventana, esté abierta o no. El texto, hasta 8000 caracteres, sin caracteres de control salvo saltos de línea y tabuladores, y sin líneas que empiecen por `[twb]`, la marca de lo que escribe twb. Responde `AgentSendResult`: `id`, `status` (`pending` si espera tu decisión, `accepted` si lo deja pasar una regla), los dos extremos en `from` y `to` y, si la ventana no está abierta, `opens`: `new` si se abrirá por primera vez, `again` si se cerró. Una máquina que no existe o no está conectada, un panel que no existe, o un espacio que no está abierto ni es una carpeta añadida, 404; una ventana abierta sin ningún agente o con varios, varias carpetas de ese nombre, o 50 mensajes ya esperando tu decisión o a su destino, 409. |
| `POST /api/agents/messages/:id/reply` | `AgentReplyRequest`: `{ from, text }`. Responde al remitente del mensaje `id`, solo desde el panel al que se entregó (409 si no), y contesta como el envío. Si la ventana del remitente se cerró, se vuelve a abrir al aceptar la respuesta; si no hay dónde abrirla, 404. |
| `GET /api/agents/messages/:id` | En qué quedó un mensaje que envió esta máquina (`AgentStatusResult`): `pending`, `accepted`, `delivered`, `rejected`, `expired` o `failed`, con `reason`, y lo mismo que contesta el envío. |

Los botones de la notificación llaman a `POST /api/agent-messages/:id/decide` (`{ decision: 'accept' | 'reject' }`), con tu sesión; el panel decide por el WebSocket (`agentDecide`, con `always` para «Permitir siempre»). Los mensajes de los últimos 7 días, como mucho los 500 últimos que terminaron, se guardan en `agent-messages.json`, y las reglas, en `agent-rules.json`.

## Desarrollo

```sh
pnpm install
cp config.example.yaml config.yaml   # con allowWithoutTailscale: true y un host local: true
pnpm --filter web build && ./restart-dev.sh     # http://127.0.0.1:7681 (log en server-dev.log)
pnpm typecheck
pnpm --filter web exec playwright install --with-deps   # una vez: los navegadores de los tests de web
pnpm test
scripts/test-kit-update.sh   # «Actualizar el kit» de punta a punta, aislado (HOME, git y tmux temporales)
scripts/test-window-title.sh && scripts/test-spaces.sh && scripts/test-statusline.sh && scripts/test-native-host.sh   # el resto del kit
```

## Solución de problemas

| Síntoma | Causa probable |
| --- | --- |
| Una máquina sale «sin conexión» | Pasa el ratón (o toca) «sin conexión» para ver el error de ssh, y prueba `ssh` a mano desde el servidor central. Sus espacios dejan de mostrarse al minuto sin respuesta, porque ya no se sabe qué tiene abierto. |
| No llegan notificaciones | ⚙️ Ajustes › Notificaciones › Enviar prueba; mira si la campana de la cabecera está tachada (notificaciones silenciadas) o si estás dentro del horario de descanso (⚙️ Ajustes › Notificaciones); `host-kit/install.sh --check` en la máquina. Cada aviso deja en el log del servidor central una línea `[push]`: a cuántos dispositivos se envió o por qué no se envió. |
| 401 al abrir el panel | Con `auth.method: tailscale`, estás entrando sin `tailscale serve`. |
| «Código incorrecto» en la verificación en dos pasos | La hora del móvil o del servidor va desfasada más de 30 s. |
| `posix_spawnp failed` | Permisos del `spawn-helper` de node-pty: `node scripts/fix-node-pty.mjs`. |

## Licencia

[Apache 2.0](LICENSE) © 2026 Santiago Sánchez Sobrino. Puedes usar twb, modificarlo y distribuirlo, también con fines comerciales. Si lo distribuyes, con cambios o sin ellos, conserva la licencia y los avisos de [NOTICE](NOTICE), que nombran al autor y enlazan este repositorio, e indica qué ficheros has cambiado.

Lo que trae su propia licencia la conserva, junto a sus ficheros: las fuentes de [`web/public/fonts/`](web/public/fonts/) (SIL OFL 1.1) y `sdpi-components`, en el [plugin de Stream Deck](stream-deck-plugin/static/dev.twb.status.sdPlugin/ui/) (MIT).
