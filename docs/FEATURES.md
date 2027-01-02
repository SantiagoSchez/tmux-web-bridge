# Funcionalidades

Las funcionalidades del producto tal y como las ven sus usuarios y el equipo de producto. Cada sección sale de un requisito de las specs de OpenSpec de `openspec/specs/`, la redacta `/ka:update-features` y lleva su ancla justo después del título:

```markdown
### <título>
<!-- capability: <capability>; requirement: <requirement-slug> -->
```

`ka features-check` falla cuando un requisito no tiene sección o una sección apunta a un requisito que no existe. Las áreas de `features.nonFeatureAreas` (como el índice de abajo) no necesitan ancla.

## Índice

- [Vocabulario](#vocabulario): a qué llama twb «espacio», «agente» y «terminal» en el panel, en el kit y en lo que dice a los agentes.
- [Terminal](#terminal): enlaces en lo que escriben los agentes y Claude Code, también a ficheros, carpetas y las imágenes enviadas en Antigravity.
- [Worktrees](#worktrees): la rama de la que parte cada worktree nuevo y con qué rama se comparan sus cambios.
- [Borrado de worktrees](#borrado-de-worktrees): la opción de borrar el worktree de un agente o un terminal al cerrarlo, qué avisa el diálogo que se perdería, cómo lo borra el servidor central y cómo te enteras del resultado.
- [Pestañas del agente](#pestañas-del-agente): los ficheros, los diffs, «Ficheros cambiados» y el explorador abiertos como pestañas de cada agente, junto a su terminal.
- [Visor de ficheros](#visor-de-ficheros): lo que enseña la pestaña de un fichero (el texto resaltado, un HTML como página, vídeos y sonidos) y «Ficheros cambiados» como lista o como árbol.
- [Explorador de archivos](#explorador-de-archivos): recorrer las carpetas y los ficheros de una máquina con su vista previa, desde un enlace o los selectores de carpeta.
- [Edición de ficheros](#edición-de-ficheros): editar un fichero de texto en su pestaña, crear ficheros nuevos y mandarlos a la papelera de su máquina.
- [Límites de uso](#límites-de-uso): de dónde salen los límites de cada cuenta en la franja del panel, agrupadas por agente, los cuatro límites de una cuenta de Gemini con su previsión, y el consumo del mes de una cuenta de GitHub Copilot con sus detalles.
- [Scratchpads](#scratchpads): las notas para decirle después a Claude y cómo se pegan en un panel.
- [Archivos del proyecto](#archivos-del-proyecto): las pestañas «Notas» y «Archivos» de la columna derecha y el árbol de las carpetas y los ficheros del proyecto del agente abierto.
- [Atajos](#atajos): los atajos de teclado del panel y la sección de Ajustes que los cambia.
- [Búsqueda](#búsqueda): las pestañas «Abiertos», «Acciones», «Ficheros» y «Ramas» de la búsqueda del panel, cómo se abre con el teclado y sin él, y qué hace elegir cada resultado.
- [Notificaciones](#notificaciones): cuándo te avisa el panel de una pregunta o de un turno terminado, de Claude Code, de Antigravity o de Copilot CLI, qué hacen los botones del aviso, y cuándo se calla porque ya lo estás viendo o porque lo has silenciado.
- [Actividad](#actividad): cómo junta «Actividad» en una sola fila los eventos iguales y seguidos, qué enseña esa fila y cómo se despliega.
- [Foco del terminal](#foco-del-terminal): cuándo el terminal recibe el teclado sin que tengas que hacer clic en él.
- [Toques en el terminal](#toques-en-el-terminal): qué hace un toque en el terminal desde el móvil: clic en el panel, enlaces, mover el cursor y toques seguidos.
- [Desplazamiento lateral del terminal](#desplazamiento-lateral-del-terminal): cómo se leen enteros una tabla o un bloque de código más anchos que el terminal, deslizando el dedo de lado en el móvil o con el trackpad y la rueda en el ordenador.
- [Cuentas de Claude](#cuentas-de-claude): dónde escribe el cambio de cuenta en cada máquina, cómo se guarda cada login en su cuenta, y cómo se ven y se añaden las sesiones libres y las cuentas nuevas.
- [Cuentas de Gemini](#cuentas-de-gemini): las cuentas de Google de Antigravity, cómo se añaden con el login de `agy`, cómo se cambia una máquina dejándote a ti el reinicio de sus `agy`, cómo se leen sus límites, el aviso al pasar un umbral y cómo se quita una.
- [Consumo de GitHub Copilot](#consumo-de-github-copilot): cómo se lee el consumo del mes de las cuentas de GitHub que usa GitHub Copilot CLI en tus máquinas, de qué cuenta es cada lectura, qué pasa si falla y cuándo avisa de que se acaban los créditos o el presupuesto.
- [Pegar en el terminal](#pegar-en-el-terminal): qué hace la tecla de pegar del ordenador con un texto o una imagen.
- [Detalles al pasar el ratón](#detalles-al-pasar-el-ratón): los datos completos de un agente, un terminal o un espacio que la lista corta con «…».
- [Tablero «Agentes»](#tablero-agentes): el modo «Agentes», un tablero con cinco columnas («En cola», «En reposo», «Trabajando», «Te esperan» y «Hechas») para las tarjetas de Trello, los issues de GitHub, los correos y las tareas escritas a mano que se encargan a los agentes, y para los agentes que abres tú, con la mascota y el estado de cada uno, el orden de cada columna, el menú «⋯» de cada tarjeta, el detalle de cada tarea con su terminal y su fondo de estrellas.
- [Saltos en el tablero](#saltos-en-el-tablero): cómo salta la mascota de una tarea a su columna nueva o al salir de su equipo, el rastro que deja, qué se ve en el móvil, cuándo espera una tarjeta y cuántas saltan a la vez.
- [Respuestas desde el tablero](#respuestas-desde-el-tablero): cómo contestas a las preguntas y los permisos del agente de una tarea, y cómo le escribes, sin abrirlo, y cuándo el servidor central no teclea nada.
- [Mensajes en el tablero](#mensajes-en-el-tablero): cómo se ven en el tablero los mensajes que se envían los agentes: el que quiere escribir a otro y te espera, cómo lo decides desde su tarjeta, el sobre que vuela hasta quien lo recibe, el último mensaje de cada uno y la conversación entera de dos agentes.
- [Agentes en el tablero](#agentes-en-el-tablero): la tarjeta de cada agente que no ha lanzado el tablero, qué enseña si hay más en sus otros paneles, cuándo pasa a Done y cuándo vuelve sola a Doing.
- [Enlaces de las tareas](#enlaces-de-las-tareas): los enlaces de cada tarjeta a su issue, su tarjeta de Trello, su correo y sus pull requests, de dónde sale cada uno y qué pasa si no se puede leer.
- [Cola de tareas](#cola-de-tareas): cómo lanza el servidor central el Inbox por su cuenta, con el límite de cada máquina, el puesto de cada tarea en la cola, las tareas en curso que se ven al elegir una máquina y cuándo pasa una tarea a Done.
- [Explorador de tareas](#explorador-de-tareas): cómo se abre desde «Nueva tarea», los tableros y repositorios de las cuentas del panel, sus tarjetas e issues (también enteros, con comentarios, adjuntos y checklists), lo que guarda cada dispositivo y cómo se vuelve a leer, y el formulario que convierte uno en una tarea.
- [Tareas desde tarjetas de Trello](#tareas-desde-tarjetas-de-trello): el nombre que se pone el agente de la tarea de una tarjeta, y cómo sigue la tarjeta a su tarea hasta Done.
- [Tareas desde issues de GitHub](#tareas-desde-issues-de-github): la cuenta de GitHub del panel, el prompt, los nombres y el renombrado del agente de la tarea de un issue, y lo que el panel hace en el issue al lanzarla y al terminarla.
- [Tareas desde correos](#tareas-desde-correos): las tareas que un cliente de correo añade al tablero con un token de acceso, qué correos acepta el servidor central, una sola tarea abierta por correo y cuenta, y cómo se lanzan y se cierran sin leer ni tocar el correo.
- [Diálogo de la extensión de Trello](#diálogo-de-la-extensión-de-trello): por qué lo que escribes en el diálogo de la extensión no dispara los atajos de Trello.
- [Extensión de twb](#extensión-de-twb): la extensión de Chrome que añade tareas al tablero desde Trello y GitHub, dónde pone sus botones, qué recuerda y cómo llega a cada máquina.
- [Diálogo para otros programas](#diálogo-para-otros-programas): el diálogo de añadir una tarea que el servidor central ofrece a la extensión, a un cliente de correo o a un programa tuyo, qué le da y qué recibe cada programa, cómo se comporta sobre una página ajena y cómo elige solo un destino.
- [Tokens de acceso](#tokens-de-acceso): los tokens con nombre con los que la extensión, un cliente de correo o un widget hablan con el servidor central, de solo lectura o de lectura y escritura, qué abre cada uno, cuándo se usó, cómo se revoca y qué pasa con los tokens de versiones anteriores.
- [Ruta de estado](#ruta-de-estado): la dirección de solo lectura que dice a un programa de fuera del panel (una botonera, un widget, un atajo) qué agente te espera en cada máquina, la carga de cada máquina y los límites de cada cuenta, y el token de acceso que la abre.
- [Mensajes programados](#mensajes-programados): prompts que el servidor central lanza una sola vez, a la hora elegida, para gastar el límite que sobra.
- [Cambio automático de cuenta](#cambio-automático-de-cuenta): cuándo y a qué cuenta pasa el servidor central una máquina que se acerca al límite de 5 horas o al semanal, y cómo lo avisa.
- [Vistas de la barra](#vistas-de-la-barra): los cuatro botones de la barra de la lista («Agentes», la lupa de la búsqueda, la campana y «Más»), el menú «Más» con «Cuadrícula», «Actividad», «Conexiones» y «Ajustes», el punto que avisa de otro dispositivo conectado, y el color y el recuadro de cada botón al pasar el ratón.
- [Cambios de OpenSpec](#cambios-de-openspec): cómo va cada cambio activo del repositorio de un agente (tareas hechas, PR, ronda de revisión y bloqueantes), cómo abrir su grafo y su propuesta, y el interruptor de Ajustes que lo apaga.
- [Grafo de un cambio](#grafo-de-un-cambio): los cambios de OpenSpec del worktree de un agente, activos y archivados, en su pestaña «Cambios», cada uno con su plan, sus grupos de tareas, sus rondas de revisión, las marcas del presupuesto y sus hallazgos, los detalles de cada uno, el zoom, la rueda, el pellizco y el arrastre.
- [Botón de dictado](#botón-de-dictado): qué muestra el botón 🎤 mientras grabas un dictado y mientras se transcribe.
- [Dictado](#dictado): cómo empiezan y acaban los dictados con el botón 🎤 y con su atajo, y cuándo se envía el texto con Enter.
- [Dictado del prompt](#dictado-del-prompt): el 🎤 de los formularios que lanzan un agente y del diálogo para otros programas, dónde entra lo que dices, qué ajustes usa, cómo se descarta y con qué permiso dicta el diálogo.
- [Lista de espacios](#lista-de-espacios): los espacios de todas las máquinas en una sola lista, con su número y una etiqueta que dice su máquina, los agentes de un orquestador bajo su fila, los botones de la cabecera y el aviso de una máquina sin conexión.
- [Orden de la lista](#orden-de-la-lista): cómo se reordenan las máquinas, los espacios y los agentes de la lista, arrastrándolos o desde sus menús, cómo guarda el servidor central un solo orden para los espacios de todas las máquinas y cómo numera cada máquina los suyos.
- [Espacios con un solo agente](#espacios-con-un-solo-agente): qué nombre lleva delante un espacio con un solo agente o terminal (el de este, salvo si lo pone tmux) en la lista, la cabecera, el menú y la paleta, y dónde va el otro.
- [Persistencia de los espacios](#persistencia-de-los-espacios): cuánto duran los espacios de una máquina y su servidor de tmux, cuáles vuelven al reiniciarla y cuáles no, y cómo queda tmux al quitar el kit.
- [Terminal de cada espacio](#terminal-de-cada-espacio): por qué el terminal del panel enseña siempre los agentes y los terminales del espacio que abres, qué pasa con dos espacios que ya estaban mezclados, cómo se separan sin cerrar nada y qué ves cuando un terminal no se puede abrir.
- [Entorno de tmux](#entorno-de-tmux): cómo consigue el servidor central que las tildes lleguen bien a los paneles y que `git` encuentre en ellos el agente SSH de macOS, y qué ajustes tuyos no toca.
- [Kit de las máquinas](#kit-de-las-máquinas): dónde busca el servidor central el kit instalado en cada máquina y de cuál es la versión que enseña el panel, también con un socket de tmux propio.
- [Botones sobre el terminal](#botones-sobre-el-terminal): dónde flotan los botones 📎 y 🎤, en qué paneles salen y por qué ya no están en la barra de teclas.
- [Carga de las máquinas](#carga-de-las-máquinas): el uso de CPU, de memoria y la temperatura bajo el nombre de cada máquina, y su detalle con los procesos que más consumen; desde los ajustes se apaga o se lee más o menos a menudo.
- [Bloque «Máquinas»](#bloque-máquinas): el bloque plegable al pie de la lista, con una fila por máquina: su nombre, la línea con su carga o su conexión y su menú «⋯».
- [Diálogo de «Nuevo espacio»](#diálogo-de-nuevo-espacio): las carpetas de todas las máquinas conectadas en «Nuevo espacio», cómo se elige la máquina, dónde están las formas de abrir de ese diálogo y de «Nuevo agente», el acceso a Ajustes › Carpetas y cómo se quita una carpeta de la lista desde el diálogo.
- [Carpetas temporales](#carpetas-temporales): dónde crea twb las carpetas para usar y tirar de «Temporal» y de las tareas en una carpeta temporal, cuándo las borra y por qué Claude Code, Antigravity y Copilot CLI arrancan en ellas sin preguntar si te fías de la carpeta.
- [Carpeta del panel](#carpeta-del-panel): de qué carpeta saca el panel el worktree, la rama, los cambios y los detalles de un agente con Claude Code, también cuando se lanzó desde un shell sin control de trabajos.
- [Columnas laterales](#columnas-laterales): cómo se cambia el ancho de la lista y de los scratchpads en una pantalla ancha, arrastrando su borde o con el teclado, y qué guarda cada dispositivo.
- [Barras de scroll](#barras-de-scroll): cómo se ven las barras de scroll del panel en cada tema y en cada tipo de dispositivo.
- [Pintado del terminal](#pintado-del-terminal): el terminal se pinta con la tarjeta gráfica cuando el navegador lo permite, qué pasa si se la quita y por qué cambiar de espacio no la agota.
- [Desplegables del panel](#desplegables-del-panel): la lista propia que abren los desplegables con el ratón, con su buscador, sus grupos y su teclado, y la hoja que abren en las pantallas táctiles.
- [Versión del servidor central](#versión-del-servidor-central): la rama que ejecuta el servidor central, al pie de la lista lateral, cuando no viene de una release, y el commit que dice ejecutar a quien lo despliega.
- [Versión del panel](#versión-del-panel): cómo se mantiene cada dispositivo, también la app instalada en el móvil, en la versión del panel que sirve el servidor central, y cuándo se recarga solo sin hacerte perder nada.
- [Título de los agentes](#título-de-los-agentes): el título que Claude Code, Antigravity o Copilot CLI se ponen con el primer mensaje de una conversación nueva, qué nombres no se tocan, cómo se hace tuyo y el interruptor que lo apaga.
- [Ajustes](#ajustes): cómo se abren los ajustes en el móvil y en el ordenador, sus secciones por temas, qué ajuste está en cada una y qué vale para este dispositivo o para todos.
- [Plugin de Stream Deck](#plugin-de-stream-deck): las teclas que enseñan qué agente te espera, con su mascota, las tareas, los límites de una cuenta y la carga de una máquina, qué abren al pulsarlas y cómo se configuran y se publican.
- [Abrir la app desde fuera](#abrir-la-app-desde-fuera): cómo un enlace de fuera llega a la ventana abierta de la app instalada, y qué hace su icono.
- [Mensajes entre agentes](#mensajes-entre-agentes): cómo un agente (Claude Code, Antigravity o Copilot CLI) escribe a otro de la misma máquina o de otra, quién lo manda, cómo decides tú cada entrega o permites siempre a dos espacios, cuándo se entrega, qué agentes abre twb para entregarlo y qué pasa si no se puede.
- [Familias de agentes](#familias-de-agentes): qué agente abrió a cada uno, cómo lleva la tarjeta de un orquestador a su equipo dentro, cuándo sale de él un agente que te espera, cómo se pliega y cómo se ve solo una familia, el permiso con el que un orquestador abre su equipo sin preguntarte, y a quién se avisa cuando uno de sus agentes termina.
- [Lanzamientos entre agentes](#lanzamientos-entre-agentes): cómo lanza un agente a otro en cualquiera de tus máquinas, en qué carpetas, qué máquina elige twb, cómo lo decides tú, qué pasa con el lanzamiento en la cola y cómo pedir a un agente que reparta el trabajo.
- [Agentes de los paneles](#agentes-de-los-paneles): qué agente corre en cada panel (Claude Code, Antigravity o Copilot CLI) y qué cambia según cuál sea, el estado de un agente en espera, sus órdenes y sus cuentas, cómo se reanuda cada uno, y cómo pasan sus datos al actualizar el kit de una máquina o volver al anterior.
- [Mascotas de los agentes](#mascotas-de-los-agentes): cómo dibuja el panel el estado de cada agente, panel y espacio con su mascota, sus posturas y su animación, el icono de los terminales, el número de cada agente en una esquina de la lista lateral, dónde siguen los emojis, cómo apagarlas en un dispositivo y la paleta de colores de las mascotas de cada espacio.
- [Agente de cada lanzamiento](#agente-de-cada-lanzamiento): dónde se elige si un lanzamiento arranca Claude Code, Antigravity o Copilot CLI, qué agente propone el panel según la carpeta y la máquina, y qué agente conservan las tareas, las automatizaciones y los mensajes programados.
- [Sitio de cada lanzamiento](#sitio-de-cada-lanzamiento): cómo se elige la carpeta y después la máquina al encargar una tarea, una automatización o un mensaje programado, también desde la extensión, qué máquina se propone según su carga, qué se recuerda y qué carpetas faltan en la lista.
- [Arranque de los agentes](#arranque-de-los-agentes): cómo llega entero a su agente el texto de un lanzamiento, qué queda de él en la máquina, cuándo se da por hecho o por fallido, qué pasa si el servidor central se para a medias y cuándo se salta una automatización porque su agente anterior sigue trabajando.

## Vocabulario

### Espacios, agentes y terminales
<!-- capability: vocabulary; requirement: the-panel-calls-a-tmux-window-by-what-runs-in-it -->

Todos los textos de twb llaman a las cosas de tmux con las mismas palabras: una sesión de tmux es un «espacio», y una ventana de tmux, un «agente» si en alguno de sus paneles hay uno o un «terminal» si no hay ninguno. Los nombres de las acciones, las confirmaciones y lo que leen los lectores de pantalla dependen de lo que se ejecuta en ese momento: cuando un agente termina y deja su shell, su menú pasa a ofrecer «Cerrar terminal». Donde un texto habla de todos en general, sin nombrar ninguno, dice solo «agente», como «Elige un agente a la izquierda».

| Qué hay abierto | Qué ofrece su menú | Qué pregunta al cerrarlo |
|---|---|---|
| Claude Code, con el nombre «tests» | «Renombrar agente», «Recargar agente» y «Cerrar agente» | «¿Cerrar el agente «tests»?» |
| Solo un shell, con el nombre «logs» | «Renombrar terminal», «Recargar terminal» y «Cerrar terminal» | «¿Cerrar el terminal «logs»?» |
| Un agente en un panel y un shell en otro | «Cerrar agente»; para cerrar solo uno de los dos, «Cerrar panel» | |

Una ventana del navegador, un diálogo, la ventana de un límite de uso o una sesión iniciada en una cuenta conservan su nombre de siempre.

### Cuántos agentes y cuántos terminales
<!-- capability: vocabulary; requirement: counts-tell-agents-from-terminals -->

Donde el panel dice cuánto hay abierto en un espacio o en una máquina, cuenta por separado los agentes y los terminales, y no nombra lo que no hay. Al cerrar un espacio con dos agentes y un shell, la confirmación dice que se cerrarán sus «2 agentes y 1 terminal»; con un solo agente, dice «1 agente». Una cifra sin palabra, como la de un espacio plegado, los cuenta todos juntos.

### Las mismas palabras para los agentes
<!-- capability: vocabulary; requirement: agents-read-the-same-words-in-english -->

Lo que twb dice a los agentes, en inglés, usa las mismas palabras: `space` para un espacio, `agent` para un agente, con el nombre que ves en la lista, y `terminal` para un terminal sin agente. Así, si le dices a uno «escribe al agente tests del espacio api», encuentra esos mismos nombres en los avisos marcados con `[twb]`, en los errores de un mensaje o de un lanzamiento, y en la ayuda, las respuestas y las skills del kit. Por ejemplo, si escribe a «logs», que solo ejecuta un shell, el error dice que es un terminal y que no ejecuta ningún agente.

Los textos que hablan del propio tmux, como la instrucción de renombrar una ventana de tmux, conservan las palabras de tmux.

### Versiones distintas que se siguen entendiendo
<!-- capability: vocabulary; requirement: the-words-change-and-the-exchanged-fields-do-not -->

Solo cambian las palabras que se leen, no los datos que se mandan entre sí el servidor central, el panel, el kit, la extensión y el plugin de Stream Deck, ni los que guardan. Por eso cada uno se puede actualizar por su cuenta: un agente de una máquina con un kit anterior sigue escribiendo a otro por su nombre, y un kit más nuevo que el servidor central lee sus respuestas y las enseña con las palabras nuevas.

## Terminal

### Enlaces a pull requests, issues y pipelines
<!-- capability: terminal-links; requirement: repository-references-open-their-page -->

Cuando un agente escribe «PR #123», «Issue #42» o «pipeline #1987» en el terminal del panel, el texto se subraya y abre la página correspondiente del repositorio del proyecto en una pestaña nueva, con un clic o con un toque en el móvil. Funciona con GitHub y con Bitbucket. Da igual si la palabra va en mayúsculas o minúsculas, pero tiene que ir suelta: «SPR #12» o «PR#12» no se enlazan. Los pipelines solo se enlazan en Bitbucket, porque en GitHub Actions el número no basta para formar la dirección.

### De qué repositorio sale cada enlace
<!-- capability: terminal-links; requirement: the-pane-project-s-ka-json-decides-the-repository -->

El panel toma el repositorio de la configuración del harness del proyecto en el que está el panel, `.claude/ka.json`. Si el proyecto no la tiene, o no indica repositorio, usa el remoto `origin` de la carpeta. El nombre antiguo de esa configuración, `.claude/koalarnes.json`, ya no se lee: un proyecto que solo lo tenga toma el repositorio de `origin` hasta que `ka sync` mueva el fichero. Una referencia que no se puede resolver, como una carpeta fuera de git o un remoto que no es de GitHub ni de Bitbucket, se queda como texto normal, sin subrayar. Con varios paneles, cada enlace usa el proyecto del panel en el que está escrito, no el del panel seleccionado.

### Enlaces a tarjetas de Trello
<!-- capability: terminal-links; requirement: trello-references-open-the-card-of-the-ka-json-board -->

«Trello #470» abre la tarjeta número 470 del tablero que indica la configuración del harness del proyecto, `.claude/ka.json`. El panel busca la tarjeta con la cuenta de Ajustes › Trello. Si el proyecto no indica tablero, el texto no se subraya; tampoco cuando el tablero solo está en `.claude/koalarnes.json`, el nombre antiguo de la configuración. Si la tarjeta no existe, o falta la cuenta de Trello o Trello la rechaza, la pestaña se cierra y el panel avisa del motivo; en el segundo caso, remite a Ajustes › Trello. Si el navegador bloquea la pestaña nueva, el panel también lo avisa.

### Rutas de fichero con varios paneles
<!-- capability: terminal-links; requirement: file-paths-open-from-the-pane-they-are-written-in -->

Una ruta de fichero relativa del terminal se busca primero en la carpeta del panel en el que está escrita, tanto para abrirla en el visor como para previsualizarla con el ratón; después, en las carpetas de los demás paneles. Con varios paneles, una ruta relativa como «docs/notes.md» del panel no seleccionado abre el fichero de ese panel, no el del seleccionado.

### El tamaño del terminal, al momento
<!-- capability: terminal-links; requirement: the-hub-reads-a-window-s-new-size-right-away -->

Cuando un terminal del panel cambia de tamaño, pasa a otro agente o se conecta, el servidor central vuelve a leer tmux en esa máquina al momento, sin esperar a su siguiente lectura periódica, y el panel conoce el tamaño nuevo tras una sola consulta. Lo necesita para saber en qué panel está escrito un enlace cuando hay varios: al abrir en el móvil un agente con varios paneles que venía con el tamaño de un ordenador y tocar enseguida una ruta del panel no seleccionado, se abre el fichero de ese panel. Si la lectura se pide mientras otra está en marcha, se hace una nueva al terminar esa, para que el resultado ya recoja el cambio.

### Imágenes pegadas en Claude Code
<!-- capability: terminal-links; requirement: image-placeholders-open-the-pasted-image -->

Claude Code muestra cada imagen adjunta como «[Image #1]». En el panel ese texto abre la imagen en el visor de ficheros, tanto si el mensaje ya se ha enviado como si aún se está escribiendo. Con ratón, basta con dejarlo encima para ver una vista previa, igual que con las rutas de fichero. Si Claude Code reutiliza un número en la misma sesión, se abre la imagen más reciente. Con varios paneles, abre la imagen de la sesión de Claude Code del panel donde aparece el texto. Cuando la imagen ya no está (por ejemplo, porque la máquina ha vaciado su carpeta temporal) o el panel no ejecuta Claude Code con el kit, el panel avisa de que no la encuentra.

### Imágenes enviadas en Antigravity
<!-- capability: terminal-links; requirement: agy-s-image-lines-open-the-images-they-stand-for -->

En un panel con `agy`, cada línea `📎 N image(s) (T)` de un mensaje enviado es un enlace a sus imágenes: las del último mensaje tuyo de la conversación con ese número de imágenes y ese tamaño total. Tocarla abre cada imagen en el visor de ficheros del panel; con ratón, basta con dejarlo encima para ver una vista previa de la primera. Si dos mensajes coinciden en número y tamaño, se abren las del más reciente. El servidor central solo entrega ficheros que la conversación guardó como subidas. Si ningún mensaje coincide, por ejemplo con una línea vieja que sigue en pantalla, el panel avisa de que no encuentra esas imágenes y no abre nada. En un panel de Claude Code, ese mismo texto no es un enlace.

### Enlaces a ficheros y carpetas
<!-- capability: terminal-links; requirement: hyperlinks-to-files-open-in-the-file-viewer -->

Un programa puede escribir en el terminal un enlace cuyo texto no es su destino, como el `INDICE.md` que Claude Code escribe con un enlace Markdown a la ruta completa. Cuando el destino es un fichero de la máquina (`file://`, `/…`, `~/…` o una ruta relativa), tocarlo abre el visor de ficheros del panel en vez de una pestaña. Una ruta relativa se busca como las demás rutas de fichero: primero en la carpeta del panel donde está escrita. Si el destino es una carpeta, abre el explorador de archivos en ella. Un enlace que se parte en dos filas, como el de una celda de tabla, abre su destino desde cualquiera de las dos. Si el destino apunta a un apartado del fichero (`README.md#instalacion`), se abre el fichero. Los enlaces `http` y `https` siguen abriendo una pestaña nueva, y cualquier otro tipo de destino, como `javascript:`, no abre nada ni ejecuta nada.

### Rutas de carpeta
<!-- capability: terminal-links; requirement: folder-paths-are-links -->

Una ruta que acaba en `/` se subraya como enlace a esa carpeta: absoluta (`/var/log/`), bajo la carpeta personal (`~/Downloads/tests/render-crf20/`) o relativa (`fotogramas/`). Puede ir seguida de `:` o de un signo de puntuación, que se quedan fuera del enlace. Una ruta cortada por el borde del terminal es un único enlace, y tocar cualquiera de los dos trozos abre la carpeta entera. `/` o `~/` solos, como en `cd /`, no se enlazan, y una dirección web que acaba en `/` se abre como web.

### Claude Code escribe las rutas como enlaces
<!-- capability: terminal-links; requirement: claude-code-is-asked-for-paths-as-links -->

En una máquina con el kit, cada sesión de Claude Code que empieza, se reanuda o se compacta dentro de tmux recibe la instrucción de escribir cada ruta de fichero o de carpeta de sus respuestas en el terminal como enlace Markdown a la ruta absoluta. Así la ruta llega entera aunque el terminal corte la línea, y se abre con un toque. La instrucción aclara que no vale para lo que Claude escribe en ficheros, commits, pull requests, issues, comentarios o tarjetas, que siguen sus propias normas. Una sesión fuera de tmux no la recibe.

### Copilot CLI escribe las rutas como enlaces
<!-- capability: terminal-links; requirement: copilot-cli-is-asked-for-paths-as-links -->

En una máquina con el kit, cada sesión de Copilot CLI que empieza o se reanuda dentro de tmux recibe la misma instrucción que Claude Code: escribir los ficheros y las carpetas que nombra como enlaces con la ruta absoluta. En una sesión nueva, la tiene ya con tu primer mensaje.

## Worktrees

### Elegir la rama base de un worktree
<!-- capability: worktree-base; requirement: creating-a-worktree-asks-for-its-base-branch -->

Al crear un worktree, el panel pregunta de qué rama parte: en el paso «Nuevo worktree» de «Nuevo espacio» y de «Nuevo agente», en el formulario de la tarea del tablero «Agentes», en su «Nueva tarea» y en el diálogo de la extensión, cuando se marca «En un worktree nuevo», y en las automatizaciones que se ejecutan cada vez en un worktree nuevo. La lista tiene las ramas de `origin` del repositorio del destino, leídas en su máquina después de actualizarlas desde el remoto, y cambia si cambias de destino. Si el remoto no responde, enseña las ramas que la máquina ya conocía y avisa de que no ha podido actualizarlas. Si el repositorio no tiene ramas en el remoto, o la lista no se ha podido leer, lo dice, ofrece volver a leerla y deja lanzar en un worktree sin rama base. Si la carpeta no es un repositorio git, lo dice y no deja lanzar en un worktree.

### Qué rama propone primero
<!-- capability: worktree-base; requirement: the-base-branch-offered-first-is-the-last-one-used-else-the-project-s -->

La rama propuesta es la última que usaste: por tablero de Trello o por repositorio de GitHub, en la extensión y en el explorador del tablero «Agentes», cada uno con su propia memoria; y por carpeta en «Nuevo worktree» y en «Nueva tarea», que comparten la suya en cada dispositivo: si creas un worktree de una carpeta desde `feature/login`, «Nueva tarea» propone esa misma rama para esa carpeta. Si «Nueva tarea» no recuerda ninguna para la carpeta en la máquina elegida, toma la de esa carpeta en otra máquina: con `develop` recordada para «shop» en «linux-box», la propone también para «shop» en «mac», si su remoto la tiene.

Si no hay ninguna recordada, o la recordada ya no está en el remoto, propone la base del proyecto: `git.baseBranch` de la configuración del harness del repositorio (`.claude/ka.json`) o, si no indica ninguna, la rama por defecto del remoto. Un `git.baseBranch` que solo esté en esa configuración bajo su nombre antiguo no cuenta. Así, otro tablero empieza desde la base del proyecto aunque en el primero usaras `release/2.0`.

### La rama base guardada es de su carpeta
<!-- capability: worktree-base; requirement: an-edited-base-branch-belongs-to-its-folder -->

Al editar una tarea del Inbox, una automatización o un mensaje programado que va en un worktree nuevo, su rama base se conserva mientras no cambies de carpeta, aunque elijas otra de las máquinas que la tienen. También se conserva si las ramas no se pueden leer o si la rama ya no está en el remoto; en ese caso, el formulario lo dice: «release/1.9 (ya no está en origin)».

Si eliges otra carpeta, que puede ser de otro repositorio, la rama guardada solo sigue si el remoto de esa carpeta la tiene. Si no la tiene, el formulario propone la base del proyecto, y si sus ramas no se pueden leer, se guarda sin rama base. Al volver a la carpeta de antes, vuelve a salir la rama guardada.

### El worktree parte de la rama elegida
<!-- capability: worktree-base; requirement: the-worktree-starts-from-the-chosen-base -->

El worktree arranca en la rama elegida tal y como está en el remoto, y su rama se llama como el worktree (`feature/14-login`). Si la máquina tiene un hook de Claude Code que crea los worktrees, el servidor central crea antes la rama desde la elegida y el hook la reutiliza al crear y preparar el worktree a su manera. El hook se busca en los ajustes del proyecto y en los ajustes y plugins de la carpeta de Claude Code que usan los paneles de la máquina: la que define `CLAUDE_CONFIG_DIR` en el tmux de la máquina o, si no la define, `~/.claude`. Un hook que solo está en `~/.claude` no cuenta en una máquina cuyo tmux usa otra carpeta. Si la máquina no tiene hook, el servidor central crea el worktree en la carpeta del proyecto principal (también cuando el destino es otro worktree), copia los ficheros ignorados que seleccione `.worktreeinclude` y Claude Code arranca dentro. Sin rama base (por ejemplo, desde una extensión aún sin actualizar), el hook crea el worktree como antes y, sin hook, parte de la base del proyecto. Si el remoto no responde al lanzar, el worktree parte de la copia de la rama que ya tenía la máquina y se avisa.

### Automatizaciones con rama base
<!-- capability: worktree-base; requirement: an-automation-keeps-its-base-branch -->

Una automatización que se ejecuta en un worktree nuevo guarda su rama base y cada ejecución parte de ella. Si se guarda con «Base del proyecto», o es anterior a esta funcionalidad, cada ejecución se lanza sin rama base: si la máquina tiene un hook que crea los worktrees, decide él, y si no, parte de la base que tenga el proyecto en ese momento.

### Una rama que ya existe se reutiliza
<!-- capability: worktree-base; requirement: an-existing-branch-with-the-worktree-s-name-is-reused -->

Si el repositorio ya tiene una rama con el nombre del worktree, o la tiene el remoto aunque la máquina aún no la haya traído, el worktree usa esa rama tal cual (si la máquina no puede traerla, no se lanza nada y se avisa), sin aplicar la base elegida, y el panel o la extensión lo avisan después de lanzar. Si esa rama está abierta en otra carpeta, no se lanza nada y se avisa de dónde está, para que elijas otro nombre; si la carpeta de su worktree se borró a mano, el worktree se vuelve a crear. Si la rama base pedida no existe en el remoto, aunque la máquina aún guarde una copia antigua, no se lanza nada y se avisa de que esa rama no existe.

### Antigravity en un worktree nuevo
<!-- capability: worktree-base; requirement: antigravity-s-worktree-is-prepared-by-the-hub -->

Al lanzar Antigravity en un worktree nuevo, `agy` arranca dentro de ese worktree, que parte de la rama base elegida y tiene el mismo nombre de rama, el mismo sitio y la misma preparación que tendría con Claude Code en esa máquina. Si la máquina no tiene un hook que cree los worktrees, el servidor central crea el worktree como lo hace para Claude Code, bajo `.claude/worktrees/` del repositorio y con su rama (`fix-login`) partiendo de `origin/master`, y el shell entra con `cd` en su carpeta antes de ejecutar `agy`. Si ya hay una rama con el nombre del worktree, `agy` arranca en el worktree de esa rama, como lo haría Claude Code.

### El hook de worktrees, en el terminal de Antigravity
<!-- capability: worktree-base; requirement: the-worktree-hook-runs-in-antigravity-s-window -->

Si la máquina tiene un hook de Claude Code que crea los worktrees, también si viene de un plugin activado en sus ajustes, lanzar Antigravity en un worktree nuevo abre su terminal y ejecuta en él ese hook como lo ejecuta Claude Code (con el nombre del worktree y la carpeta del repositorio, y la carpeta del plugin cuando el hook es de uno), entra en la carpeta que imprime el hook y arranca `agy`. Con una rama base elegida, el servidor central crea antes la rama, por ejemplo `feature/14-login` desde `origin/release/2.0`, para que el hook la reutilice. Si el hook falla, el terminal enseña su error y se queda en el shell, sin arrancar `agy`, y el lanzamiento falla con un error que dice que el hook ha fallado y que lo mires en su terminal.

Con Claude Code, el terminal ejecuta `claude` con `--worktree <nombre>` y es Claude Code quien ejecuta el hook, no el servidor central.

### Copilot CLI en un worktree nuevo
<!-- capability: worktree-base; requirement: copilot-cli-s-worktree-is-prepared-by-the-hub -->

Al lanzar Copilot CLI en un worktree nuevo, `copilot` arranca dentro de ese worktree, igual que Antigravity: parte de la rama base elegida y tiene el mismo nombre de rama, el mismo sitio y la misma preparación que tendría con Claude Code en esa máquina. Sin un hook que cree los worktrees, el servidor central lo crea bajo `.claude/worktrees/` del repositorio, por ejemplo `fix-login` partiendo de `origin/master`, y el shell entra con `cd` en su carpeta antes de ejecutar la orden de Copilot CLI con el prompt.

Si el repositorio tiene un hook de worktrees, el terminal de la tarea lo ejecuta y `copilot` arranca en la carpeta que imprime. Si el hook falla, el terminal enseña su error, `copilot` no arranca y el lanzamiento falla.

### Con qué rama se comparan los cambios
<!-- capability: worktree-base; requirement: a-branch-s-changes-are-compared-with-the-branch-it-started-from -->

«Toda la rama», en «Ficheros cambiados», compara la rama del agente con la rama de la que salió, tal y como lo apuntó git al crearla en esa máquina. Un worktree creado desde `release/2.0` (por el panel, por el hook de Claude Code o a mano con `git checkout -b <rama> origin/release/2.0`) enseña solo sus propios cambios desde que salió de `origin/release/2.0`. Si salió de una rama local, compara con su copia en `origin` cuando existe y, si no, con la local. Usa la copia de las ramas que ya tiene la máquina, sin actualizarlas desde el remoto, y el subtítulo dice con cuál compara («desde origin/release/2.0»).

### Ramas sin nota de creación
<!-- capability: worktree-base; requirement: without-a-usable-creation-note-the-main-branch-is-used -->

Si git no apuntó de dónde salió la rama, o apuntó algo que no sirve para comparar, el panel compara con la rama principal, como antes: `origin/HEAD` o, si no, `origin/main`, `origin/master`, `main` o `master`. Pasa con una rama creada desde `HEAD` (también al crearla sin decir de qué rama sale, como `git checkout -b <rama>` a secas) o desde un commit, con una que salió de otra rama que ya no existe, cuando git ya no guarda la nota y cuando la rama se creó desde su propia copia en `origin`, como hace el panel al reutilizar una rama que ya estaba en el remoto. En la rama principal, «Ficheros cambiados» sigue abriéndose en «Sin commit».

### El contador +/− del agente
<!-- capability: worktree-base; requirement: the-counter-compares-with-the-branch-it-started-from -->

El botón **+12 −3** de la cabecera del agente cuenta las líneas y los ficheros cambiados desde que la rama salió de la rama de la que partió, con las mismas reglas que «Toda la rama», y su etiqueta la nombra («desde origin/release/2.0»). Elegir otra rama en «Ficheros cambiados» no lo cambia.

### Comparar con otra rama
<!-- capability: worktree-base; requirement: the-changes-modal-compares-with-the-branch-the-user-picks -->

En «Toda la rama», un desplegable debajo de las pestañas lista la rama de la que salió, seleccionada al abrir, y las demás ramas de `origin` que conoce la máquina. Al elegir otra, la lista enseña los ficheros cambiados desde que la rama se separó de esa rama de `origin`, y el diff de cada fichero compara con el mismo punto. También se llega desde la pestaña «Ramas» de la [búsqueda](#búsqueda): al elegir allí `master`, «Ficheros cambiados» se abre en «Toda la rama» con `master` ya seleccionada y el subtítulo «desde origin/master». Si la rama elegida ya no está en `origin` (por ejemplo, porque se borró al actualizar las ramas), o no tiene ningún commit en común con la del agente (como una rama huérfana `gh-pages`), el modal lo dice y deja elegir otra.

### La rama elegida dura lo que el modal
<!-- capability: worktree-base; requirement: the-picked-branch-lasts-while-the-modal-is-open -->

La rama elegida se mantiene mientras la pestaña de «Ficheros cambiados» siga abierta, también al pasar al diff de un fichero y volver, hasta que elijas otra en el desplegable o en la pestaña «Ramas» de la búsqueda. Si «Ficheros cambiados» ya estaba abierto, elegir una rama en la búsqueda lleva a esa misma pestaña, en «Toda la rama», sin abrir una segunda. Al cerrar la pestaña y abrir «Ficheros cambiados» otra vez desde el agente, vuelve a comparar con la rama de la que salió.

## Borrado de worktrees

### Borrar el worktree al cerrar su agente
<!-- capability: worktree-removal; requirement: closing-a-window-offers-to-delete-its-worktree -->

Al cerrar un agente o un terminal, o un espacio que solo tiene uno, el diálogo ofrece una casilla «Borrar también el worktree» por cada worktree en el que trabaja alguno de sus paneles, con el nombre del worktree y el de su rama. Sale sin marcar: si no la marcas, el agente se cierra y el worktree se queda. No hay casilla para la carpeta principal de un repositorio, para una carpeta fuera de git ni al cerrar un espacio con varios agentes o terminales. Mientras el panel lee los worktrees, o si no los puede leer, el agente se cierra como siempre.

### Qué se perdería
<!-- capability: worktree-removal; requirement: the-dialog-says-what-would-be-lost -->

Con cada casilla, el diálogo dice cuántos ficheros tienen cambios sin confirmar, cuántos están sin seguimiento y cuántos commits no están en ninguna rama de `origin` que conozca la máquina, sin actualizarlas desde el remoto. Un worktree limpio y con su rama entera en `origin` no lleva ningún aviso.

| Qué hay en el worktree | Sin hook en la máquina | Con un hook que borra los worktrees |
|---|---|---|
| Ficheros con cambios o sin seguimiento | Se pierden | El hook decide qué pasa con ellos |
| Commits que no están en `origin`, con rama | Se conservan en su rama | El hook decide qué pasa con ellos |
| Commits que no están en ninguna rama | Se pierden | El hook decide qué pasa con ellos |

### Por qué no se puede borrar
<!-- capability: worktree-removal; requirement: a-worktree-that-cannot-be-deleted-says-why -->

En lugar de la casilla, el diálogo da el motivo cuando:

- otro agente o terminal trabaja en el mismo worktree, y lo nombra: «web › tests»;
- el worktree está bloqueado, por ejemplo a mano con `git worktree lock`;
- la máquina tiene un hook `WorktreeRemove` que el servidor central no puede leer o ejecutar.

El bloqueo que deja Claude Code en los worktrees que crea no cuenta: esos sí ofrecen la casilla.

### El agente se cierra ya y el borrado va detrás
<!-- capability: worktree-removal; requirement: the-window-closes-at-once-and-the-hub-deletes-afterwards -->

Con la casilla marcada, el agente o el terminal se cierra al momento y el servidor central borra el worktree después, aunque cierres el panel. Se cierra pase lo que pase con el worktree. Antes de borrar, el servidor central vuelve a comprobarlo: solo borra un worktree en el que trabajaba lo que has cerrado y que no usa ningún otro agente ni terminal. Los borrados de un mismo repositorio van uno detrás de otro, también si cierras dos agentes seguidos; si, mientras un borrado espera su turno, abres otro agente en ese worktree, el worktree se queda y el aviso del fallo dice cuál lo usa.

### Solo se pierde lo que decía el diálogo
<!-- capability: worktree-removal; requirement: only-what-the-dialog-showed-is-lost -->

Si, desde que marcaste la casilla, el worktree tiene más ficheros con cambios, más ficheros sin seguimiento o más commits que no están en ninguna rama de los que decía el diálogo, no se borra. Pasa, por ejemplo, cuando ese Claude escribe un fichero justo antes de que confirmes. El agente se cierra igual, y el aviso del fallo dice cuántos hay de cada cosa. Vale también en una máquina con hook, que en ese caso no se ejecuta.

### Sin hook, lo borra git
<!-- capability: worktree-removal; requirement: without-a-hook-git-deletes-the-worktree -->

En una máquina sin hook `WorktreeRemove`, el servidor central borra la carpeta del worktree con git, y solo pierde cambios si el diálogo te avisó de ellos. La rama local se borra únicamente cuando todos sus commits están en `origin`; si no, se conserva y «Actividad» lo dice. Si Claude Code dejó el worktree bloqueado, espera unos segundos a que termine esa sesión y lo desbloquea; si la sesión sigue viva, porque corre fuera del agente cerrado, el worktree se queda y el aviso del fallo dice que una sesión de Claude Code aún lo usa.

### Con hook, lo borra el hook de la máquina
<!-- capability: worktree-removal; requirement: with-a-hook-the-machine-s-hook-deletes-the-worktree -->

Si el Claude Code de la máquina tiene hooks `WorktreeRemove` de tipo orden para ese repositorio, el servidor central los ejecuta como lo haría Claude Code, desde la carpeta principal del repositorio y cada uno con su límite de tiempo (10 minutos si no indica otro), y no borra nada con git ni toca la rama. Así, un hook que guarda los cambios antes de borrar sigue haciéndolo. El worktree cuenta como borrado cuando su carpeta ya no está, acabe como acabe el hook. Si la carpeta sigue ahí, el aviso del fallo dice con qué código terminó el hook y qué error escribió, o «tiempo agotado» si hubo que pararlo.

### El resultado, en «Actividad»
<!-- capability: worktree-removal; requirement: the-owner-learns-the-result -->

Cada borrado deja una entrada en «Actividad», en «Todo» y en «Tareas», con el worktree, su rama y si se borró o por qué no, por ejemplo con el principio del mensaje de git. Si falla, se envía además una notificación push, con las mismas reglas que las demás (ver [Notificaciones](#notificaciones)); si sale bien, ninguna.

### Un borrado a medias por un reinicio
<!-- capability: worktree-removal; requirement: a-deletion-cut-by-a-restart-is-reported -->

Si el servidor central se reinicia mientras borra un worktree, al volver lo cuenta como un fallo, en «Actividad» y con una notificación, que sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)): «El hub se reinició mientras borraba el worktree». No lo intenta otra vez ni vuelve a ejecutar el hook.

## Pestañas del agente

### La fila de pestañas de cada agente
<!-- capability: window-tabs; requirement: each-window-has-a-row-of-tabs -->

Un agente abierto enseña, entre su cabecera y su terminal, una fila de pestañas: primero «tmux», con el icono de un terminal y el nombre del agente al dejar el ratón encima, que enseña el terminal, y después una por cada fichero, diff, «Ficheros cambiados» o explorador abierto desde él, en el orden en que se abrieron, cada una con el icono de lo que tiene, su nombre y una ×. La fila solo sale cuando el agente tiene alguna pestaña además de la suya: al tocar `docs/plan.md` en el terminal de «shop» salen «tmux» y «plan.md», y el fichero se ve donde estaba el terminal. Tocar «tmux» vuelve al terminal tal como estaba, y «plan.md» sigue en la fila. Con el teclado, las flechas pasan de una pestaña a otra.

### Lo que se abre sale en una pestaña
<!-- capability: window-tabs; requirement: files-diffs-the-changed-files-and-the-explorer-open-as-tabs -->

Un fichero, el diff de un fichero, «Ficheros cambiados» o el explorador se abren en una pestaña nueva, detrás de las que ya hay, y se enseña, se abran desde donde se abran. Lo que ya tiene una pestaña del agente no se abre dos veces: el mismo fichero o el mismo diff vuelven a su pestaña, y cada agente tiene un solo «Ficheros cambiados» y un solo explorador, así que tocar otra carpeta en el terminal lleva el explorador que ya estaba abierto a esa carpeta. Un fichero abierto en una línea (`docs/plan.md:40`) se enseña en esa línea. Lo que se abre desde el menú de un agente en la lista, como la propuesta de un cambio de OpenSpec, abre también ese agente.

### Cada pestaña sigue como la dejaste
<!-- capability: window-tabs; requirement: a-tab-keeps-its-state -->

Al pasar a otra pestaña y volver, cada una está como la dejaste, sin «Cargando…» y sin volver a pedir nada a la máquina: «Ficheros cambiados» con sus ficheros, el texto del buscador, su modo, la rama elegida y el punto por el que ibas; un diff y un fichero, en el mismo punto; el explorador, en la misma carpeta, con el mismo filtro y el mismo fichero elegido con su vista previa. «Volver a mirar» sigue leyendo otra vez lo que enseña su pestaña, con lo que haya cambiado entretanto.

### Cerrar una pestaña
<!-- capability: window-tabs; requirement: closing-a-tab -->

La × de una pestaña la cierra, y en el ordenador también un clic con el botón central del ratón. Al cerrar la pestaña que se ve, se enseña la de su izquierda; cerrar otra no cambia la que se ve. La pestaña «tmux» no tiene × y no se cierra. Una pestaña con cambios sin guardar pregunta antes de cerrarse.

### Pasar de pestaña con el teclado
<!-- capability: window-tabs; requirement: the-keyboard-moves-between-a-window-s-tabs -->

Ctrl+Tab enseña la pestaña siguiente del agente abierto y Ctrl+Shift+Tab la anterior, tenga el foco el terminal o una pestaña, sin escribir nada en el terminal. Desde la última, Ctrl+Tab vuelve a «tmux», y desde «tmux», Ctrl+Shift+Tab va a la última. No hacen nada con un diálogo o una hoja abiertos, ni en un agente sin más pestañas que la suya. Los dos atajos se cambian en Ajustes › Atajos.

### El botón atrás cierra la pestaña y vuelve a donde se abrió
<!-- capability: window-tabs; requirement: the-phone-s-back-button-closes-the-tab-and-goes-back-to-where-it-was-opened -->

En el móvil, con una pestaña a la vista que no es «tmux», el botón atrás la cierra y enseña lo que había al abrirla: la pestaña desde la que se abrió, si sigue abierta; el árbol de «Archivos» o la lista de espacios, con su cajón abierto otra vez tal como estaba; o el terminal. Así, con «Ficheros cambiados» abierto desde la cabecera, el diff de `app.ts` abierto desde ahí y el fichero abierto desde el diff con «Ver el fichero», tres pulsaciones vuelven al diff, a «Ficheros cambiados» y al terminal. Si el explorador enseña la vista previa de un fichero, la primera pulsación cierra la vista previa. Con el terminal a la vista, el botón atrás hace lo de siempre.

### Al cambiar de página, atrás vuelve al terminal
<!-- capability: window-tabs; requirement: going-to-another-page-forgets-where-the-tabs-were-opened-from -->

Al ir a otra página del panel (otro agente, otro panel del mismo agente, la lista o la cuadrícula), las pestañas olvidan desde dónde se abrieron, y una pestaña abierta en otro agente desde la lista cuenta como abierta desde el terminal. Después, el botón atrás lleva la pestaña a la vista directamente al terminal (cerrándola, o dejándola en la fila si tiene cambios sin guardar), y las demás pestañas siguen en la fila: con el diff de `app.ts` abierto desde «Ficheros cambiados», ir a otro agente, volver y pulsar atrás cierra el diff y deja «Ficheros cambiados» en la fila.

### Atrás no cierra un fichero con cambios sin guardar
<!-- capability: window-tabs; requirement: a-tab-with-changes-not-saved-stays-open-on-back -->

Si el fichero de la pestaña tiene cambios sin guardar, el botón atrás vuelve igualmente a donde se abrió, pero deja la pestaña en la fila con su marca de cambios sin guardar, para que no se pierda nada de lo escrito.

### Las pestañas de cada agente
<!-- capability: window-tabs; requirement: each-window-keeps-its-own-tabs -->

Cada agente tiene sus propias pestañas: al abrir otro se ven las suyas, y al volver al primero sus pestañas siguen como estaban, con la misma pestaña a la vista. Las pestañas duran mientras el panel siga abierto: al recargarlo, cada agente se queda solo con su terminal. Cuando un agente se cierra, sus pestañas se cierran con él.

### La fila se desplaza cuando no cabe
<!-- capability: window-tabs; requirement: the-row-of-tabs-scrolls-when-it-does-not-fit -->

Cuando las pestañas no caben a lo ancho, la fila se desplaza de lado (en el móvil, deslizando el dedo) y siempre deja a la vista la pestaña que se enseña, sin que la página se desplace de lado. Un nombre largo se corta con «…», y su ruta entera sale al dejar el ratón encima.

## Visor de ficheros

### Cada fichero cambiado lleva el icono de su tipo
<!-- capability: file-viewer; requirement: a-changed-file-shows-its-type-s-icon -->

Cada fila de «Ficheros cambiados» enseña, entre la letra de su estado en git y el nombre, el mismo icono de tipo que le daría el explorador de archivos: `src/app.ts` modificado sale con «M», el icono de código y `app.ts`; `docs/captura.png` nuevo, con «N», el icono de imagen y `captura.png`.

### «Ficheros cambiados» como árbol de carpetas
<!-- capability: file-viewer; requirement: the-changed-files-show-as-a-tree-on-demand -->

El botón «Ver como árbol» de «Ficheros cambiados» cambia la lista por un árbol de carpetas, y al pulsarlo otra vez vuelve a la lista. Cada dispositivo recuerda cómo lo dejaste, también al recargar; uno que nunca lo ha usado enseña la lista. El árbol tiene los mismos ficheros que la lista, también los que deja el buscador: con `app` escrito, enseña `web/src` con `app.ts` y `server/src` con `app.ts`, sin `styles.css`. Primero van las carpetas y después los ficheros, cada grupo por nombre sin distinguir mayúsculas, y cada fichero conserva la letra de su estado, el icono de su tipo y, si se renombró, su ruta anterior.

### Las carpetas del árbol de cambios se juntan y se pliegan
<!-- capability: file-viewer; requirement: the-tree-of-changed-files-joins-single-folders-and-folds -->

En el árbol de «Ficheros cambiados», una carpeta que solo contiene otra carpeta se junta con ella en una sola fila: `web/src/components`, con «2» si dentro hay `Files.tsx` y `Tree.tsx`. Cada fila de carpeta dice cuántos ficheros cambiados tiene. Todas las carpetas empiezan desplegadas, y tocar una la pliega o la despliega; plegada, sigue diciendo cuántos ficheros guarda. Lo plegado se mantiene al entrar en el diff de un fichero y volver, y se olvida al abrir «Ficheros cambiados» otra vez.

### Una línea por nivel en el árbol de cambios
<!-- capability: file-viewer; requirement: the-tree-of-changed-files-shows-a-line-per-level -->

En el árbol de «Ficheros cambiados», unas líneas unen cada fila a su carpeta, como en el árbol de «Archivos»: una vertical desde la flecha de la carpeta, sin cortes, una horizontal hasta cada fila y la vertical acabando en la última. `files.ts`, dentro de `server/src/routes`, cuelga de la línea de `routes`, y la de `server/src` solo pasa a su lado si `server/src` tiene más filas debajo.

### Filas compactas en «Ficheros cambiados»
<!-- capability: file-viewer; requirement: the-changed-files-show-in-compact-rows -->

Las filas de «Ficheros cambiados», en la lista y en el árbol, ocupan lo mismo que las del árbol de «Archivos»: en el ordenador, una línea de texto con un pequeño margen, y en una pantalla táctil lo que necesita un dedo. La carpeta de cada fichero, o su ruta anterior si se renombró, sale atenuada en la misma línea, así que en una ventana de 800 px de alto caben más de 20 ficheros sin desplazarse.

### El texto resaltado y «Ajustar líneas»
<!-- capability: file-viewer; requirement: text-files-show-highlighted-with-their-lines-wrapped-on-demand -->

Un fichero de texto, el texto de un Markdown o de un HTML y la vista previa del explorador se ven con los números de línea y resaltados según el tipo que dice su nombre: en `src/app.ts`, las palabras clave, las cadenas y los comentarios salen cada uno con un color del tema. Un nombre sin tipo conocido, como `LICENSE`, se ve sin resaltar. El interruptor «Ajustar líneas» parte las líneas largas al ancho de la pestaña, debajo de su único número de línea, en vez de desplazarlas de lado; cada dispositivo lo recuerda al recargar, y uno que nunca lo ha usado lo tiene apagado. Un fichero abierto en una línea (`src/app.ts:120`) la enseña marcada y a la vista.

### Un HTML se ve como página
<!-- capability: file-viewer; requirement: an-html-file-opens-rendered -->

Un fichero `.html` o `.htm`, en mayúsculas o minúsculas, se abre en el visor ya renderizado: un informe con su título y su tabla se ve como página, no como etiquetas. «Ver el texto» enseña su código con los números de línea y se convierte en «Ver renderizado», que vuelve a la página. La vista previa del explorador lo enseña igual. Si lo que se abre es un enlace simbólico a un HTML, se ve el fichero al que apunta, con los estilos y las imágenes de su propia carpeta.

### «Abrir aparte» abre la página
<!-- capability: file-viewer; requirement: abrir-aparte-opens-an-html-file-rendered -->

«Abrir aparte» en un HTML abre la página renderizada y entera en una pestaña nueva, con los mismos límites que tiene dentro del visor.

### Los scripts de la página funcionan, sin la sesión del panel
<!-- capability: file-viewer; requirement: a-rendered-page-runs-its-scripts-without-the-hub-s-session -->

La página ejecuta su JavaScript: un gráfico que un script dibuja en un `<canvas>` aparece dibujado. Pero se ejecuta aislada, como si fuera de otro sitio que no es el panel: sus scripts no leen las cookies del hub, ni el almacenamiento ni la página del panel, y sus peticiones no llevan tu sesión, así que no pueden usar la API del hub. El panel sigue funcionando aunque la página lo intente.

### La página carga los ficheros de su carpeta
<!-- capability: file-viewer; requirement: a-rendered-page-loads-the-files-of-its-folder -->

Lo que la página nombra con rutas relativas, en su carpeta o en las de debajo, se carga con el tipo que le toca: hojas de estilo, scripts, imágenes, fuentes y ficheros de datos que lean sus scripts, también con peticiones que envían JSON. Un enlace a otra página de la carpeta la abre renderizada en el mismo sitio y con los mismos límites.

### Nada fuera de su carpeta ni oculto
<!-- capability: file-viewer; requirement: a-rendered-page-reaches-nothing-outside-its-folder-or-hidden -->

La página no consigue ningún fichero fuera de su carpeta ni ninguno oculto (`.env`, `.git/config`), lo pida con `..`, con la ruta codificada o a través de un enlace simbólico que apunte fuera: el hub lo rechaza sin enviar nada. Su propia carpeta sí puede estar oculta, como `~/.cache/informes`. Si el HTML está suelto en una carpeta demasiado amplia (la raíz del disco, tu carpeta personal o una superior, o una carpeta temporal como `/tmp`), la página solo consigue su propio fichero y se ve sin los estilos ni las imágenes de al lado.

### Nada de fuera del hub
<!-- capability: file-viewer; requirement: a-rendered-page-loads-nothing-from-outside-the-hub -->

La página no carga ni envía nada a otros sitios: solo su carpeta a través del hub, el código que lleva dentro y las direcciones `data:` y `blob:`. Una librería de un CDN no se descarga y la página se ve sin ella, y una petición o una imagen de otra web se bloquean sin llegar a salir. Este límite no cubre la navegación: un enlace que toques, o un script que mueva su propia página, sí pueden salir del hub, igual que las conexiones WebRTC y las consultas DNS que algunos navegadores dejan hacer.

### La dirección de la página caduca
<!-- capability: file-viewer; requirement: a-page-s-address-works-only-for-a-while -->

La dirección desde la que se sirve la página deja de funcionar 24 horas después de abrirla, aunque se haya usado entretanto, y también cuando el hub se reinicia. Con inicio de sesión por contraseña, deja de funcionar además cuando su sesión termina, porque se cierra desde el panel o porque caduca. Una pestaña con la dirección caducada dice «Este enlace ha caducado. Vuelve a abrir el fichero desde el panel.», y volver a abrir el fichero da una dirección nueva.

### La dirección solo vale desde donde se abrió
<!-- capability: file-viewer; requirement: a-page-s-address-works-only-from-where-it-was-opened -->

La dirección de la página solo funciona desde la dirección de red que la pidió. Desde otra red se recibe la misma página de «enlace caducado» y ningún fichero.

### Los vídeos y sonidos de la página se pueden saltar
<!-- capability: file-viewer; requirement: a-rendered-page-plays-its-videos-and-sounds -->

Un vídeo o un sonido de la carpeta que la página muestre se reproduce y se puede llevar a cualquier punto, en todos los navegadores.

### «Abrir aparte» reproduce vídeos y sonidos
<!-- capability: file-viewer; requirement: abrir-aparte-plays-a-video-or-a-sound -->

«Abrir aparte» en un vídeo o un sonido lo abre en una pestaña nueva con el reproductor del navegador, listo para reproducirse y para saltar a cualquier punto, como en el visor. Abrirlo no ejecuta nada de lo que contenga el fichero.

### «Abrir carpeta» enseña el fichero en su máquina
<!-- capability: file-viewer; requirement: abrir-carpeta-shows-the-file-in-its-machine-s-file-manager -->

El visor tiene un botón «Abrir carpeta», junto a «Abrir aparte» (o «Descargar» en un fichero que no es de texto), en todos los dispositivos y con cualquier tipo de fichero. Si el navegador no tiene la extensión de twb con su ayudante, abre el explorador de archivos de la máquina donde está el fichero, no el del dispositivo desde el que lo miras: en un Mac, Finder con la carpeta del fichero y el fichero seleccionado; en Linux, su carpeta en la sesión gráfica de esa máquina. Pulsarlo desde el móvil abre Finder en el Mac, no en el móvil, y lo mismo pasa con la extensión en un ordenador cuyo kit aún no ha instalado su ayudante. Cuando se abre, el panel avisa con «Carpeta abierta en <máquina>».

### «Abrir carpeta» dice por qué no ha podido
<!-- capability: file-viewer; requirement: abrir-carpeta-says-why-it-could-not-open -->

Si el explorador no se puede abrir, no se abre nada y el panel muestra un aviso de error con el motivo. Una máquina Linux sin sesión gráfica, como un servidor, responde que no tiene una sesión gráfica donde abrir la carpeta. Un fichero borrado desde que se abrió en el visor da «No existe en <máquina>».

### «Abrir carpeta» en el ordenador desde el que usas el panel
<!-- capability: file-viewer; requirement: abrir-carpeta-opens-on-the-panel-s-computer-through-the-extension -->

Con la extensión de twb en el navegador y su ayudante instalado, «Abrir carpeta» abre la carpeta del fichero en el ordenador que tienes delante, no en la máquina del fichero, donde no se abre nada. Así, un fichero de Dropbox que Claude ha escrito en un servidor Linux se abre en el Finder del Mac desde el que miras el panel, con el fichero seleccionado; en un escritorio Linux, en su explorador de archivos. El aviso dice que la carpeta se ha abierto en este ordenador y lo nombra.

### El ordenador del panel busca el fichero bajo su propio home
<!-- capability: file-viewer; requirement: the-panel-s-computer-finds-the-file-under-its-own-home -->

Un fichero que está bajo el home de su máquina se busca en el mismo sitio bajo el home del ordenador del panel: `/home/ana/Dropbox/notas/plan.md` de un servidor Linux se busca en `/Users/ana/Dropbox/notas/plan.md` del Mac. Un fichero fuera del home, como `/srv/datos/informe.pdf`, se busca en la misma ruta.

### «Abrir carpeta» avisa si el fichero no está en este ordenador
<!-- capability: file-viewer; requirement: abrir-carpeta-on-the-panel-s-computer-says-when-the-file-is-not-there -->

Si el ordenador del panel no tiene el fichero donde lo busca, el panel muestra un error con esa ruta que dice que no está en este ordenador, y no se abre nada en ninguna máquina. Si el fichero sí puede estar pero el ordenador no deja mirarlo, el error dice que falta permiso, no que no está: en macOS, cuando la privacidad del sistema no deja al navegador entrar en una carpeta como Documentos, dice que el acceso se da en Ajustes del Sistema › Privacidad y seguridad › Archivos y carpetas.

### La API del hub solo responde al panel
<!-- capability: file-viewer; requirement: the-hub-s-api-answers-only-the-panel -->

El hub rechaza las peticiones a su API que llegan desde otra web, desde otro subdominio de su dominio o desde una página HTML abierta en el panel, tanto con contraseña como a través de `tailscale serve`: un enlace a un fichero del hub puesto en otra web no lo abre, aunque tengas la sesión iniciada. Sí atiende a los orígenes que se añadan en `allowedOrigins`, y la dirección de un fichero abierta desde el panel o escrita en la barra de direcciones sigue funcionando. Cuenta con que el hub se sirva por HTTPS, que es donde los navegadores dicen de dónde viene cada petición.

## Explorador de archivos

### Qué muestra una carpeta
<!-- capability: file-explorer; requirement: the-explorer-lists-a-folder-s-contents -->

El explorador de archivos muestra la ruta completa de la carpeta, con `~` para la carpeta personal, y lista primero sus carpetas y después sus ficheros, cada grupo por nombre sin distinguir mayúsculas, con el tamaño de cada fichero («284 MB», «2 KB»). En una carpeta enorme, como una de 18 000 fotogramas, lista las 2000 primeras carpetas y los 2000 primeros ficheros y dice cuántas entradas deja fuera. Una carpeta vacía lo dice, y una que no existe da un error con la ruta y la máquina. Si la carpeta existe pero el usuario de la máquina no tiene permiso para abrirla, como `~/shop/private`, el error dice que no hay permiso para abrirla en esa máquina, no que no exista.

### El icono de cada fichero
<!-- capability: file-explorer; requirement: each-file-shows-its-type-s-icon -->

Cada fichero de la lista lleva un icono de línea, del mismo estilo que los demás del panel, según la extensión de su nombre y sin distinguir mayúsculas: imagen (`captura.PNG`), vídeo (`actual.mp4`), audio (`nota.m4a`), PDF, Markdown (`INDICE.md`), código (`app.ts`), comprimido (`backup.tar.gz`) o, para cualquier otro, como `notas.txt` o `LICENSE`, el de un fichero genérico. Cada tipo tiene su propio color del tema, que se lee bien en el tema claro y en el oscuro, y el fichero genérico uno neutro. El dibujo también dice el tipo, así que ninguno se distingue solo por el color. Las carpetas siguen con su icono de carpeta.

### Moverse por la máquina
<!-- capability: file-explorer; requirement: the-explorer-moves-freely-across-the-machine -->

Tocar una carpeta entra en ella, y «..» sube a la que la contiene, también por encima de la carpeta personal, hasta `/`, que ya no tiene «..». También se puede escribir una ruta en el campo de arriba, como `/var/log`, y confirmarla para ir allí.

### Filtro y ficheros ocultos
<!-- capability: file-explorer; requirement: the-explorer-filters-and-hides-hidden-entries -->

Las carpetas y ficheros cuyo nombre empieza por `.`, como `.git` o `.env`, no se listan hasta marcar «Mostrar ocultos». El filtro por nombre deja solo lo que contiene todas las palabras escritas, sin distinguir mayúsculas ni tildes: `camara` encuentra `Cámara.mp4` y `camara-2.mp4`. Al pasar a otra carpeta, el filtro se vacía.

### La vista previa del fichero elegido
<!-- capability: file-explorer; requirement: the-selected-file-shows-its-preview -->

Tocar un fichero lo selecciona y muestra su vista previa, la misma que daría su pestaña para ese tipo de fichero (Markdown renderizado, la imagen, el vídeo, el texto resaltado…). Cuando el explorador tiene al menos 720 px de ancho, como su pestaña en el ordenador, sale a la derecha de la lista; más estrecho, como en el móvil o en los selectores de carpeta de Ajustes y de «Otra carpeta», sale debajo. En la pestaña del explorador la vista previa tiene un botón «Abrir»; en los selectores no. Al pasar a otra carpeta no queda ningún fichero elegido.

### Cerrar la vista previa
<!-- capability: file-explorer; requirement: the-preview-closes -->

La vista previa tiene un botón ✕ junto a «Abrir» que la cierra; tocar otra vez el fichero elegido también la cierra. En los dos casos no queda ningún fichero elegido y la lista vuelve a ocupar todo el explorador, como antes de elegir uno. Tocar otro fichero no la cierra: pasa a enseñar ese.

### «Abrir» lleva el fichero a su pestaña
<!-- capability: file-explorer; requirement: abrir-opens-the-whole-file-in-a-tab -->

«Abrir» abre el fichero elegido en una pestaña propia, como se abre cualquier fichero. Al volver a la pestaña del explorador, está como lo dejaste: en la misma carpeta, con el mismo filtro, el mismo fichero elegido con su vista previa y en el mismo punto de la lista.

### Una ruta de carpeta abre el explorador
<!-- capability: file-explorer; requirement: a-folder-link-opens-the-explorer-in-that-folder -->

Tocar una ruta de carpeta del terminal abre el explorador en esa carpeta. Una ruta relativa, como `docs/`, se busca primero en la carpeta del panel donde está escrita y después en las de los demás paneles del agente, igual que una ruta de fichero. Si la carpeta no existe, el explorador lo dice.

### Una carpeta abierta como fichero
<!-- capability: file-explorer; requirement: a-folder-opened-as-a-file-shows-the-explorer -->

Si una ruta del terminal sin `/` al final, como `~/Downloads/tests`, resulta ser una carpeta, al tocarla se abre el explorador en ella en vez de un error del visor.

### Los selectores de carpeta usan el explorador
<!-- capability: file-explorer; requirement: the-folder-pickers-browse-with-the-explorer -->

Ajustes › Carpetas y «Otra carpeta», en «Nuevo espacio», recorren la máquina con el explorador, con los ficheros, sus tamaños y la vista previa, que en ellos no tiene «Abrir». Sus botones de confirmar («Abrir esta» y «Nueva aquí…» en «Otra carpeta») usan siempre la carpeta que se está viendo, nunca el fichero elegido: con `README.md` elegido en `~/projects/shop`, se añade `~/projects/shop`, y «Nueva aquí…» crea la carpeta nueva dentro de `~/projects`, no junto a `notes.md`. Con una vista previa abierta, el botón atrás del móvil y Esc la cierran primero; la siguiente pulsación hace lo de siempre: cierra «Otra carpeta» o sale de Ajustes › Carpetas.

### «Abrir carpeta» en la pestaña del explorador
<!-- capability: file-explorer; requirement: the-explorer-tab-opens-its-folder-in-the-file-manager -->

La pestaña del explorador tiene un botón «Abrir carpeta», en todos los dispositivos, que abre la carpeta que enseña en el gestor de ficheros, por dentro, con su contenido a la vista. Sigue a la carpeta en la que estés: si entraste en `src` desde `~/projects/shop`, abre `src`. Abre donde lo haría «Abrir carpeta» del visor: en este ordenador si el navegador tiene la extensión de twb con su ayudante, y si no en la máquina de la carpeta (Finder en un Mac, el gestor de ficheros de la sesión gráfica en Linux). El panel dice dónde la abrió o por qué no pudo. En un Mac, una carpeta con extensión en el nombre, como `Shop.xcodeproj` o `Foo.app`, se enseña seleccionada en la de arriba, para que no arranque su aplicación. Con una extensión o un ayudante anteriores, la carpeta sale seleccionada en la de arriba hasta actualizarlos. Los selectores de carpeta no tienen este botón.

## Edición de ficheros

### Editar un fichero de texto
<!-- capability: file-editing; requirement: a-text-file-shown-whole-can-be-edited -->

La pestaña de un fichero ofrece «Editar» cuando lo enseña entero como texto: texto UTF-8 válido que no pasa de los 2 MB que lee la pestaña. Un Markdown o un HTML lo ofrecen desde «Ver el texto». «Editar» convierte el texto en un editor con el mismo resaltado y los mismos números de línea, y respeta los finales de línea del fichero. Un fichero que no se ve como texto, o que se ve solo en parte, como un log de 30 MB, no tiene «Editar».

### Guardar respeta los finales de línea
<!-- capability: file-editing; requirement: saving-keeps-the-file-s-line-endings -->

Al guardar, cada línea del fichero termina como terminaban cuando se leyó, `\n`, `\r\n` (Windows) o `\r`, también las líneas que escribes, pegas o arrastras, vengan con los finales que vengan, y la marca de orden de bytes UTF-8 del principio, si la tenía, se conserva: un `notes.txt` de Windows sigue siendo de Windows después de editarlo. Un fichero cuyas líneas terminan de más de una forma no tiene «Editar», porque no se podría guardar tal como estaba; se sigue viendo con sus números de línea.

### Guardar en la máquina
<!-- capability: file-editing; requirement: saving-writes-the-file-on-its-machine -->

Mientras se edita, «Guardar», o ⌘S en el Mac y Ctrl+S en los demás, escribe el texto en el fichero de su máquina, conservando sus permisos (un script ejecutable lo sigue siendo), y la pestaña avisa de que se ha guardado. «Guardar» está desactivado mientras el texto sea el mismo que el del fichero. Si el fichero no se puede escribir, porque falta permiso, el disco está lleno o la máquina no responde, la pestaña dice el error y conserva el texto editado.

### Un fichero cambiado entretanto
<!-- capability: file-editing; requirement: saving-refuses-a-file-changed-since-it-was-read -->

Antes de guardar, el panel comprueba que el fichero de la máquina sigue siendo el que leyó la pestaña. Si ha cambiado entretanto, porque Claude o tú lo habéis tocado en la máquina, no escribe nada: avisa de que el fichero ha cambiado desde que lo abriste y ofrece «Recargar», que descarta lo editado y enseña el fichero como está ahora, y «Sobrescribir», que escribe lo editado encima.

### Los cambios no se pierden al cerrar
<!-- capability: file-editing; requirement: edits-are-not-lost-by-closing -->

Cerrar la pestaña de un fichero con cambios sin guardar, o recargar o dejar el panel, pregunta antes. Dentro del panel, la pregunta ofrece «Descartar los cambios», que cierra la pestaña, y «Seguir editando», que la deja abierta.

### Nuevo fichero
<!-- capability: file-editing; requirement: a-new-file-from-the-project-tree-or-the-explorer -->

La cabecera del árbol de «Archivos» y el explorador tienen «Nuevo fichero», que pide un nombre a partir de la carpeta del proyecto o de la que enseña el explorador. Un nombre con `/`, como `docs/notes/ideas.md`, crea también las carpetas que falten. El fichero se crea vacío, se abre en una pestaña listo para escribir y sale en el árbol o en el explorador. Un nombre que ya existe se rechaza sin tocar ese fichero, y también un nombre vacío, una ruta absoluta o un nombre con `..`.

### «Nuevo fichero» en cada carpeta
<!-- capability: file-editing; requirement: each-folder-of-the-tree-has-its-own-nuevo-fichero -->

Cada carpeta del árbol de «Archivos» tiene su propio «Nuevo fichero», un «+» al final de su fila, que pide el nombre dentro de esa carpeta: con `docs` desplegada, su «+» y `notes.md` crean `docs/notes.md`, lo abren en una pestaña listo para escribir y lo enseñan bajo `docs`. Con ratón, el «+» aparece al pasar por encima de la fila; en una pantalla táctil está siempre a la vista.

### Borrar manda el fichero a la papelera
<!-- capability: file-editing; requirement: a-file-goes-to-its-machine-s-trash -->

La pestaña de un fichero tiene «Borrar», que pide confirmación nombrando el fichero y su máquina y después lo mueve a la papelera de esa máquina: la del usuario en un Mac y, en Linux, la del escritorio, también en una máquina sin escritorio en marcha (`~/.local/share/Trash`, con su nota de dónde venía). Un fichero del mismo nombre que ya esté en la papelera no se sobrescribe. Después, la pestaña se cierra y el árbol y el explorador dejan de enseñar el fichero. Solo se mandan a la papelera ficheros, nunca carpetas; cancelar deja el fichero donde estaba y la pestaña abierta.

## Límites de uso

### Lecturas de otra cuenta
<!-- capability: usage-limits; requirement: a-statusline-reading-that-contradicts-the-hub-s-is-not-shown -->

Los límites de 5 horas y semanales de cada cuenta salen de dos sitios: la lectura que el servidor central hace de la cuenta cada pocos minutos y la que publica la status line de Claude Code en cada máquina, que suele ser más reciente. Tras cambiar de cuenta en una máquina, un Claude que siga con la anterior puede publicar los límites de la anterior a nombre de la nueva. El servidor central lo detecta porque las horas de reinicio no coinciden con las que él leyó de esa cuenta, con un margen de 5 minutos, y entonces la fila muestra su propia lectura. No se fija en una ventana de la lectura que ya ha terminado, ni compara las lecturas de un email que comparten dos cuentas o de una cuenta que el servidor central no ha leído nunca.

### Ventanas que el servidor vio cerradas
<!-- capability: usage-limits; requirement: a-window-that-started-before-the-hub-saw-it-closed-is-not-shown -->

Cuando el servidor central leyó una cuenta sin ventana abierta de 5 horas o semanal, porque no se ha usado desde su reinicio o porque la anterior ya terminó, no hay hora de reinicio con la que comparar. Entonces mira cuándo empezó la ventana de la lectura: si empezó antes de esa lectura del servidor, o antes de que terminara su ventana anterior, no puede ser de esa cuenta, y la fila muestra la lectura del servidor. Es el caso de una cuenta sin usar desde su reinicio semanal. El inicio se calcula restando a la hora de reinicio la duración de la ventana, con un margen de 10 minutos en la de 5 horas y de una hora en la semanal. Una ventana que empezó después de la lectura del servidor sí es de la cuenta.

### La previsión no mezcla cuentas
<!-- capability: usage-limits; requirement: a-foreign-reading-does-not-feed-the-forecast -->

La previsión de cuándo se agota un límite se calcula solo con lecturas de la propia cuenta: las que el servidor central descarta por ser de otra cuenta no entran en el historial.

### Aviso en la fila de la cuenta
<!-- capability: usage-limits; requirement: the-account-s-row-warns-about-a-foreign-reading -->

Mientras una máquina tenga una lectura de otra cuenta a nombre de una cuenta, su fila muestra ⚠ y el aviso dice qué máquina la publicó y que ese Claude seguramente sigue con la cuenta anterior: si no se corrige con su próximo mensaje, hay que reiniciarlo. El aviso está en el tooltip de la fila y en el menú de la cuenta, para verlo también en el móvil. Desaparece cuando un Claude de esa máquina publica una lectura que coincide con la del servidor central; si no publica ninguna, sigue mientras dure la ventana de la lectura, una semana como mucho.

### Cuentas quitadas
<!-- capability: usage-limits; requirement: a-removed-account-s-statusline-readings-are-not-shown -->

Al quitar una cuenta del servidor central, su fila sale de la barra de límites, ni con su nombre ni con su email, aunque alguna máquina guarde todavía su última lectura. Se descartan todas las lecturas publicadas con su email, de antes o de después de quitarla: no llegan al panel, ni a la previsión, ni al cambio automático de cuenta. Esto incluye las de una máquina que aún la está dejando y las de un Claude Code que el servidor central no revisa, como el de otra carpeta de configuración de la máquina. Sigue así tras reiniciar el servidor y por mucho tiempo que pase. Deja de aplicarse cuando la cuenta vuelve, añadida desde el panel o tomada de una máquina, y nunca afecta a otra cuenta del servidor con el mismo email.

### Máquinas desconectadas
<!-- capability: usage-limits; requirement: a-disconnected-machine-s-statusline-readings-stop-counting -->

Si el servidor central lleva más de un minuto sin poder alcanzar una máquina, porque está apagada o sin red, deja de usar las lecturas que publicó su status line: no llegan a la barra de límites, ni a la previsión, ni al cambio automático de cuenta. Es el mismo minuto tras el que deja de mostrar sus espacios. Un corte más corto no cambia nada, y en cuanto vuelve a alcanzarla sus lecturas cuentan de nuevo. Si otra máquina publica lecturas de la misma cuenta, la fila sigue con las suyas. Una máquina que responde pero no tiene tmux arrancado no está desconectada: simplemente no tiene lecturas.

### La mascota del agente de cada cuenta
<!-- capability: usage-limits; requirement: each-account-of-the-strip-shows-its-agent -->

Cada fila de cuenta de la franja de límites empieza con la mascota de su agente, la de Claude Code, la de Antigravity o la de GitHub Copilot CLI, sean cuales sean los agentes de los que el servidor central conoce cuentas. La franja no lleva un título por agente: enseña primero las cuentas de Claude Code, después las de Gemini y al final las de GitHub Copilot. Con «work» y «home» de Claude Code, «personal» de Gemini y `octo-dev` de GitHub Copilot, se ven «home» y «work», cada una tras la mascota de Claude Code, luego «personal» tras la de Antigravity y por último `octo-dev` tras la de Copilot CLI. Con solo cuentas de Claude Code, cada una lleva igualmente su mascota.

### Los cuatro límites de una cuenta de Gemini
<!-- capability: usage-limits; requirement: a-gemini-account-s-row-shows-its-four-buckets -->

La fila de una cuenta de Gemini lleva su alias, su plan si se conoce y el uso de sus cuatro límites: «5h» y «7d», los de Gemini, y «Claude y GPT 5h» y «Claude y GPT 7d». Cada uno sale como el porcentaje entero gastado, con los mismos colores que los límites de Claude Code, y su tooltip da su nombre completo («Gemini 5h», «Gemini 7d», «Claude y GPT 5h», «Claude y GPT 7d») y cuándo se reinicia. Si a «personal» le queda el 9 % del límite de 5 horas de Gemini y el 60 % del semanal, y todo lo de Claude y GPT, la fila enseña «5h» al 91 % en rojo, «7d» al 40 % en verde y «Claude y GPT 5h» y «Claude y GPT 7d» al 0 %.

- Un límite sin ninguna lectura sale como «—»: una cuenta recién añadida enseña «—» en los cuatro hasta que se lee.
- Un límite cuya hora de reinicio ya ha pasado sale al 0 %.
- Donde no caben los nombres completos, como en una pantalla de 1280 píxeles de ancho, los límites se llaman «5h», «7d», «C 5h» y «C 7d», sin montarse unos sobre otros, y al pasar el ratón por uno se ve su nombre completo y cuándo se reinicia.

### Cuándo se agota un límite de Gemini
<!-- capability: usage-limits; requirement: a-gemini-bucket-shows-when-it-runs-out -->

Cada límite de una cuenta de Gemini avisa, como los de 5 horas y semanal de Claude Code, cuando al ritmo de los últimos tiempos se va a agotar antes de reiniciarse, y dice a qué hora. El ritmo de un límite de 5 horas sale de las lecturas de la última media hora, y el de uno semanal, de las de las últimas 6 horas. Si «5h» ha pasado del 60 % al 75 % en media hora y se reinicia dentro de 2 horas, avisa de que se agota en una hora más o menos; si «7d» solo ha subido 2 puntos en 6 horas y se reinicia en un día, no avisa.

### Lecturas de la status line de Antigravity
<!-- capability: usage-limits; requirement: agy-s-statusline-readings-count-like-claude-code-s -->

La fila de una cuenta de Gemini y su previsión usan la lectura más reciente entre la que hace el servidor central de la cuenta y las que publica la status line de `agy` en las máquinas con el email de esa cuenta. Si el servidor central leyó el límite de 5 horas de Gemini al 40 % hace ocho minutos y un `agy` publica ahora un 47 %, la fila enseña el 47 %. Igual que con Claude Code, no cuentan las lecturas publicadas con el email de una cuenta quitada, ni las de una máquina que el servidor central lleva más de un minuto sin alcanzar: si la única lectura más reciente era de una máquina apagada, la fila vuelve a la del servidor central.

### El mes de una cuenta de GitHub Copilot
<!-- capability: usage-limits; requirement: a-copilot-account-s-row-shows-the-month-s-usage -->

La fila de una cuenta de GitHub Copilot lleva su nombre de usuario, su plan, las máquinas que la usan y hasta dos porcentajes enteros: «Mes», lo gastado de los créditos incluidos en el mes, que pasa del 100 % cuando se agotan, y «Extra», lo gastado del presupuesto para uso adicional. El tooltip de cada uno da las cantidades, en créditos en «Mes» y en dólares en «Extra». Una cuenta que ha gastado más de lo incluido puede enseñar, por ejemplo, «Mes» al 157 % y «Extra» al 57 %.

- Sin presupuesto para uso adicional, solo sale «Mes».
- Un plan sin límite no enseña ningún porcentaje.
- Cuando pasa la fecha de reinicio del mes, los dos salen al 0 %.
- Si la última lectura ha fallado en todas las máquinas conectadas que usan la cuenta, o en todas las que la usan cuando no hay ninguna conectada, la fila conserva los últimos porcentajes con un ⚠, cuyo tooltip dice el motivo. En el móvil, el ⚠ se ve detrás del nombre aunque este salga cortado.

### Los detalles de una cuenta de GitHub Copilot
<!-- capability: usage-limits; requirement: a-copilot-account-opens-its-details -->

Al pulsar una cuenta de GitHub Copilot en la franja, o el ⚠ que lleva al lado, se abre un menú con su plan, las cantidades gastadas, las máquinas que la usan, cuándo se leyó y, si la última lectura ha fallado, por qué. Así se ve también en el móvil, donde no hay tooltips. Si el mes ha terminado después de la última lectura, el menú da un 0 %, como la fila, y dice que las cantidades leídas son de antes del reinicio.

### Con otro agente abierto no se marca ninguna cuenta de Claude
<!-- capability: usage-limits; requirement: a-pane-of-another-agent-marks-no-claude-account -->

La franja de límites solo destaca la cuenta de Claude Code en uso, y ofrece «Usar aquí» en las demás, mientras el panel abierto ejecuta Claude Code o ningún agente, como un shell. Con un panel de Antigravity o de Copilot CLI abierto, todas las cuentas de Claude Code se ven iguales, sin destacar ni atenuar ninguna, y ni la franja ni «Cuentas de Claude» ofrecen «Usar aquí» para la máquina de ese panel.

## Scratchpads

### Cinco scratchpads compartidos
<!-- capability: scratchpads; requirement: coloured-scratchpads-shared-by-every-device -->

El panel tiene cinco scratchpads para apuntar lo que quieres decirle después a Claude. No tienen nombre: se distinguen por su color, en este orden: azul, verde, amarillo, naranja y morado. Cada color enseña cuántas notas tiene, y un clic en él enseña sus notas. Las notas se guardan en el servidor central, así que todos los dispositivos ven las mismas, un cambio en uno aparece en los demás sin recargar y siguen ahí después de reiniciar el servidor. Las notas guardadas cuando había tres scratchpads conservan su color; el amarillo y el morado empiezan vacíos.

### Añadir una nota
<!-- capability: scratchpads; requirement: adding-a-note -->

Cada scratchpad tiene al pie un campo para escribir una nota de texto plano. Enter la guarda y Mayús+Enter salta de línea. La nota nueva va la última y sin fijar. Cuando el texto llega a 3500 caracteres, el campo enseña cuántos lleva de los 4000 posibles (por ejemplo, «3600/4000»), sin contar los espacios ni los saltos de línea del final, que no se guardan, y lo marca si se pasa. Un texto vacío o solo con espacios no añade nada.

### Nota rápida desde el teclado
<!-- capability: scratchpads; requirement: a-quick-note-from-the-keyboard -->

Sin tocar el ratón, el atajo de la nota rápida (⌃⌥N en el Mac y Ctrl+Alt+N en los demás ordenadores, salvo que se cambie en Ajustes › Atajos) abre un diálogo con el cursor en el texto y elegido el scratchpad que está a la vista. Si la búsqueda está abierta, se cierra para dejarle sitio. Alt+1 a Alt+5 eligen el color en el orden de la pantalla (azul, verde, amarillo, naranja y morado); Tab lleva a los colores y las flechas pasan de uno a otro. Enter añade la nota y cierra el diálogo, Mayús+Enter salta de línea y Escape lo cierra sin añadir nada. Al cerrarse, el teclado vuelve a donde estaba (al terminal si venía de la búsqueda).

### La nota rápida se añade como cualquier otra
<!-- capability: scratchpads; requirement: a-quick-note-is-added-like-any-other -->

La nota rápida va la última del scratchpad elegido, igual que una escrita al pie: con los mismos límites, el mismo contador de caracteres y el agente que estaba abierto. Después, el dispositivo pasa a enseñar ese scratchpad. Si no se puede añadir (por ejemplo, porque el scratchpad tiene 20 notas), el diálogo sigue abierto con el texto y explica por qué, para elegir otro color. Un texto vacío no añade nada.

### Límites de un scratchpad y de una nota
<!-- capability: scratchpads; requirement: limits-of-a-scratchpad-and-of-a-note -->

Cada scratchpad guarda como mucho 20 notas, y cada nota como mucho 4000 caracteres. Con 20 notas, el campo se desactiva y avisa de que está lleno. Si dos dispositivos añaden a la vez la nota que ocupa el último hueco, se guarda una y el otro dispositivo recibe un aviso de que el scratchpad está lleno. Una nota más larga de 4000 caracteres se rechaza con un aviso que lo explica, y el texto se queda en el campo para acortarlo.

### Editar una nota
<!-- capability: scratchpads; requirement: editing-a-note -->

Un clic en el texto de una nota la abre para editarla ahí mismo. Enter, o salir de la nota, guarda el cambio en todos los dispositivos; Mayús+Enter salta de línea y Escape deja la nota como estaba. Guardar una nota vacía la borra. Si el texto nuevo no se puede guardar (por ejemplo, porque pasa de 4000 caracteres), el panel dice por qué y la nota sigue abierta con lo escrito. Desde 3500 caracteres, la nota que se edita enseña el mismo contador que el campo de añadir.

### Fijar una nota
<!-- capability: scratchpads; requirement: pinning-a-note -->

Cada nota tiene un botón para fijarla, y la nota enseña si está fijada. Una nota fijada se queda en su scratchpad después de pegarla, para reutilizarla. El mismo botón la desfija, y el cambio se ve en todos los dispositivos.

### Borrar una nota
<!-- capability: scratchpads; requirement: deleting-a-note -->

Cada nota tiene un botón para borrarla, esté fijada o no. Desaparece de todos los dispositivos.

### Pegar una nota en el panel
<!-- capability: scratchpads; requirement: pasting-a-note-into-the-active-pane -->

Cada nota tiene un botón que escribe su texto en el panel activo del agente abierto, como un pegado y sin pulsar Enter, para repasarlo antes de enviarlo. Una nota de varias líneas llega entera a la entrada de Claude Code sin enviarse. Después de pegarla, la nota desaparece de todos los dispositivos, salvo que esté fijada, y en el ordenador el terminal recupera el teclado, así que Enter envía el texto. Sin ningún agente ni terminal abierto, como en la pantalla de inicio, el botón está desactivado. Si la máquina no responde, el panel avisa del error y la nota se queda. Si dos dispositivos pegan la misma nota a la vez, se pega una sola vez y el otro recibe un aviso de que ya se está pegando.

### El agente de cada nota
<!-- capability: scratchpads; requirement: a-note-remembers-the-window-it-was-added-in -->

Una nota que se añade con un agente o un terminal abierto recuerda cuál era y lo enseña bajo su texto, en una línea pequeña con la máquina, el espacio y el agente (su número y su nombre), por ejemplo «Local · demo · 1 claude». Se ve igual en todos los dispositivos. Editar, fijar o pegar la nota no la cambia. Las notas añadidas desde la pantalla de inicio, y las guardadas antes de que existiera esta línea, no la tienen. Si el agente se cierra justo mientras se añade la nota, la nota se guarda sin línea.

### Volver al agente de una nota
<!-- capability: scratchpads; requirement: the-window-line-opens-its-window -->

Mientras el agente de una nota sigue abierto en el mismo espacio, su línea enseña los nombres que tienen ahora el agente y el espacio (si se renombra uno de los dos, la línea lo refleja) y, al pulsarla, abre ese agente; en el móvil, además, cierra el cajón de los scratchpads. Pegar no cambia: «Pegar» escribe la nota en el agente abierto en ese momento, sea cual sea el agente del que vino.

### Un agente cerrado sigue nombrado
<!-- capability: scratchpads; requirement: a-closed-window-stays-named -->

Cuando el agente de una nota se cierra, o su máquina deja de responder, su línea conserva la máquina, el espacio y el agente que tenía al añadir la nota, atenuada, en cursiva y sin abrir nada al pulsarla. Su descripción emergente dice si el agente se cerró o si la máquina está sin conexión.

### Columna lateral en pantallas anchas
<!-- capability: scratchpads; requirement: scratchpads-sidebar-on-wide-screens -->

En una pantalla ancha, los scratchpads ocupan la pestaña «Notas» de una columna a la derecha del panel, en todas las pantallas. La columna se pliega a una tira estrecha cuyo botón «Notas» la despliega en «Notas» con el último scratchpad que enseñó, aunque se plegara en «Archivos». El atajo de plegar los scratchpads (⌘. en el Mac y Ctrl+Shift+. en los demás ordenadores, salvo que se cambie en Ajustes › Atajos) la pliega o la despliega en la pestaña que enseñaba al plegarse, y la descripción emergente de sus botones dice el atajo que tiene ese dispositivo. Cada dispositivo recuerda si la tenía plegada.

### Cajón en el móvil
<!-- capability: scratchpads; requirement: scratchpads-drawer-on-phones -->

En el móvil, los scratchpads se abren en un cajón deslizando desde el borde derecho de la pantalla, igual que la lista se abre desde el izquierdo. Sobre una tira que se desplaza de lado, como la barra de teclas, el gesto la desplaza mientras le quede recorrido, y abre el cajón cuando llega al final. Se cierra deslizándolo de vuelta, tocando fuera o con el botón atrás del móvil, sin salir de la página. El cajón tiene las mismas pestañas «Notas» y «Archivos» que la columna de una pantalla ancha, con los scratchpads en «Notas», y se abre en la que enseñaba la última vez. Al pegar una nota desde el cajón, este se cierra y deja a la vista el terminal con el texto pegado.

## Archivos del proyecto

### Las pestañas «Notas» y «Archivos»
<!-- capability: project-tree; requirement: the-right-column-has-a-notas-tab-and-an-archivos-tab -->

La columna derecha, a un lado en una pantalla ancha y en el cajón del móvil, tiene arriba dos pestañas: «Notas», con «Programados» y los scratchpads, y «Archivos», con el árbol del proyecto. Cada pestaña ocupa toda la columna. Cada dispositivo recuerda la última pestaña que enseñó, también al recargar; uno que nunca ha elegido empieza en «Notas».

### El número de notas en la pestaña
<!-- capability: project-tree; requirement: the-notas-tab-shows-the-total-of-notes -->

El icono de «Notas» son tres círculos con tres de los colores de los scratchpads y, al lado, el número de notas de todos los scratchpads juntos: con 3 notas en el azul y 2 en el verde, «5». Sin ninguna nota salen solo los círculos. El número cambia en cuanto se añade o se borra una nota desde cualquier dispositivo, sin recargar, y un lector de pantalla lee la pestaña como «Notas: 5 notas».

### El proyecto del agente abierto
<!-- capability: project-tree; requirement: the-tree-shows-the-open-window-s-project -->

«Archivos» enseña el árbol de la carpeta del panel elegido del agente abierto, la misma que dicen los detalles del panel, o de otra carpeta a la que se haya ido con «..» o entrando en ella, con la ruta entera de la carpeta mostrada encima y `~` para la carpeta personal: una ruta más larga que la columna ocupa las líneas que necesite, partida detrás de una `/` o un `-`, y nunca se corta. Con Claude Code trabajando en un worktree, como `~/projects/shop/.claude/worktrees/feature-12-login`, es la carpeta del worktree. Al abrir otro agente, o elegir otro de sus paneles, el árbol pasa al de ese panel. Sin ningún agente ni terminal abierto, la pestaña dice que hay que abrir uno para ver los archivos de su proyecto.

### Desplegar carpetas
<!-- capability: project-tree; requirement: folders-unfold-in-place -->

El árbol lista primero las carpetas y después los ficheros de cada carpeta, cada grupo por nombre sin distinguir mayúsculas, y cada fichero con el icono de su tipo. Tocar la flecha o el icono de una carpeta la despliega debajo de ella, con sangría, y tocarlos otra vez la pliega, como en la vista de lista del Finder de macOS; tocar su nombre entra en ella. En el móvil, la flecha y el icono forman una sola zona de al menos 44 px de ancho para el dedo. Unas líneas unen cada fila a su carpeta como las dibuja el comando `tree`: una vertical baja desde la flecha de la carpeta, sin cortes de una fila a otra, una horizontal llega a la flecha o al icono de cada fila, y la vertical acaba en la última fila de la carpeta.

### Cada carpeta se lee al desplegarla
<!-- capability: project-tree; requirement: a-folder-is-read-when-it-first-unfolds -->

Una carpeta se lee de la máquina la primera vez que se despliega, con «Cargando…» debajo mientras tanto. Si no se puede leer, como una carpeta que el usuario de la máquina no tiene permiso para abrir, el error sale debajo de ella, y se vuelve a intentar la siguiente vez que se despliega. En una carpeta enorme, como una de 18 000 ficheros, lista los 2000 primeros y dice cuántas entradas deja fuera, igual que el explorador de archivos.

### El árbol recuerda cada proyecto
<!-- capability: project-tree; requirement: the-tree-keeps-what-was-unfolded-for-each-project -->

Mientras el panel sigue abierto, el árbol recuerda de cada proyecto qué carpeta enseña (la suya o una superior a la que se subió) y, de cada carpeta mostrada, qué carpetas estaban desplegadas y hasta dónde estaba desplazado: al volver a un agente de ese proyecto sale como se dejó, sin «Cargando…». Si el agente de `~/projects/shop` se había quedado en `~/projects`, al volver a él sigue en `~/projects`. El botón «Volver a mirar» lee otra vez todas las carpetas desplegadas de la carpeta mostrada, así que un fichero creado entretanto en la máquina aparece, y una carpeta que ya no existe desaparece del árbol. Una carpeta plegada que ya se había leído se lee otra vez al desplegarla después de «Volver a mirar».

### Subir a la carpeta superior
<!-- capability: project-tree; requirement: shows-the-tree-from-the-folder-above -->

Encima de la primera entrada del árbol hay una fila «..» que lo enseña desde la carpeta que contiene a la mostrada, un nivel cada vez, hasta `/`, donde ya no sale. La carpeta de la que vienes aparece desplegada como estaba, con lo que tenías desplegado dentro y a la vista, sin volver a leerla: desde `~/projects/shop` con `src` desplegada, «..» enseña `~/projects` con `shop` y `shop/src` abiertas. Las carpetas del camino hasta la del proyecto se ven aunque estén ocultas o las ignore git, atenuadas: subiendo desde un worktree en `.claude/worktrees/`, `.claude`, `worktrees` y el worktree salen desplegados, y nada más oculto. «..» sale también mientras la carpeta carga o si no se puede leer, como la de un worktree borrado. Si subes a una carpeta que ya habías visto y le falta la carpeta de la que vienes, porque se creó después, se vuelve a leer para que salga.

### Entrar en una carpeta
<!-- capability: project-tree; requirement: tapping-a-folder-s-name-shows-the-tree-from-it -->

Tocar el nombre de una carpeta enseña el árbol desde ella, con su ruta encima y «..» sobre la primera entrada, así que tras subir se puede bajar a otra rama: desde `~/projects`, tocar `blog` enseña `~/projects/blog`. Lo que estaba desplegado y leído dentro sale tal cual, sin «Cargando…», junto con lo que se recordaba de esa carpeta si ya se había visto antes; de una carpeta leída en los dos sitios queda la lectura más reciente, y una carpeta plegada o desplegada en los dos queda como se dejó la última vez. «..» junta los árboles de la misma forma al subir. Lo que «Volver a mirar» olvidó no vuelve al moverse: esa carpeta se lee otra vez al desplegarla. Al llegar a la carpeta del proyecto, entrando o subiendo, sale su propio árbol tal como se dejó, y las carpetas ocultas o ignoradas del camino hasta ella se ven atenuadas, plegadas o desplegadas como estaban.

### Volver a la carpeta del proyecto
<!-- capability: project-tree; requirement: a-button-goes-back-to-the-project-folder -->

Mientras el árbol enseña otra carpeta que no es la del proyecto, por encima, por debajo o al lado de ella, su cabecera tiene el botón «Volver a la carpeta del proyecto», que vuelve a ella tal como la dejaste, con sus carpetas desplegadas y en el mismo punto. En la carpeta del proyecto el botón no sale.

### «Nuevo fichero» en la carpeta mostrada
<!-- capability: project-tree; requirement: the-header-s-nuevo-fichero-uses-the-folder-shown -->

«Nuevo fichero» de la cabecera del árbol crea el fichero en la carpeta que se está enseñando: la del proyecto, o la carpeta a la que se haya ido, como `~/projects` desde un agente de `~/projects/shop`, o `~/projects/blog` tras subir a `~/projects` y entrar en `blog`.

### Ocultos e ignorados
<!-- capability: project-tree; requirement: the-tree-hides-ignored-and-hidden-entries-until-asked -->

El árbol deja fuera las carpetas y los ficheros que ignora el repositorio git del proyecto, como `node_modules`, `dist` o un `debug.log` cuando el `.gitignore` tiene `*.log`, y los que empiezan por `.`, como `.git` o `.env`. El interruptor «Mostrar ocultos» los enseña también, atenuados, y cada dispositivo lo recuerda al recargar. Fuera de un repositorio git solo se dejan fuera los que empiezan por `.`.

### Abrir un fichero del árbol
<!-- capability: project-tree; requirement: a-file-of-the-tree-opens-in-a-tab -->

Tocar un fichero del árbol lo abre en una pestaña del agente abierto, igual que un fichero abierto desde el terminal: un `README.md` sale renderizado donde estaba el terminal y una imagen se ve, con «Abrir aparte» para llevarlo a una pestaña del navegador y «Descargar» para lo que la pestaña no sabe enseñar. El árbol sigue como estaba, con sus carpetas desplegadas y en el mismo punto. En el móvil el cajón se cierra para enseñar la pestaña del fichero; el botón atrás vuelve al terminal, y al abrir otra vez el cajón el árbol está como lo dejaste.

### La tira plegada abre los archivos
<!-- capability: project-tree; requirement: the-folded-column-opens-on-the-files -->

En una pantalla ancha, la tira de la columna derecha plegada tiene dos botones, uno encima de otro, con los iconos de las pestañas de la columna: «Notas», con el total de notas como en su pestaña (con 5 notas, los tres círculos y «5»), que despliega la columna en «Notas» con el último scratchpad que enseñó, y «Archivos», que la despliega directamente en el árbol del proyecto. La tira ya no lleva los colores de cada scratchpad.

### Enseñar una entrada del árbol en su carpeta
<!-- capability: project-tree; requirement: a-row-of-the-tree-shows-its-entry-in-its-folder -->

En un ordenador con ratón, cada fila del árbol, fichero o carpeta, enseña un botón mientras el ratón está encima o la fila tiene el foco. El botón enseña la entrada en la carpeta que la contiene: en un Mac, Finder con la entrada seleccionada; en Linux, la carpeta que la contiene. Abre donde lo haría «Abrir carpeta» del visor: en este ordenador si el navegador tiene la extensión de twb con su ayudante, y si no en la máquina del proyecto. El panel dice dónde la abrió o por qué no pudo. En el móvil y en las pantallas táctiles el botón no sale.

## Atajos

### Los atajos del panel
<!-- capability: keyboard-shortcuts; requirement: the-panel-s-shortcuts-and-their-defaults -->

El panel atiende estos atajos antes de que la tecla llegue al terminal, así que no escriben nada en él:

| Atajo | Mac | Windows y Linux |
|---|---|---|
| Buscar agentes, acciones, ficheros y ramas | ⌘K | Ctrl+Shift+K |
| Plegar la lista | ⌘B | Ctrl+Shift+B |
| Plegar los scratchpads | ⌘. | Ctrl+Shift+. |
| Nota rápida | ⌃⌥N | Ctrl+Alt+N |
| Tablero «Agentes» | ⌃⌥T | Ctrl+Shift+L |
| Pestaña siguiente | Ctrl+Tab | Ctrl+Tab |
| Pestaña anterior | Ctrl+Shift+Tab | Ctrl+Shift+Tab |
| Dictado | ⌃⇧Espacio | Ctrl+Shift+Espacio |

La nota rápida no usa ⌥N en el Mac porque esa combinación escribe la «ñ».

### El atajo del tablero lo abre y lo cierra
<!-- capability: keyboard-shortcuts; requirement: the-board-s-shortcut-opens-and-closes-the-board -->

El atajo del tablero abre el tablero «Agentes» y, si ya está abierto, lo cierra y vuelve a donde estabas; si la búsqueda está abierta, la cierra antes. No hace nada mientras hay abierto un diálogo, una hoja, o el explorador o el formulario de una tarea encima del tablero, para que no se pierda lo que estés escribiendo en ellos.

### Los atajos de pestaña
<!-- capability: keyboard-shortcuts; requirement: the-tab-shortcuts-move-between-the-open-window-s-tabs -->

Los atajos de pestaña recorren las pestañas del agente abierto. Una pestaña normal del navegador se queda Ctrl+Tab para cambiar entre sus propias pestañas y no se lo pasa al panel; en la app instalada puede llegar. Donde no llegue, se cambia por otra combinación en Ajustes › Atajos.

### Los atajos de número
<!-- capability: keyboard-shortcuts; requirement: the-number-shortcuts -->

Tres atajos llevan un número del 1 al 9 detrás de sus modificadores:

| Atajo | Por defecto |
|---|---|
| Ir al agente N del espacio | Ctrl+1…9 |
| Ir al espacio N | Ctrl+Shift+1…9 |
| Ir a la máquina N | Ctrl+Alt+Shift+1…9 |

Los modificadores [se pueden cambiar](#cambiar-los-modificadores-de-un-atajo-de-número). Ajustes › Atajos dice también que, al repetir el atajo de un espacio, se recorren sus agentes y terminales.

El espacio N es el que lleva ese número en la lista lateral, en la máquina que sea, y la máquina N, la que ocupa ese puesto en «Máquinas». Con «1 shop» en una máquina y «2 my-app» en otra, Ctrl+Shift+2 abre «my-app». Si el espacio de ese número no se ve, porque su máquina está sin conexión, el atajo no abre nada.

### El atajo de un espacio abre su primer agente
<!-- capability: keyboard-shortcuts; requirement: the-shortcut-of-a-space-opens-its-first-agent -->

Si lo que tienes abierto no es del espacio N, su atajo (Ctrl+Shift+N por defecto) abre el primer agente de ese espacio, por su número. Si no tiene ninguno, abre su terminal activo.

Cuentan todos los agentes y terminales que llevan el número N en la lista lateral, también los que cuelgan de un orquestador de otro espacio. Si en «3 docs» están el terminal «guide» y el agente «review», Ctrl+Shift+3 abre «review», aunque en la lista cuelgue de un agente del espacio 1.

### Repetir el atajo de un espacio recorre sus agentes y terminales
<!-- capability: keyboard-shortcuts; requirement: repeating-the-shortcut-of-a-space-goes-round-its-windows -->

Con un agente o un terminal del espacio N ya abierto, da igual cómo hayas llegado a él, el atajo de ese espacio pasa al siguiente por su número y del último vuelve al primero. En un espacio con el terminal «shell» y los agentes «plan» y «tests», pulsarlo cuatro veces desde otro espacio abre «plan», «tests», «shell» y otra vez «plan».

Cada uno cuenta una sola vez, tenga los paneles que tenga, y se abre en el que tenía seleccionado. Si el espacio tiene uno solo, se queda abierto en el mismo panel y lo siguiente que escribas va a él. Mantener las teclas pulsadas cuenta como una sola pulsación.

### La sección «Atajos» de Ajustes
<!-- capability: keyboard-shortcuts; requirement: the-atajos-settings-section -->

Ajustes › Atajos lista todos los atajos del panel con su combinación, escrita como la nombra el teclado del dispositivo. Búsqueda, plegar la lista, plegar los scratchpads, nota rápida, tablero «Agentes», pestaña siguiente y anterior, y dictado se cambian con «Cambiar» y pulsando la combinación nueva; de los atajos de número [se cambian los modificadores](#cambiar-los-modificadores-de-un-atajo-de-número). «Restablecer» devuelve cualquiera de ellos a su valor por defecto. Ajustes › Dictado nombra su atajo y lleva a «Atajos» para cambiarlo.

### Esperando la combinación nueva
<!-- capability: keyboard-shortcuts; requirement: waiting-for-a-new-combination -->

Mientras la sección espera una combinación, ningún atajo del panel actúa: pulsar el de la nota rápida no abre el diálogo, sino que se toma como la combinación nueva, o se rechaza si ya la usa otro. Escape deja de esperar sin cambiar nada.

### Dónde se guarda cada atajo
<!-- capability: keyboard-shortcuts; requirement: where-each-shortcut-is-kept -->

Los atajos de búsqueda, plegar, nota rápida, tablero «Agentes» y pestaña siguiente y anterior, y los modificadores de los atajos de número, se guardan en cada dispositivo, así que un ordenador puede usar teclas distintas de otro; uno que nunca los cambió usa los de su tipo (Mac o no). El del dictado lo guarda el servidor central y es el mismo en todos los dispositivos.

### Combinaciones que se rechazan
<!-- capability: keyboard-shortcuts; requirement: combinations-that-are-refused -->

La sección rechaza una combinación, dice por qué y deja la anterior cuando:

- escribiría en el terminal: no lleva Ctrl, Alt ni Cmd (F1–F12 sí valen solas);
- es Ctrl con una letra y nada más, que es del terminal (Ctrl+C, Ctrl+R…);
- es Ctrl con un número, reservado a los atajos de número;
- es Alt con un número del 1 al 5 y nada más, que elige el color en la nota rápida;
- otro atajo del panel ya la usa en ese dispositivo, incluidos el del dictado y los de número.

«Restablecer» se rechaza igual cuando otro atajo ya usa la combinación por defecto: el aviso dice cuál y desaparece cuando ese atajo cambia.

### Cambiar los modificadores de un atajo de número
<!-- capability: keyboard-shortcuts; requirement: the-modifiers-of-a-number-shortcut-change-not-its-numbers -->

En los atajos de número se cambian los modificadores, no los números. Se pulsa «Cambiar» y luego los modificadores nuevos con un número cualquiera del 1 al 9, y valen para los nueve: si en el atajo de un espacio pulsas Ctrl+Alt+4, la fila enseña Ctrl+Alt+1…9, Ctrl+Alt+2 va al espacio 2 y Ctrl+Shift+2 deja de hacer nada. Si pulsas otra tecla, la sección dice que falta un número y sigue esperando.

### Modificadores que se rechazan
<!-- capability: keyboard-shortcuts; requirement: modifiers-that-are-refused -->

La sección rechaza los modificadores nuevos de un atajo de número, dice por qué y deja los anteriores cuando:

- el número se escribiría: sin modificadores, solo con Shift y, en el Mac, con ⌥ o ⌥⇧, que escriben caracteres como «@»;
- los tiene ya otro atajo de número;
- otro atajo del panel, incluido el del dictado, los usa con un número: con la búsqueda en Alt+Shift+7, no valen Alt+Shift.

Fuera del Mac, Alt solo sí vale. Dentro de la nota rápida, Alt con un número del 1 al 5 sigue eligiendo el color.

### El dictado cede su combinación a otro atajo
<!-- capability: keyboard-shortcuts; requirement: the-dictation-gives-way-to-another-shortcut-with-its-combination -->

El atajo del dictado es el mismo en todos los dispositivos y los demás se guardan en cada uno, así que en alguno pueden coincidir. En ese dispositivo actúa solo el otro atajo, también si es uno de número: el dictado no empieza, y Ajustes › Atajos lo avisa. Por ejemplo, con la búsqueda y el dictado en Ctrl+Alt+Y, se abre la búsqueda.

En una ventana demasiado estrecha para las columnas, plegar la lista o los scratchpads no hace nada, así que con sus combinaciones sí se dicta.

### AltGr con un número escribe
<!-- capability: keyboard-shortcuts; requirement: altgr-with-a-number-types -->

AltGr con un número escribe su carácter en el terminal, tengan los modificadores que tengan los atajos de número. Con un teclado español en Windows y el atajo de un espacio en Ctrl+Alt+1…9, AltGr+2 escribe «@» y no abre ningún espacio. Por eso AltGr tampoco vale como modificador nuevo de esos atajos: la sección lo rechaza, dice por qué y sigue esperando.

## Búsqueda

### Las pestañas de la búsqueda
<!-- capability: palette; requirement: the-search-has-tabs-and-opens-on-the-windows -->

La búsqueda del panel, «Buscar», tiene cuatro pestañas: «Abiertos», «Acciones», «Ficheros» y «Ramas». Se abre siempre en «Abiertos», que encuentra los agentes y los terminales abiertos como hasta ahora, con los que te esperan primero, y sale al momento, sin pedir nada al servidor central. «Ficheros» y «Ramas» tratan del agente o el terminal que tienes a la vista, así que solo están cuando hay uno.

### Cambiar de pestaña
<!-- capability: palette; requirement: the-tabs-change-with-the-keyboard-and-by-touch -->

Tab pasa a la pestaña siguiente y Mayús+Tab a la anterior, dando la vuelta al llegar al final, sin salir del campo de texto. Lo que ya has escrito se conserva y filtra la pestaña nueva: con «aju» escrito en «Abiertos», Tab enseña las acciones que coinciden con «aju». En todas las pestañas, las flechas recorren los resultados y Enter elige uno. En el móvil se cambia tocando la pestaña, y las cuatro se ven enteras en una pantalla de 360 px.

### Buscar sin teclado
<!-- capability: palette; requirement: the-search-opens-without-a-keyboard -->

Además de con su [atajo](#atajos), la búsqueda se abre con la lupa de la barra de la lista y con «Buscar», en el menú «⋯» de un agente abierto. En Android, el botón atrás cierra la búsqueda y nada más: el agente que había debajo sigue abierto.

### Las acciones del panel
<!-- capability: palette; requirement: acciones-lists-the-panel-s-actions -->

«Acciones» lista lo que se puede hacer en el panel, y al elegir una acción se hace:

| Cuándo | Acciones |
|---|---|
| Siempre | «Nota rápida», «Cuadrícula», «Actividad», «Agentes» y «Ajustes › …», una por cada sección de los ajustes |
| Con alguna máquina conectada | «Nuevo espacio», una sola aunque haya varias máquinas: abre el diálogo con las carpetas de todas las conectadas |
| En el ordenador | «Plegar la lista» y «Plegar los scratchpads» |
| Con un agente o un terminal a la vista | «Nuevo agente en este espacio», «Ficheros cambiados» y «Explorar la carpeta del agente» |

Una acción que tiene atajo lo enseña a su lado, con la combinación que hayas puesto en ese dispositivo. Por ejemplo, escribir «atajos» y elegir «Ajustes › Atajos» abre los ajustes en esa sección.

### Ejecutar una automatización
<!-- capability: palette; requirement: acciones-runs-an-automation -->

«Acciones» tiene también una entrada por automatización, como «Ejecutar «Repaso diario»». Al elegirla pide confirmación, la lanza y dice el resultado, igual que «Ejecutar ahora» en los ajustes. Si las automatizaciones no se pueden leer, las demás acciones salen y funcionan.

### Encontrar un fichero
<!-- capability: palette; requirement: ficheros-finds-a-file-of-the-open-window -->

«Ficheros» busca por su ruta entre los ficheros del repositorio del agente abierto, aunque su panel esté en una subcarpeta, y al elegir uno lo abre en el visor. Encuentra también los ficheros nuevos sin commit, pero no los que git ignora ni los que ya se han borrado de la carpeta. Fuera de un repositorio busca en la carpeta del agente, sin los ficheros ocultos ni `node_modules`. Enseña como mucho 50 resultados, antes los que coinciden en el nombre del fichero que los que coinciden en sus carpetas, y no hace falta escribir las tildes: «guia de» encuentra `docs/Guía de uso.md`.

### Límites de la lista de ficheros
<!-- capability: palette; requirement: the-file-list-is-bounded-and-says-so -->

El servidor central lista como mucho 20 000 ficheros, y la búsqueda avisa cuando se han quedado algunos fuera. Los ficheros y las ramas se leen una sola vez cada vez que abres la búsqueda, al entrar por primera vez en su pestaña: al volver a ella salen al momento. Si la máquina no responde a tiempo, la pestaña dice por qué y las demás siguen funcionando.

### Comparar los cambios con una rama
<!-- capability: palette; requirement: ramas-compares-the-changes-with-a-branch -->

«Ramas» lista la rama de la que salió la del agente y las ramas de `origin` que ya conoce la máquina, sin actualizarlas desde el remoto. Al elegir una, «Ficheros cambiados» se abre en «Toda la rama» comparado con ella; con `master`, el subtítulo dice «desde origin/master». Si la carpeta del agente no está en un repositorio, la pestaña lo dice y no lista nada.

## Notificaciones

### Cuándo cuentas como que estás mirando
<!-- capability: push-notifications; requirement: only-a-terminal-showing-the-pane-counts-as-looking-at-it -->

Cuando Claude Code pregunta, pide permiso o termina en un panel, la máquina le dice al servidor central si ya lo estás viendo, y entonces no llega notificación. Solo cuenta una terminal conectada a la máquina que tenga ese panel delante: en el Mac, con Ghostty a la vista; en Linux, si se ha usado en los últimos 2 minutos. Una terminal que muestra otro agente, o que lleva más de 2 minutos sin usarse, no cuenta. La terminal web del panel nunca cuenta, aunque siga abierta con el móvil bloqueado o la pestaña en segundo plano: si la estás mirando, ya lo sabe el panel y no avisa.

### El ✅ de un panel terminado
<!-- capability: push-notifications; requirement: a-finished-pane-keeps-its-mark-unless-a-terminal-shows-it -->

Cuando Claude Code termina en un panel, el agente muestra ✅ hasta que lo ves. Si en ese momento una terminal conectada a la máquina tiene el panel delante, se entiende que ya lo has visto y el agente pasa directamente a 🤖. Tenerlo abierto solo en el terminal web no basta: el ✅ se queda.

### Una pausa a la espera de trabajo en segundo plano no avisa
<!-- capability: push-notifications; requirement: an-end-of-turn-that-waits-for-background-work-sends-no-notice -->

Claude Code a veces cierra el turno solo para esperar a algo que lo volverá a despertar: un subagente, un workflow, un monitor, un compañero de equipo (teammate) que no conste como parado, una sesión en la nube, una tarea MCP o la siguiente vuelta de un `/loop` o una espera programada. Eso no es terminar: no llega la notificación «Terminado» y el agente sigue en 🔨. Cuando Claude acaba de verdad, sin nada pendiente, llega un único aviso y el agente pasa a ✅. Solo cuentan como espera esos tipos de trabajo. Un comando en segundo plano, como un servidor de desarrollo, no cuenta: no termina nunca, y Claude sí puede estar esperándote. Tampoco cuentan el trabajo interno de Claude Code (como la consolidación de su memoria) ni un tipo de tarea que la máquina no conozca, porque nunca vuelven a despertar a Claude y el agente se quedaría en 🔨 sin aviso. Con una versión de Claude Code que no dice qué sigue en marcha, todo fin de turno avisa, como antes.

### Un compañero de equipo parado no retiene el aviso
<!-- capability: push-notifications; requirement: an-idle-teammate-does-not-hold-back-the-finish-notice -->

Los compañeros de equipo (teammates) de Claude Code siguen abiertos cuando acaban lo suyo. Uno que se ha quedado parado, al que has interrumpido o cuyo trabajo ha acabado en un error no retiene el aviso: si no queda nada más pendiente, al cerrar Claude su turno llega «Terminado» y el agente pasa a ✅. Sigue siendo así después de un `/clear`, que vacía la conversación pero deja abiertos a los compañeros.

Mientras alguno trabaja, el agente sigue en 🔨 y no llega notificación, aunque los demás estén parados. Un compañero parado que se pone con un mensaje nuevo vuelve a contar como trabajo pendiente, y también cuenta uno del que la máquina no sabe si trabaja. Si además hay un subagente, un workflow o una espera programada, el aviso espera a que acaben.

### Un texto por leer retiene el aviso
<!-- capability: push-notifications; requirement: an-end-of-turn-with-text-waiting-for-claude-code-sends-no-notice -->

Si, mientras Claude Code trabaja, le llega un texto, tuyo o de otro agente, y acaba el turno sin haberlo leído, empieza otro turno enseguida para leerlo. Ese primer final no avisa: su icono sigue en 🔨 y llega un solo «Terminado», el del último turno. Si leyó el texto dentro del mismo turno, avisa como siempre.

No retienen el aviso una orden en espera que empieza por `/` o `!`, como `/model`, un texto que quedó sin leer en una sesión que se cerró, ni una cola que la máquina no puede leer.

### Por qué un agente sigue en 🔨 sin avisar
<!-- capability: push-notifications; requirement: the-machine-records-what-held-back-a-finish-notice -->

Cada vez que un fin de turno se trata como una pausa, la máquina guarda para ese panel qué la retuvo: las tareas en segundo plano y las esperas programadas que van a despertar a Claude, y cuántos textos le quedan por leer. De los compañeros de equipo apunta, por su nombre, los que retienen el aviso, y deja fuera los parados. El registro está en la propia máquina, junto al estado del panel (un fichero `.pause`), y no lleva el texto de la respuesta de Claude. La siguiente pausa lo sustituye, y lo borran el final de verdad del turno y el cierre de la sesión de Claude Code. Así, si un agente se queda en 🔨 sin que llegue «Terminado», se puede ver qué estaba esperando.

### Seguir a los compañeros de equipo nunca bloquea a un agente
<!-- capability: push-notifications; requirement: following-the-teammates-never-holds-an-agent-back -->

Los hooks con los que la máquina sigue a los compañeros de equipo de Claude Code nunca frenan a un agente ni le añaden texto: sigue o se detiene igual que sin ellos. Vale también si la máquina vuelve a una versión anterior del kit, que no los conoce, y los hooks siguen en los ajustes de Claude Code.

### Por qué no llegó una notificación
<!-- capability: push-notifications; requirement: a-notice-the-hub-holds-back-leaves-a-log-line -->

Cada aviso que el servidor central recibe y no envía deja una línea `[push]` en su log con el motivo:

- ya lo has visto en la terminal, tienes el panel abierto en la web o lo tienes a la vista en el dispositivo donde estás trabajando;
- la máquina que avisa no está en el panel, por ejemplo porque la renombraste o la quitaste;
- se avisa en su lugar al agente que abrió a ese, sus propios agentes siguen trabajando o una apertura de su familia espera tu decisión (ver [Familias de agentes](#familias-de-agentes));
- el turno estaba esperando y, mientras tanto, lo viste o el agente volvió a trabajar;
- las notificaciones están silenciadas con la campana o es horario de descanso.

Si están silenciadas dentro del horario de descanso, la línea dice que están silenciadas. Así se puede saber por qué no llegó una notificación concreta.

### Antigravity trabaja y pregunta
<!-- capability: push-notifications; requirement: agy-s-work-and-questions-set-its-pane-s-state -->

Cuando `agy` empieza un turno o usa una herramienta, su panel pasa a 🔨, sin notificación. Cuando te pregunta algo con su herramienta de preguntas, el panel pasa a 🙋, sale en «Pendientes» y llega una notificación con la pregunta, por ejemplo «¿Qué base de datos uso?». Al responderla, vuelve a 🔨.

### Antigravity pide confirmar una herramienta
<!-- capability: push-notifications; requirement: agy-asking-to-confirm-a-tool-is-a-pane-that-needs-attention -->

Cuando la status line de `agy` dice que una herramienta espera tu confirmación, su panel pasa a 💬 y llega una notificación que la nombra: si pide ejecutar `npm test`, la notificación lo dice. Al confirmarla o rechazarla, el panel vuelve a 🔨.

### Antigravity termina su turno
<!-- capability: push-notifications; requirement: agy-finishing-its-turn-is-a-finished-pane -->

Cuando `agy` acaba su turno del todo, sin nada pendiente de continuar, su panel pasa a ✅, o a 🤖 si una terminal conectada a la máquina tiene el panel delante, igual que con Claude Code. La notificación lleva el último mensaje de `agy`, cortado a 200 caracteres: si acaba con «Tests en verde.», ese es el texto que llega.

### Una pausa de Antigravity no es el final del turno
<!-- capability: push-notifications; requirement: an-agy-pause-is-not-the-end-of-its-turn -->

Si `agy` se detiene sin haber acabado del todo, o con algo pendiente de continuar, como cuando un comando largo pasa a segundo plano, el agente sigue en 🔨 y no llega notificación, aunque su status line diga después que está parado. Así sigue hasta que `agy` empieza o termina otro turno: cuando acaba el comando y `agy` cierra su turno del todo, el agente pasa a ✅ y llega un único aviso.

### Interrumpir a Antigravity no avisa
<!-- capability: push-notifications; requirement: an-interrupted-agy-goes-idle-without-a-notice -->

Si interrumpes a `agy` en mitad de un turno, por ejemplo con Esc, no dice que haya terminado. Cuando su status line dice que está parado, sin ninguna pausa pendiente, el panel pasa a 🤖 y no llega notificación.

### Los botones de las notificaciones de Antigravity
<!-- capability: push-notifications; requirement: agy-s-notices-offer-the-options-on-screen-as-buttons -->

La notificación de una pregunta de `agy` con una sola respuesta, o de una herramienta que pide confirmación, trae como botones las opciones numeradas que `agy` muestra en pantalla, como las de Claude Code, salvo su opción de respuesta libre, «Write-in...». Con «1. PostgreSQL», «2. SQLite» y «3. Write-in...», la notificación ofrece «PostgreSQL» y «SQLite», y pulsar «SQLite» teclea `2` en el panel. Un botón solo teclea mientras el mismo menú sigue en pantalla: si ya respondiste en el terminal, no escribe nada.

### Los hooks del kit nunca bloquean a Antigravity
<!-- capability: push-notifications; requirement: agy-s-hooks-never-block-it -->

Los hooks y la status line que el kit le da a `agy` terminan siempre bien, con una respuesta vacía o válida, aunque en la máquina falten `jq`, tmux o el servidor central, y no esperan a que se envíe la notificación. Si algo falla, `agy` sigue como si no tuviera hooks.

### Copilot CLI trabaja, pregunta y pide permiso
<!-- capability: push-notifications; requirement: copilot-s-work-and-questions-set-its-pane-s-state -->

Cuando `copilot` empieza un turno o usa una herramienta, su panel pasa a 🔨, sin notificación, también con el primer mensaje de una sesión recién reanudada. Cuando te pregunta algo, el panel pasa a 🙋, sale en «Pendientes» y llega una notificación con la pregunta, por ejemplo «¿Qué color?»; al responderla, vuelve a 🔨. Cuando pide permiso, por ejemplo para ejecutar una orden, el panel pasa a 💬 y llega una notificación.

### Copilot CLI termina su turno
<!-- capability: push-notifications; requirement: copilot-finishing-its-turn-is-a-finished-pane -->

Cuando `copilot` acaba su turno, su panel pasa a ✅, o a 🤖 si una terminal conectada a la máquina tiene el panel delante, igual que con Claude Code. La notificación lleva el último mensaje de `copilot`, cortado a 200 caracteres: si acaba con «Tests en verde.», ese es el texto que llega.

### Los botones de las notificaciones de Copilot CLI
<!-- capability: push-notifications; requirement: copilot-s-notices-offer-the-options-on-screen-as-buttons -->

La notificación de una pregunta de `copilot` con una sola respuesta, o de un permiso, trae como botones las opciones que muestra en pantalla, como las de Claude Code, salvo la última, la de respuesta libre, «Other (type your answer)». Una opción propia que empiece por «Other», como «Other framework», sí tiene su botón. En un panel estrecho, una pregunta o una opción partida en varias filas llega como un solo texto. Si encima de la pregunta sigue a la vista una lista numerada, por ejemplo la de un mensaje tuyo, sus líneas no salen como botones.

- En un permiso, pulsar «Yes» teclea el número de esa opción, `1`. «No» admite además una nota, así que el servidor central teclea su número, `2`, y pulsa Enter cuando la pantalla enseña el cursor en esa opción sin ninguna nota escrita.
- En una pregunta, el servidor central baja o sube con las flechas desde la opción marcada hasta la que elegiste y pulsa Enter: con «rojo» marcada, pulsar «verde» baja una y la acepta. Nunca teclea un número, aunque el texto de las opciones lo lleve, como «3. azul». Si la pregunta solo tiene una opción propia, la notificación trae ese único botón.
- Si el servidor central no distingue las opciones de una pregunta, la notificación llega sin botones.

Un botón solo actúa mientras el mismo menú sigue en pantalla: si ya respondiste en el terminal, no pulsa nada.

### Los hooks del kit nunca bloquean a Copilot CLI
<!-- capability: push-notifications; requirement: copilot-s-hooks-never-block-it -->

`copilot` rechaza una herramienta cuando falla uno de sus hooks, así que los que le da el kit terminan siempre bien, con una respuesta vacía o válida, y no esperan a que se envíe la notificación. Es así aunque en la máquina falten `jq`, tmux o el servidor central, aunque se haya borrado el clon del kit o aunque haya vuelto a una versión sin Copilot CLI: la herramienta se ejecuta y `copilot` sigue como si no tuviera hooks.

### Un botón solo responde a la petición de su notificación
<!-- capability: push-notifications; requirement: an-answer-button-answers-only-the-request-its-notice-was-about -->

Al pulsar un botón de una notificación, el servidor central solo teclea en el panel si sigue en pantalla la misma petición de la que avisaba, sea de Claude Code, de `agy` o de `copilot`. Si ya la respondiste en el terminal y ahora hay otra, no escribe nada y dice que la pregunta ya no está: un «Yes» a `touch uno.txt` nunca acepta `touch dos.txt`, aunque la pregunta y las opciones sean iguales.

Dos peticiones son la misma solo si coincide todo lo que muestran sus recuadros: lo que se pide (la orden, el cambio en un fichero, la carpeta), la pregunta y cada opción, con su texto y su descripción completos. Basta un espacio para distinguirlas: `rm -r build/tmp` no es `rm -r build /tmp`. Lo único que no cuenta es el tiempo que le queda a la petición cuando Claude Code lo va descontando en el recuadro. Si el recuadro no cabe en el panel, se comparan las filas que se ven y el número de líneas ocultas.

### Un botón sirve mientras su petición espera
<!-- capability: push-notifications; requirement: an-answer-button-works-while-its-request-waits -->

Mientras la petición sigue esperando, los botones de su notificación la responden, aunque la conversación de encima cambie o hayas movido el cursor a otra opción en el terminal. Si Claude Code sigue contando los segundos de una herramienta y añade filas sobre el recuadro del permiso, pulsar «Yes» teclea `1` igualmente. Lo mismo pasa con un permiso con cuenta atrás: si el recuadro decía que se bloquearía en 0:46 y pulsas «Yes» 20 segundos después, la respuesta llega. Vale también en un panel estrecho. La excepción es un panel que en ese momento no admite respuestas, como cuenta la sección siguiente.

### Un botón no teclea en un panel que no admite respuestas
<!-- capability: push-notifications; requirement: an-answer-button-types-nothing-into-a-window-that-takes-no-answer -->

Si el panel está en el modo de copia de tmux, por ejemplo porque has subido por el terminal, o el servidor central está tecleando otra cosa en él, como una respuesta que acabas de dar desde el tablero «Agentes», el botón de una notificación no escribe nada y abre el panel en twb para que contestes allí.

Tampoco envía nunca un texto tuyo a medias: si en el «No» de un permiso de Copilot CLI habías empezado una nota, la nota se queda como estaba, sin enviar, y se abre el panel. Y si el cursor está en la fila para responder con tus palabras, todavía vacía, el servidor central lo saca de ella antes de teclear el número de la opción que elegiste.

### Una pregunta con varias respuestas llega sin botones
<!-- capability: push-notifications; requirement: a-notice-of-a-question-with-several-answers-has-no-answer-buttons -->

La notificación de una pregunta que admite varias respuestas lleva la pregunta, pero ningún botón, sea de Claude Code, de Antigravity o de Copilot CLI: un botón solo podría marcar una casilla o enviar lo que ya estuviera marcado. Se contesta en el tablero «Agentes» o en su terminal, que es lo que abre la notificación.

### Los botones de las notificaciones de Claude Code son sus opciones
<!-- capability: push-notifications; requirement: claude-code-s-notices-offer-only-options -->

La notificación de una pregunta de Claude Code con una sola respuesta trae como botones las opciones de la pregunta, sin la fila para responder con tus palabras: con «Rojo», «Verde» y «Type something else», los botones son «Rojo» y «Verde». Si la pregunta no cabe en su panel, el servidor central la lee entera, igual que para el tablero «Agentes»: en un panel bajo que solo enseña dos de cinco opciones, también puedes pulsar el botón de la última. Cuando no puede leerla entera, por ejemplo porque una terminal muestra ese panel, la notificación llega sin botones, para no ofrecer unas pocas opciones como si fueran todas.

### Horario de descanso: la franja
<!-- capability: push-notifications; requirement: the-quiet-window-silences-push-notifications-on-its-days -->

En ⚙️ Ajustes › Notificaciones se elige una franja (por ejemplo, de 22:00 a 08:00) y los días en que se aplica. Mientras el horario está activado, dentro de esa franja el servidor central no envía ninguna notificación push, a ningún dispositivo. Si la franja acaba antes de empezar, cruza la medianoche y cuenta para el día en que empieza: marcar el viernes silencia del viernes a las 22:00 al sábado a las 08:00, pero no la noche del sábado. El minuto de inicio ya está dentro y el de fin ya no: a las 21:59 y a las 08:00 la notificación llega. Las horas son las del servidor central, como las de las automatizaciones.

### Horario de descanso: días enteros
<!-- capability: push-notifications; requirement: a-whole-quiet-day-silences-push-notifications-all-day -->

Además de la franja, se pueden marcar días enteros, por ejemplo los fines de semana. Esos días no llega ninguna notificación push de 00:00 a 24:00, diga lo que diga la franja. El día siguiente vuelve a avisar desde las 00:00, salvo que la franja también lo cubra.

### Qué silencia el horario de descanso
<!-- capability: push-notifications; requirement: the-quiet-schedule-covers-every-push-except-the-test -->

El horario silencia todas las notificaciones push: las 🙋 preguntas, los 💬 permisos y los ✅ turnos terminados de Claude Code, los avisos de que una automatización no se ha podido lanzar y los mensajes y los lanzamientos de agentes que esperan tu decisión. Solo cambia lo que llega al móvil: los iconos de los agentes, los pendientes (también esos mensajes y lanzamientos) y la Actividad siguen igual, así que al volver ves todo lo que pasó. La notificación de prueba de «Enviar prueba» llega siempre, para comprobar que las notificaciones funcionan aunque sea de noche.

### Desactivar el horario de descanso
<!-- capability: push-notifications; requirement: turning-the-quiet-schedule-off-keeps-it -->

El horario se activa y se desactiva con su interruptor. Desactivado, las notificaciones llegan como si no hubiera horario, pero la franja, sus días y los días enteros se guardan: al activarlo otra vez vuelven tal cual estaban.

### Una franja necesita dos horas distintas
<!-- capability: push-notifications; requirement: a-quiet-window-must-start-and-end-at-different-times -->

Una franja que empieza y acaba a la misma hora (de 08:00 a 08:00) no se guarda: la pantalla explica que la franja no puede empezar y acabar a la misma hora, y el servidor central se queda con el horario que tenía. Lo mismo pasa con una hora o un día que no son válidos.

### Silenciar las notificaciones un rato
<!-- capability: push-notifications; requirement: the-owner-can-mute-push-notifications-for-a-while -->

Para una reunión o una siesta, la campana de la barra superior silencia las notificaciones push sin tocar el horario de descanso. Al pulsarla sale un menú para elegir cuánto tiempo: 1, 2, 3 o 5 horas, o hasta nuevo aviso. El silencio lo guarda el servidor central y vale para todos los dispositivos: si silencias desde el móvil, el ordenador también lo muestra y ninguno recibe notificaciones. La hora de fin la calcula el servidor central con su propio reloj, y al llegar el silencio se acaba solo: si silencias 1 hora a las 15:00, una pregunta de Claude Code a las 16:00 ya avisa. Con «Hasta nuevo aviso» no acaba hasta que lo quitas.

### La campana dice hasta cuándo y se quita con un toque
<!-- capability: push-notifications; requirement: the-mute-button-says-until-when-and-unmutes-with-one-tap -->

Mientras dura el silencio, la campana aparece tachada y dice hasta cuándo: «Silenciadas hasta las 18:00», «hasta mañana a las 02:00» o «hasta nuevo aviso». Un toque en ella quita el silencio al momento, en todos los dispositivos, y las notificaciones vuelven a llegar desde ese instante. Cuando el silencio acaba solo, la campana deja de estar tachada a esa hora, sin recargar el panel.

### Qué silencia la campana
<!-- capability: push-notifications; requirement: the-mute-covers-every-push-except-the-test -->

El silencio calla lo mismo que el horario de descanso: las 🙋 preguntas, los 💬 permisos y los ✅ turnos terminados de Claude Code, los avisos de que una automatización o un mensaje programado no se han podido lanzar, y los mensajes y los lanzamientos de agentes que esperan tu decisión, que siguen en «Pendientes». Los iconos de los agentes, los pendientes y la Actividad siguen igual, así que el error de una automatización se ve en la Actividad aunque no llegue al móvil. La notificación de prueba de «Enviar prueba» llega siempre.

### Los avisos llegan solo al dispositivo que usas
<!-- capability: push-notifications; requirement: every-notice-goes-only-to-the-device-where-the-owner-is -->

Con «Silenciar mientras lo uso», mientras trabajas en un dispositivo las notificaciones llegan solo a él, traten de lo que traten: la pregunta de un agente, un mensaje que espera tu decisión, una automatización que no se ha podido lanzar o el cambio de una cuenta. Si estás en el ordenador con twb oculto, el aviso sale ahí y el móvil no suena. Si trabajas en dos ordenadores a la vez, llega a los dos.

Cuando no estás en ninguno, o donde estás no tienes activadas las notificaciones, llegan a todos los dispositivos que las tengan. El silencio de la campana y el horario de descanso mandan siempre: mientras duran, no llega ninguna, tampoco al dispositivo que usas.

### Con twb a la vista no te avisa de lo que ya enseña
<!-- capability: push-notifications; requirement: the-app-in-view-replaces-the-notices-it-shows -->

Mientras trabajas en un dispositivo con twb a la vista, no llega a ninguno la notificación de lo que ya ves en «Pendientes» o en «Actividad»: un agente que pregunta, un mensaje o un lanzamiento que espera tu decisión, una automatización que ha fallado. Es así aunque en ese dispositivo no tengas activadas las notificaciones.

Lo que no sale en ninguna de las dos listas sí llega, y solo al dispositivo que usas: por ejemplo, un turno terminado cuyo agente ya está en 🤖, o la pregunta de un agente de una máquina que acaba de perder la conexión. Si twb está a la vista en un ordenador en el que no estás, no cuenta: el aviso llega a todos los dispositivos.

### Si el dispositivo que usas no recibe el aviso, va a todos
<!-- capability: push-notifications; requirement: a-notice-the-owner-s-device-does-not-take-goes-to-every-device -->

Si un aviso enviado solo al dispositivo que usas no se puede entregar, por ejemplo porque su navegador ya no está suscrito, el servidor central lo manda a todos los que tienen activadas las notificaciones. Sigue siendo el mismo aviso: al resolverlo, se cierra en todos los que lo enseñan.

No hay segundo envío si entretanto lo has resuelto, has silenciado las notificaciones, ha empezado el horario de descanso o has puesto a la vista twb, que ya lo enseña.

### La notificación de prueba llega al dispositivo que la pide
<!-- capability: push-notifications; requirement: the-test-notification-ignores-where-the-owner-is -->

«Enviar prueba» manda la notificación al dispositivo en el que lo pulsas, aunque tengas twb a la vista o estés trabajando también en otro.

### «Silenciar mientras lo uso» vale para todas las pestañas
<!-- capability: push-notifications; requirement: silencing-while-at-a-device-holds-in-every-tab -->

Si tienes twb abierto en varias pestañas o ventanas del mismo navegador, activar o desactivar «Silenciar mientras lo uso» en una vale al momento para las demás, sin recargarlas: su interruptor cambia también, y todas empiezan o dejan de decirle al servidor central que estás en ese dispositivo. Solo la pestaña en la que lo activas pide el permiso del navegador.

Si lo desactivas mientras otra pestaña aún está empezando a detectar si estás, esa se queda desactivada, sin mostrar ningún error. Y si el navegador había retirado el permiso, al activarlo de nuevo en una pestaña y concederlo vuelve a funcionar también en las demás.

### El log dice a qué dispositivo fue cada aviso
<!-- capability: push-notifications; requirement: the-log-says-where-the-owner-s-presence-sent-a-notice -->

Cuando el dispositivo que usas decide adónde va una notificación, el log del servidor central lo cuenta en una línea `[push]` con el título del aviso:

- no se envía porque tienes twb a la vista, con el nombre del dispositivo;
- va solo a donde estás, con el nombre de cada dispositivo;
- no ha llegado al dispositivo donde estás y se envía a todos.

La notificación de prueba no deja ninguna de estas líneas.

### Las notificaciones llegan se llame como se llame la máquina
<!-- capability: push-notifications; requirement: every-push-carries-a-topic-the-push-services-accept -->

Los servicios que entregan las notificaciones a cada navegador, como el de Apple en el iPhone, rechazan un aviso si la etiqueta con la que se agrupa no cumple su formato. El servidor central envía siempre una etiqueta válida, sea cual sea el nombre de la máquina y del agente: una pregunta de Claude Code en una máquina llamada `mac-mini`, o en una con un nombre muy largo, se envía con una etiqueta que esos servicios aceptan.

### Sin conexión, solo espera el último aviso de cada agente
<!-- capability: push-notifications; requirement: a-pending-push-is-replaced-only-by-a-newer-one-with-its-tag -->

Si el móvil está sin conexión, el servicio de notificaciones guarda solo el último aviso pendiente de cada agente: si un mismo agente avisa dos veces, el segundo sustituye al primero. Los avisos de otro agente nunca se pierden por eso, aunque los dos sean de la misma máquina y su nombre sea muy largo.

### El aviso de un agente se cierra cuando ya no te espera
<!-- capability: push-notifications; requirement: a-window-s-notice-closes-once-its-pane-no-longer-waits -->

La notificación de una pregunta, de un permiso o de un turno terminado se cierra en todos los dispositivos que la enseñan en cuanto su panel deja de esperarte, lo resuelvas donde lo resuelvas: si contestas en el terminal del ordenador, desaparece del móvil. También se cierra si el turno terminado lo ves en otro dispositivo, si el panel se cierra o si tmux se reinicia en esa máquina.

#### Cuándo se queda

Abrir el panel en otro dispositivo sin contestar no la cierra. La de un permiso sigue mientras su menú esté en pantalla, aunque entretanto trabaje un subagente del mismo panel, y una pregunta que se convierte en permiso, o al revés, sigue esperando. Si el servidor central pierde la conexión con la máquina, la notificación se queda hasta que la máquina vuelva y su panel ya no te espere.

### Un permiso sigue en «Pendientes» mientras su menú está en pantalla
<!-- capability: push-notifications; requirement: a-pane-waits-for-the-owner-while-its-permission-menu-is-on-screen -->

Cuando un agente te pide permiso, muestra 💬 y sigue en «Pendientes» mientras el menú del permiso esté en pantalla, aunque entretanto trabaje un subagente del mismo panel, también si empieza justo después de la petición. Al contestar, si sigue trabajando, pasa a 🔨 y sale de «Pendientes».

Si el servidor central se reinicia con el permiso sin contestar, el agente vuelve a salir en «Pendientes», sin otra notificación. Y si en algún momento no puede leer la pantalla del panel, no lo quita de la lista.

### Los avisos que guarda «Actividad» se cierran al abrirla
<!-- capability: push-notifications; requirement: a-notice-kept-in-actividad-closes-when-the-owner-opens-actividad -->

Hay avisos que no esperan respuesta y quedan en «Actividad»: una automatización o un mensaje programado que no se ha podido lanzar, el límite o el cambio de una cuenta, un worktree que no se ha podido borrar. Su notificación se cierra en todos los dispositivos al abrir «Actividad» en cualquiera de ellos. Abrir el panel sin entrar en «Actividad» no la cierra.

Si el aviso llega con «Actividad» ya abierta, no se cierra al llegar, por si no estás delante: se cierra cuando vuelves a esa página o la usas, al mover el ratón, pulsar una tecla o tocarla.

### El panel cierra los avisos resueltos de su dispositivo
<!-- capability: push-notifications; requirement: the-panel-closes-its-device-s-resolved-notices -->

Mientras está conectado, el panel cierra en su dispositivo cada notificación ya resuelta, esté o no a la vista, y al abrirse o reconectarse cierra las que se resolvieron entretanto. Funciona en cualquier navegador que reciba notificaciones, también en el iPhone y en Firefox: si contestas una pregunta en el ordenador, su notificación se cierra al abrir el panel en el iPhone, y la de un permiso que sigue esperando se queda. Si contestas antes de que la notificación llegue a salir, se cierra nada más aparecer.

No toca las que siguen pendientes, tampoco cuando el servidor central se reinicia, ni una recién llegada de la que el panel aún no sabe nada, ni la notificación de prueba.

### Con el panel cerrado, los avisos resueltos también se cierran
<!-- capability: push-notifications; requirement: a-resolved-notice-closes-on-a-phone-with-the-panel-closed -->

En los navegadores que reciben las notificaciones a través de Google, como Chrome en Android y en el ordenador, una notificación resuelta se cierra aunque el panel esté cerrado: el servidor central manda un aviso que no enseña nada y solo la cierra. Lo recibe cada dispositivo al que se envió la notificación, salvo los que ya han dicho que no la muestran, por ejemplo porque pulsaste en ellos uno de sus botones. Si el servicio de Google falla un momento, el servidor central lo intenta de nuevo.

En los demás, como el iPhone, la notificación se queda hasta que abres el panel. La campana y el horario de descanso no retienen estos cierres: una pregunta contestada de noche también desaparece de un móvil Android.

### Cerrar un aviso nunca se lleva otro más nuevo
<!-- capability: push-notifications; requirement: closing-a-notice-never-takes-a-newer-one-with-it -->

Al resolver una notificación se cierran solo ella y las anteriores del mismo agente. Si contestas una pregunta en el ordenador y el agente hace otra enseguida, el móvil acaba enseñando la segunda. Y si el móvil estaba sin conexión cuando contestaste, la notificación que tenía pendiente ya no llega a salir al conectarse, mientras que una más nueva que esté esperando no se pierde.

## Actividad

### Los eventos iguales y seguidos, en una fila
<!-- capability: activity; requirement: equal-events-in-a-row-show-as-one-row -->

«Actividad» junta en una sola fila los eventos iguales que van seguidos en la lista que estás viendo. Si el mismo agente pide permiso cuatro veces sin que pase nada entre medias, sale una fila 💬 con `×4` y «10:02–10:20».

| Eventos | Cuándo son iguales |
|---|---|
| Preguntas, permisos y turnos terminados | Son del mismo tipo y del mismo panel de la misma máquina |
| Ejecuciones saltadas y errores | Son del mismo tipo, de la misma máquina y del mismo origen, con el mismo nombre |

Cualquier otro evento entre dos iguales los separa, y también el cambio de día. Como cuenta lo que se ve con el filtro elegido, dos saltos de una automatización con un turno terminado entre ellos salen separados en «Todo» y juntos, con `×2`, en «Tareas».

### Lo que nunca se agrupa
<!-- capability: activity; requirement: some-events-are-never-grouped -->

Los lanzamientos, los avisos de las cuentas, los mensajes entre agentes y los borrados de worktrees tienen siempre su propia fila, aunque vayan seguidos: dos tareas lanzadas una detrás de otra en el mismo espacio son dos filas, y cada una abre su agente.

### Qué enseña una fila agrupada
<!-- capability: activity; requirement: a-group-shows-its-newest-event-its-count-and-its-time-range -->

La fila lleva el icono y el título del evento más reciente, cuántos son (`×2`) y las horas del primero y del último, con las fechas completas al pasar el ratón. Si todos los eventos dicen lo mismo, enseña ese texto; si no, el genérico: «Terminó tras 3 min» y «Terminó tras 12 min» quedan en «Terminó». Un evento suelto se ve como siempre, sin número.

### Abrir y desplegar una fila agrupada
<!-- capability: activity; requirement: a-group-opens-its-window-and-expands-apart -->

Tocar la fila abre el agente del evento más reciente. Un botón aparte la despliega o la pliega: enseña cada evento con su hora y su texto, y cada uno abre el suyo. Si llega otro evento igual mientras está desplegada, sigue desplegada, con un evento más.

## Foco del terminal

### Al abrir un agente, escribes directamente en él
<!-- capability: terminal-focus; requirement: opening-a-window-on-a-computer-gives-its-terminal-the-focus -->

En el ordenador, al abrir un agente, su terminal recibe el teclado: lo siguiente que escribes llega a tmux sin hacer antes clic en el terminal. Da igual desde dónde lo abras (la lista de espacios y agentes, sus tarjetas, el rail, la cuadrícula, la búsqueda, la actividad, la franja de límites de uso, las pestañas de los paneles o los atajos de número, Ctrl+1…9 por defecto) y si es del espacio que ya ves o de otro. Un agente que acabas de crear, también desde Trello, recibe el teclado en cuanto aparece. Donde Claude Code espera un mensaje, nada tapa su caja de entrada y la primera letra que escribes aparece en ella.

### Una hoja abierta conserva el teclado
<!-- capability: terminal-focus; requirement: an-open-sheet-or-dialog-keeps-the-focus-when-a-window-opens -->

Si un agente se abre mientras tienes abierta una hoja o un diálogo del panel, como «Ajustes», el teclado se queda en la hoja. Pasa, por ejemplo, cuando un agente recién creado tarda unos segundos en aparecer y entretanto has abierto «Ajustes»: el panel muestra el agente detrás, pero lo que escribes sigue yendo al campo de «Ajustes».

### Volver al terminal con un clic en su agente
<!-- capability: terminal-focus; requirement: clicking-the-window-already-open-gives-the-focus-back-to-its-terminal -->

En el ordenador, un clic en el agente que ya tienes abierto, o su atajo de número (Ctrl+1…9 por defecto), devuelve el teclado a su terminal, por ejemplo después de usar un botón de la lista. El terminal no se recarga: conserva lo que mostraba y el panel que tenías seleccionado, si hay varios. Lo que tenías escrito en la caja de Claude Code sigue ahí, y la siguiente letra se añade a ello.

### En el móvil no se abre el teclado
<!-- capability: terminal-focus; requirement: opening-a-window-leaves-the-on-screen-keyboard-as-it-was-on-a-touch-device -->

En el móvil y la tableta, abrir un agente no saca el teclado en pantalla, para no tapar la mitad de lo que muestra el terminal. Para escribir, basta con tocar el terminal mientras muestra el final del panel. Si has subido para leer, el toque no saca el teclado: solo hace clic en lo que tocas (ver [Toques en el terminal](#toques-en-el-terminal)).

## Toques en el terminal

### Un toque hace clic en el panel
<!-- capability: terminal-touch; requirement: a-tap-clicks-the-pane -->

En el móvil y la tableta, tocar el terminal hace clic en esa celda, igual que un clic del ratón en el ordenador. Así se puede usar desde el móvil lo que responde a clics: en Claude Code a pantalla completa, al subir para leer queda fija arriba la vista previa de tu último mensaje, y tocarla te lleva a él. Si hay varios paneles, tocar otro lo selecciona.

El clic solo sale cuando tmux tiene el ratón activado (`mouse on`, como lo deja el kit). Con el ratón desactivado, el toque no hace clic y solo saca el teclado al final del panel.

### Enlaces, escritura y selección siguen igual
<!-- capability: terminal-touch; requirement: a-tap-on-a-link-or-on-the-line-being-typed-sends-no-click -->

Un toque en un enlace lo abre y no hace clic. Mientras escribes en el terminal, con el teclado fuera y el terminal al final, un toque en la línea que escribes lleva el cursor a ese punto con las flechas, también justo después de cargar la página, y no hace clic; vale igual para una orden que escribes en una terminal. Con la caja de Claude Code en pantalla, eso vale solo dentro de la caja y sus líneas: un toque fuera de ella hace lo mismo que con el teclado guardado, así que tocar una fila del menú de comandos o de archivos que Claude Code abre encima de la caja la elige, y el teclado sigue fuera. Si tienes texto seleccionado con una pulsación larga, el siguiente toque solo quita la selección.

### Dos toques seguidos hacen un solo clic
<!-- capability: terminal-touch; requirement: a-quick-second-tap-sends-no-click -->

Un toque que llega menos de medio segundo después de un clic no hace otro clic. Así tmux nunca toma dos toques rápidos por un doble clic, que en un panel sin ratón copiaría la palabra y sacaría el panel del modo copia. Lo demás que hace ese toque (abrir un enlace, sacar el teclado, mover el cursor) no cambia, y un toque un momento después vuelve a hacer clic.

## Desplazamiento lateral del terminal

### Deslizar el dedo de lado desplaza lo que no cabe
<!-- capability: terminal-side-scroll; requirement: a-sideways-finger-drag-scrolls-sideways -->

Claude Code a pantalla completa corta con «…» las tablas y los bloques de código más anchos que el terminal. En el móvil y la tableta, deslizar el dedo de lado sobre ellos los desplaza a la vez que el dedo: hacia la izquierda se ve lo que queda más a la derecha, y hacia la derecha se vuelve a la primera columna. El gesto no hace clic y deja el teclado en pantalla como estaba, fuera o guardado.

Funciona cuando el programa del panel recibe el ratón. Con el ratón de tmux desactivado (`mouse off`), una tabla de Claude Code se desplaza igual, porque Claude Code lo pide por su cuenta, y en un terminal normal el gesto no hace nada. Deslizar desde el borde de la pantalla sigue abriendo los cajones laterales, sin mover lo que hay en el terminal.

### Cada gesto del dedo va en una sola dirección
<!-- capability: terminal-side-scroll; requirement: a-finger-drag-keeps-its-direction -->

Un arrastre sobre el terminal desplaza arriba y abajo o de lado, según hacia dónde se haya movido más el dedo al empezar, y sigue así hasta que lo levantas. Si deslizas una tabla de lado y el dedo se te va un poco hacia abajo, la conversación no se mueve; si subes por la conversación y el dedo se desvía, la tabla se queda en su sitio.

Apoyar un segundo dedo termina el arrastre. Desde ese momento el terminal no se desplaza ni hace clic hasta que levantas todos los dedos, así que el dedo que queda tras un pellizco no mueve nada.

### En el ordenador, con el trackpad o la rueda
<!-- capability: terminal-side-scroll; requirement: a-sideways-wheel-scrolls-sideways-on-a-computer -->

En el ordenador, mover dos dedos de lado en el trackpad, usar la rueda lateral del ratón o girar la rueda con Mayús desplaza de lado la tabla o el bloque de código que está bajo el puntero. Con Mayús, girar la rueda hacia abajo enseña lo que queda más a la derecha. El gesto lateral del trackpad sobre el terminal no hace que el navegador vuelva a la página anterior. Como con el dedo, hace falta que el programa del panel reciba el ratón.

El gesto también toma una sola dirección, la que más se haya movido al empezar, y la mantiene hasta que hace una pausa. Un gesto lateral lento que se desvía un poco hacia abajo solo mueve la tabla, y al desplazarte arriba y abajo con una ligera desviación solo se mueve la conversación, como siempre.

## Cuentas de Claude

### Dónde se cambia la cuenta en cada máquina
<!-- capability: claude-accounts; requirement: the-hub-uses-the-store-the-machine-s-claude-code-reads -->

Al cambiar de cuenta una máquina desde el panel, el servidor central escribe el login donde lo lee el Claude Code de esa máquina. En Linux es el fichero de credenciales de Claude Code. En un Mac, Claude Code lo guarda en el Llavero cuando puede llegar a él, lo que ocurre si su tmux arrancó desde el Terminal del escritorio. El Llavero no contesta a una conexión SSH, así que el servidor central pregunta primero por SSH y, si no contesta, a través del tmux de la máquina. Solo usa el fichero cuando el Llavero no contesta de ninguna de las dos formas, como pasa con un tmux arrancado fuera del escritorio. Así, los Claudes del Mac, también los que se abren después, pasan a la cuenta nueva. Ninguna credencial aparece en las órdenes que ejecuta tmux.

### La cuenta de los Claude de los paneles
<!-- capability: claude-accounts; requirement: the-hub-uses-the-claude-code-folder-of-the-machine-s-tmux-sessions -->

El panel lee y cambia la cuenta de los Claude Code que se ejecutan en el tmux de cada máquina. Si ese tmux les da otra carpeta de configuración (la variable `CLAUDE_CONFIG_DIR`), el servidor central usa la de esa carpeta: su login, su configuración y, en un Mac, el elemento del Llavero que Claude Code tiene para ella. La carpeta por defecto (`~/.claude`) se queda como estaba, porque puede ser la de otro Claude Code de la máquina que no se ejecuta en ese tmux. Sin esa variable, o sin tmux en marcha, todo funciona como antes, con la carpeta por defecto.

### En el Mac solo se toca el Llavero
<!-- capability: claude-accounts; requirement: a-keychain-switch-writes-only-the-keychain -->

Cuando un Mac guarda el login en el Llavero, el cambio de cuenta escribe solo ahí y conserva lo demás que guarda (los tokens de los servidores MCP). El contenido del fichero de credenciales se queda como estaba: cada login solo se puede renovar una vez con el mismo token, y una segunda copia que renovase otro Claude dejaría sin sesión a los del Llavero. Lo único que cambia del fichero, si existe, es su fecha, que es lo que mira un Claude ya abierto para volver a leer su login. Así, los Claude que estaban trabajando pasan a la cuenta nueva en su siguiente petición, en lugar de seguir horas con la anterior. Si el fichero no existe, no se crea. El Llavero se escribe antes que la configuración de Claude Code: si rechaza la escritura, el panel muestra el error y la máquina sigue exactamente como estaba, también la fecha del fichero.

### Cada login en su cuenta
<!-- capability: claude-accounts; requirement: every-login-is-filed-under-the-account-it-belongs-to -->

Antes de leer los límites de una cuenta con un login, o de dar un login a una máquina, el servidor central pregunta a Anthropic de qué cuenta es, salvo que ya lo haya confirmado y el login no haya cambiado. La configuración de Claude Code de una máquina puede nombrar una cuenta mientras su login es de otra. Por eso, un login guardado en la cuenta equivocada se mueve a la suya, que aparece en el panel si no existía, y la máquina que lo usa se muestra en esa cuenta. Así, una cuenta deja de mostrar los límites de otra.

- Cuando la máquina renueva su login, sigue en la cuenta a la que se movió, y el servidor central no guarda la copia anterior, que ya no sirve.
- Si se cambia esa máquina desde el panel a la cuenta que nombra su configuración, el cambio escribe un login de esa cuenta.
- Un `/login` a mano con otra cuenta lleva la máquina a esa cuenta, y el login que tenía vuelve al servidor central para usarlo en otra máquina. Si el `/login` es con la misma cuenta que ya nombra la configuración, no se distingue de una renovación, y el login anterior se pierde.
- Un login confirmado no se vuelve a preguntar cada pocos minutos. El de una máquina con la sesión caducada espera a que la máquina lo renueve, sin que el servidor central lo use mientras tanto.

### Sesiones libres de cada cuenta
<!-- capability: claude-accounts; requirement: the-account-s-row-shows-its-spare-logins -->

En la franja de límites, cada cuenta muestra junto a su nombre y su plan cuántas sesiones libres guarda de ella el servidor central: los logins que no usa ninguna máquina, que son los que permiten pasar una máquina a esa cuenta, a mano o con el cambio automático. Se ve como un número pequeño (`·2`), también en el móvil, y el tooltip lo dice con palabras («2 sesiones libres», «1 sesión libre»). Una cuenta sin sesiones libres, como la que solo usa una máquina, no muestra nada. El número cambia en cuanto una máquina toma una sesión o devuelve la suya.

### Otra sesión de una cuenta
<!-- capability: claude-accounts; requirement: an-account-s-menu-adds-a-login-of-that-account -->

El menú de una cuenta tiene «Añadir una sesión de esta cuenta», que abre el login de Claude con el correo de esa cuenta. La sesión se suma a la misma fila de la franja, que no se duplica, y su número sube en uno. Si se entra con otra cuenta, la sesión se guarda en la suya, ninguna máquina cambia de cuenta y el panel avisa de que era de otra. Cuando ya no queda ningún login de la cuenta que funcione, el menú ofrece en su lugar «Iniciar sesión otra vez». Desde el menú de una cuenta no se añade otra cuenta distinta.

### Añadir una cuenta nueva
<!-- capability: claude-accounts; requirement: a-new-account-is-added-from-ajustes-claude-code -->

Una cuenta de Claude nueva se añade en ⚙️ Ajustes › Claude Code, con el botón «Añadir una cuenta de Claude» con el que termina la tarjeta «Cuentas de Claude», que abre el login de Claude sin pedir ninguna cuenta concreta. Si la cuenta es nueva, el panel avisa de que se ha añadido y aparece en la franja con su sesión libre (`·1`). Si ya la tenía, el panel dice que ha guardado otra sesión suya y la suma a su fila. Ninguna máquina cambia de cuenta. Tocar en la franja una cuenta que solo conoce la status line de una máquina abre ese mismo login.

### Quitar una cuenta que se está usando
<!-- capability: claude-accounts; requirement: an-account-in-use-can-be-removed -->

El menú de una cuenta ofrece «Quitar del hub» aunque alguna máquina la esté usando, por ejemplo cuando la suscripción ya no está disponible. La cuenta y sus sesiones guardadas desaparecen del panel en el momento, y después cada máquina conectada que la usaba pasa a otra cuenta, una detrás de otra. Quitar una cuenta que no usa ninguna máquina no cambia nada en ellas.

- La opción está desactivada mientras se cambia la cuenta de una de sus máquinas.
- Si una máquina se está pasando justo a esa cuenta, el servidor central no la quita y pide esperar a que termine ese cambio.

### A qué cuenta pasa cada máquina
<!-- capability: claude-accounts; requirement: the-machine-goes-to-the-account-the-automatic-switch-would-prefer -->

Una máquina que deja una cuenta quitada pasa a otra de la que el servidor central guarda una sesión libre y que no pide volver a iniciar sesión. Se elige como lo haría el cambio automático: primero una cuenta que no use ninguna otra máquina, y entre ellas la menos gastada según el mayor de sus porcentajes de 5 horas y semanal. Una cuenta cuyo uso no se conoce va al final. Los umbrales del cambio automático no cuentan aquí. Si dos máquinas dejan la cuenta, cada sesión libre solo se da una vez, así que pueden acabar en cuentas distintas. Si Anthropic rechaza la sesión libre de la cuenta elegida, se prueba la siguiente.

### Sin otra cuenta, se cierra la sesión
<!-- capability: claude-accounts; requirement: with-no-account-to-go-to-the-machine-is-logged-out -->

Si ninguna otra cuenta puede recibir la máquina, el servidor central cierra la sesión de Claude Code en ella: borra su login y la cuenta que nombra su configuración, en el mismo sitio donde escribiría un cambio de cuenta. Lo demás que guarda ese documento, como los tokens de los servidores MCP, se conserva. En un Mac que guarda el login en el Llavero, el elemento del Llavero se queda sin login y no se crea ningún fichero de credenciales. El panel muestra después la máquina sin cuenta, y los Claude Code que se estaban ejecutando en ella piden `/login`.

### Máquinas desconectadas
<!-- capability: claude-accounts; requirement: a-disconnected-machine-leaves-the-removed-account-when-it-connects -->

Una máquina que no está conectada no impide quitar la cuenta: su cambio queda pendiente, guardado con los datos del servidor central, y sobrevive a un reinicio. En cuanto la máquina se conecta, el servidor central la pasa a otra cuenta o le cierra la sesión con las cuentas que tenga en ese momento. Esto también vale para una máquina añadida o editada en Ajustes › Máquinas después de arrancar el servidor central.

- Si el cambio falla, por ejemplo porque la máquina no contesta a tiempo, sigue pendiente y se vuelve a intentar cuando el servidor central la mira otra vez, pasados al menos 5 minutos.
- Si antes se hace `/login` a mano en esa máquina con otra cuenta, el panel la muestra en esa cuenta y ya no queda nada pendiente.

### La cuenta quitada no vuelve sola
<!-- capability: claude-accounts; requirement: the-removed-account-s-login-is-not-adopted-again -->

Mientras el cambio de una máquina está pendiente, el servidor central no vuelve a aceptar el login que tiene de la cuenta quitada, ni aunque la máquina lo renueve. Lo reconoce por la cuenta que nombra la configuración de Claude Code de esa máquina. Así la cuenta no reaparece en el panel, que muestra la máquina sin cuenta. Si la cuenta vuelve, ya sea porque se añade otra vez desde el panel o por un `/login` nuevo con ella en cualquier máquina, se cancelan todos los cambios pendientes para dejarla. Cuando ya no queda nada pendiente en una máquina, un `/login` nuevo allí con esa cuenta se acepta como cualquier otro.

### Un login de otra cuenta se conserva
<!-- capability: claude-accounts; requirement: a-pending-machine-s-login-of-another-account-is-kept -->

Antes de mover una máquina pendiente, el servidor central pregunta a Anthropic de qué cuenta es el login que tiene, si todavía funciona. Si es de otra cuenta, se queda con ella: el panel la muestra en esa cuenta, la máquina no cambia y ya no queda nada pendiente. Pasa, por ejemplo, tras un `/login` a mano con la cuenta que nombraba su configuración, o cuando la configuración nombra la cuenta quitada pero el login es de otra. Si Anthropic dice que es de la cuenta quitada, o no contesta (como ocurre con una cuenta cancelada), el cambio sigue adelante.

### Qué pasará con cada máquina
<!-- capability: claude-accounts; requirement: the-confirm-dialog-says-what-happens-to-each-machine -->

El diálogo que confirma «Quitar del hub» enumera las máquinas que usan la cuenta y dice qué pasará con cada una: «pasará a» otra cuenta, «se le cerrará la sesión de Claude Code» si no hay ninguna a la que pasarla, o que la dejará cuando se conecte si ahora no lo está. Si ninguna máquina la usa, no enumera ninguna. El plan lo calcula el servidor central con la misma elección que hará al quitarla.

### Qué ha pasado con cada máquina
<!-- capability: claude-accounts; requirement: the-panel-reports-what-the-removal-did -->

Al terminar, el panel avisa de que la cuenta se ha quitado y dice qué ha pasado en cada máquina que la usaba: la cuenta a la que ha pasado, que se le ha cerrado la sesión, que lo hará cuando se conecte o que no se ha podido, con el motivo, y que se volverá a intentar. Una máquina que entretanto se cambió a mano desde su menú aparece con la cuenta que tiene ahora, sin ningún error.
## Cuentas de Gemini

### Un login por cuenta de Gemini
<!-- capability: gemini-accounts; requirement: the-hub-keeps-one-login-per-gemini-account -->

El servidor central guarda las cuentas de Google con las que trabaja Antigravity (`agy`), cada una por su email, con un alias, su plan cuando se conoce y un solo login, en un fichero propio, aparte de las cuentas de Claude Code, que se quedan como estaban. Ese login sirve para todas las máquinas que se pasan a la cuenta: si `dev-box` y `mac` se cambian a «personal», las dos reciben el mismo login. Por eso, a diferencia de las de Claude, la fila de una cuenta de Gemini nunca muestra sesiones libres.

### Añadir una cuenta de Gemini
<!-- capability: gemini-accounts; requirement: a-gemini-account-is-added-through-agy-s-own-login -->

«Añadir una cuenta de Gemini», en ⚙️ Ajustes › Antigravity, abre un diálogo en el que se elige una máquina Linux conectada que tenga `agy`. El servidor central lanza allí el login del propio `agy`, en una carpeta de usuario temporal que no toca el login que ya tiene la máquina, enseña el enlace para entrar con Google y le pasa a `agy` el código que pegues. Al terminar guarda el login en su cuenta y borra la carpeta temporal: la máquina sigue en la cuenta que tenía y no queda nada del login en ella.

- El diálogo no ofrece un Mac ni una máquina sin `agy`, y dice que para añadir una cuenta hace falta una máquina Linux conectada con `agy`.
- Si `agy` rechaza el código, el diálogo enseña su error y un enlace nuevo en la misma máquina, sin guardar nada, para volver a entrar y pegar el código nuevo.
- Si se cierra el diálogo después de recibir el enlace, a los 15 minutos el servidor central termina el login de `agy` en esa máquina y borra su carpeta temporal.
- Entrar con una cuenta que ya guarda conserva su alias y le da el login nuevo; si la cuenta necesitaba volver a iniciar sesión, deja de necesitarlo.

### La cuenta de Gemini de cada máquina
<!-- capability: gemini-accounts; requirement: the-hub-knows-each-machine-s-gemini-account -->

El servidor central lee el login del `agy` de cada máquina conectada y la muestra en la cuenta de Gemini de ese email. En un Mac lo busca en el elemento del Llavero que usa `agy` y, si el Llavero no contesta, en su fichero de credenciales; en las demás máquinas, en ese fichero. Si alguien entra a mano con `agy login` y una cuenta que el servidor central no guarda, la toma como cuenta nueva y muestra allí la máquina, salvo que fuera una cuenta que se quitó del panel. Una máquina con `agy` instalado y sin sesión sale como «Sin sesión».

### Dos logins de una misma cuenta
<!-- capability: gemini-accounts; requirement: a-machine-s-older-login-of-an-account-does-not-replace-the-hub-s -->

Una cuenta de Gemini puede estar en dos máquinas con dos logins distintos, por ejemplo si se entró por separado en cada una. El login de una máquina solo sustituye al que guarda el servidor central si caduca más tarde que el suyo, aunque la cuenta necesite volver a iniciar sesión: así, si ninguno de los dos funciona, la cuenta sigue avisando de que hay que iniciar sesión otra vez. Si el servidor central guarda «personal» con el login de `dev-box`, renovado hoy, y el `agy` de `mac` tiene otro login de «personal» que renovó por última vez hace semanas, el servidor central se queda con el de `dev-box` por muchas veces que mire las dos máquinas y en el orden que sea, lee con él los límites de la cuenta y muestra las dos máquinas en «personal».

### Las máquinas en Ajustes › Antigravity
<!-- capability: gemini-accounts; requirement: the-panel-lists-each-machine-s-gemini-account -->

⚙️ Ajustes › Antigravity enumera cada máquina en la que el servidor central ha encontrado `agy`, con el alias de la cuenta con la que ha entrado su `agy`, «Sin sesión» si no ha entrado con ninguna, o el email de la cuenta si es una que el servidor central no guarda, por ejemplo porque se quitó mientras la máquina la usaba. Con `dev-box` en «personal» y `mini` sin sesión, enseña `dev-box` en «personal» y `mini` como «Sin sesión».

### Cambiar de cuenta sin reiniciar agy
<!-- capability: gemini-accounts; requirement: a-switch-writes-the-login-and-leaves-the-restart-to-the-owner -->

Al pasar una máquina a otra cuenta de Gemini, por ejemplo con «Usar aquí» en el menú de la cuenta, el servidor central escribe en el momento el login de esa cuenta en la máquina, pero nunca reinicia por su cuenta ningún `agy`: el cambio queda pendiente hasta que tú decidas. Ajustes › Antigravity lo muestra como pendiente, con el botón «Reiniciar agy» y los agentes de `agy` que están trabajando, que tampoco se reinician cuando terminan su turno.

- Si el `agy` que sigue con la cuenta anterior renueva su login y lo escribe en la máquina, el servidor central vuelve a escribir el de la cuenta nueva, y el cambio sigue pendiente.
- Un segundo cambio mientras hay uno pendiente escribe el login de la nueva elección, y el pendiente pasa a esa cuenta.
- En una máquina sin ningún panel de `agy`, el cambio se completa en el acto, sin nada pendiente; y si cierras a mano el último `agy` de la máquina, deja de estar pendiente, con el login de la cuenta nueva.
- Un cambio pendiente sigue así aunque la máquina se desconecte y vuelva, sin reiniciar ningún `agy`.

### «Actividad» avisa de cuándo reiniciar
<!-- capability: gemini-accounts; requirement: actividad-says-when-a-machine-s-agy-can-be-restarted -->

En cuanto ningún `agy` de una máquina con un cambio pendiente está trabajando ni esperando una respuesta, «Actividad» dice, una sola vez por cambio, que ya se puede reiniciar el `agy` de esa máquina con la cuenta nueva, con el botón «Reiniciar agy». Si al cambiar todos estaban parados, lo dice en el momento y sin notificación push. Si el cambio tuvo que esperar a que un `agy` terminara su turno, además se envía una notificación push que abre el panel en «Actividad», con las mismas reglas que las demás (ver [Notificaciones](#notificaciones)). Aunque ese `agy` vuelva a trabajar y termine otra vez antes de reiniciarlo, no se añade una segunda entrada. El servidor central no reinicia nada por sí mismo.

### «Reiniciar agy» retoma cada conversación
<!-- capability: gemini-accounts; requirement: reiniciar-agy-resumes-each-agy-on-its-conversation -->

Al tocar «Reiniciar agy» en un cambio pendiente, el servidor central vuelve a escribir el login de la cuenta nueva, para el servidor de `agy` que comparten los paneles de la máquina y vuelve a lanzar cada panel de `agy` con su conversación, en su carpeta y en modo automático, como cuando el panel recarga un agente: el que estaba en la conversación `c-1` vuelve con `agy --mode auto --conversation c-1`. Los paneles de otros agentes, como Claude Code, siguen como estaban, y el cambio deja de estar pendiente.

- Si algún `agy` está trabajando, el panel pregunta antes, nombrando esos agentes, y no reinicia nada hasta que confirmas.
- Si se toca el botón de una entrada de «Actividad» cuyo cambio ya se reinició, no se reinicia nada y el panel dice que la máquina no tiene ningún cambio pendiente.

### Los límites de cada cuenta de Gemini
<!-- capability: gemini-accounts; requirement: the-hub-reads-each-gemini-account-s-quota -->

Cada 10 minutos, y justo después de añadir una cuenta o de volver a iniciar sesión en ella, el servidor central lee los cuatro límites de cada cuenta de Gemini: Gemini 5 horas, Gemini semanal, Claude y GPT 5 horas, y Claude y GPT semanal. Los lee con la propia orden de uso de `agy`, con el login de esa cuenta en una carpeta temporal de una máquina Linux conectada con `agy`, que borra después. Así se leen también las cuentas que no usa ninguna máquina. Si ninguna máquina Linux conectada tiene `agy`, cada cuenta conserva su última lectura con la hora a la que se hizo.

### Volver a iniciar sesión, solo tras tres rechazos
<!-- capability: gemini-accounts; requirement: only-a-repeated-refusal-marks-a-gemini-account-as-needing-a-new-login -->

`agy` contesta lo mismo cuando Google rechaza el login de una cuenta que cuando se agota el tiempo para renovarlo. Por eso, una respuesta así solo aparece como el motivo por el que no se han podido leer los límites, y la cuenta no queda marcada como pendiente de volver a iniciar sesión, con «Iniciar sesión otra vez» en su menú, hasta la tercera seguida. Si se retiró el acceso de Antigravity en la cuenta de Google de «trabajo», las dos primeras lecturas dicen que `agy` no pudo renovar su login y la tercera la marca. Una renovación que se agota una vez y funciona en la lectura siguiente no marca nunca la cuenta.

- Una cuenta marcada se sigue leyendo: en cuanto una lectura funciona, deja de estar marcada y su fila enseña esa lectura.
- También deja de estarlo si el `agy` de una máquina que tiene ese mismo login lo renueva: el servidor central se queda con la copia renovada de la máquina.
- Y si se vuelve a iniciar sesión con esa cuenta en una máquina (`agy login`): el servidor central se queda con el login nuevo, deja de marcarla y lee sus límites en ese momento.

### Sin cambios automáticos
<!-- capability: gemini-accounts; requirement: the-hub-never-switches-a-gemini-account-on-its-own -->

El servidor central solo cambia la cuenta de Gemini de una máquina cuando se le pide desde el panel. Aunque la cuenta de una máquina llegue al 100 % de su límite de Gemini de 5 horas y otra cuenta esté al 10 %, la máquina se queda donde está.

### Aviso al pasar un umbral
<!-- capability: gemini-accounts; requirement: the-hub-warns-when-a-machine-s-gemini-account-passes-a-threshold -->

«Aviso de límites», en Ajustes › Antigravity, tiene un umbral para el límite de Gemini de 5 horas y otro para el semanal, el 90 % y el 95 % por defecto, cada uno un número entero del 1 al 100. Cuando la cuenta de Gemini de una máquina llega a uno de ellos, el servidor central avisa en «Actividad» y con una notificación push, diciendo la máquina, su cuenta, el límite, su uso y, si la hay, la cuenta de Gemini con más margen: por ejemplo, que «personal» en `dev-box` ha pasado el 91 % de su límite de Gemini de 5 horas y que «trabajo» tiene margen. Si ninguna otra cuenta está por debajo de los dos umbrales, el aviso no propone ninguna. La notificación sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)); la entrada de «Actividad» sale siempre.

- Avisa una vez por máquina y ventana del límite: aunque el uso siga subiendo, no vuelve a avisar hasta que ese límite se reinicia.
- Los límites de Claude y GPT nunca avisan, ni al 99 %.

### Cambiar desde el aviso
<!-- capability: gemini-accounts; requirement: the-warning-switches-the-machine-with-one-tap -->

Un aviso de umbral que propone una cuenta con margen lleva en «Actividad» el botón «Cambiar a <alias>», por ejemplo «Cambiar a trabajo», que pasa la máquina a esa cuenta igual que «Usar aquí»: el reinicio de su `agy` se queda en tus manos, como en cualquier cambio. La notificación push de ese aviso abre el panel en «Actividad».

### Quitar una cuenta de Gemini
<!-- capability: gemini-accounts; requirement: a-gemini-account-can-be-removed -->

«Quitar del hub» olvida en el momento una cuenta de Gemini y su login, y su fila sale de la franja de límites. Las máquinas que la usaban siguen con su `agy` dentro de la cuenta, y Ajustes › Antigravity las enseña con el email de la cuenta, como una que el servidor central no guarda. El servidor central no vuelve a tomar esa cuenta del login de una máquina hasta que se añade otra vez desde el diálogo; entonces la guarda de nuevo y muestra en ella las máquinas que la usan.

## Consumo de GitHub Copilot

### El consumo del mes de cada cuenta
<!-- capability: copilot-usage; requirement: the-hub-reads-the-month-s-usage-of-each-copilot-account -->

Cada 10 minutos, el servidor central pide a cada máquina conectada el consumo del mes de la cuenta de GitHub que usa su GitHub Copilot CLI. Guarda una sola cuenta por usuario de GitHub, con las máquinas que la usan: si Copilot CLI ha entrado como `octo-dev` en `dev-box` y en `laptop`, hay una cuenta `octo-dev`, en uso en las dos. La consulta a GitHub la hace la propia máquina: el token de la cuenta no sale de ella ni aparece en ninguna línea de órdenes.

- Una máquina sin Copilot CLI, sin un login que el servidor central pueda usar o sin las herramientas para preguntar (`jq` y `curl`) no añade ninguna cuenta ni da ningún error.
- Si el tmux de la máquina define `COPILOT_HOME`, los ajustes de Copilot CLI se leen de esa carpeta.
- En un Mac se encuentran también las herramientas instaladas con Homebrew.

### De qué cuenta es cada lectura
<!-- capability: copilot-usage; requirement: a-reading-belongs-to-the-account-copilot-cli-uses -->

El consumo que se enseña es siempre el de la cuenta que usa Copilot CLI. Si Copilot CLI dice con qué cuenta ha entrado, el servidor central solo pregunta con un token de esa cuenta: el de los ajustes de Copilot CLI o, si no está ahí, el que `gh` guarda para esa misma cuenta, aunque la cuenta activa de `gh` sea otra. Si Copilot CLI no nombra ninguna, pregunta con la cuenta activa de `gh`, que es la que usa entonces Copilot CLI.

La máquina no enseña ninguna cuenta, en vez de enseñar una equivocada, en estos casos:

- Copilot CLI ha entrado con una cuenta cuyo token no está en sus ajustes, y `gh` solo tiene la sesión de otra. Para verla, basta con iniciar sesión en `gh` con la misma cuenta.
- Los ajustes de Copilot CLI no se pueden leer.
- La cuenta es de un GitHub de empresa con dirección propia, no de github.com.

### Un token en el entorno de la máquina
<!-- capability: copilot-usage; requirement: a-token-in-the-machine-s-environment-comes-first -->

Si el entorno del tmux de la máquina tiene un token en `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` o `GITHUB_TOKEN`, ese va antes que cualquier login, en ese orden, igual que hace Copilot CLI. Con Copilot CLI dentro de `octo-dev` y un `GH_TOKEN` de `octo-work`, se lee el consumo de `octo-work`. También sirve cuando nadie ha iniciado sesión en Copilot CLI. Los tokens clásicos de GitHub, los que empiezan por `ghp_`, se ignoran vengan de donde vengan, porque Copilot CLI tampoco los usa.

### El token de gh en el Llavero de un Mac
<!-- capability: copilot-usage; requirement: gh-s-token-is-read-where-the-machine-keeps-it -->

En un Mac, `gh` suele guardar su token en el Llavero, que solo contesta dentro de la sesión del propio Mac y no a una conexión por SSH. El servidor central lo pide entonces a través del tmux de la máquina, y así lee el consumo de la cuenta también en un Mac al que llega por SSH. El token no aparece en ninguna línea de órdenes, y no queda en ningún fichero cuando la máquina ha contestado.

### Los ajustes de curl de la máquina no enseñan el token
<!-- capability: copilot-usage; requirement: the-machine-s-curl-settings-never-send-the-token-to-the-hub -->

Lo que una máquina contesta al servidor central nunca lleva el token de la cuenta, aunque su `~/.curlrc` pida a `curl` que muestre todos los detalles de la petición, con `verbose` o `trace-ascii`, por ejemplo. El consumo se lee igual y, si la petición falla, el motivo es la línea de error del propio `curl`. Los demás ajustes de ese fichero, como un proxy, siguen valiendo.

### Un valor que no es un token no se usa
<!-- capability: copilot-usage; requirement: a-value-that-is-not-a-token-is-never-used -->

El servidor central solo usa como token un valor hecho de letras, cifras, `.`, `_` y `-`. Cualquier otro se ignora, igual que un token clásico, y no cambia lo que hace `curl`. Si `GH_TOKEN` lleva unas comillas y un salto de línea y la máquina no tiene otro login, no se hace ninguna petición, y cuenta como una máquina sin un login que el servidor central pueda usar.

### Lo que contesta GitHub, como texto acotado
<!-- capability: copilot-usage; requirement: what-github-answers-is-shown-as-bounded-text -->

El plan, los mensajes de GitHub y los motivos de un fallo se enseñan sin caracteres de control y recortados si son muy largos. Un plan con un nombre inesperado, como `constructor`, se ve tal cual, y la franja de límites y los avisos siguen funcionando.

Una cuenta solo se añade si su usuario tiene como mucho 100 caracteres y está hecho de letras, cifras, `-` y `_`. Con cualquier otro, la lectura cuenta como una respuesta sin consumo.

### Cuando falla una lectura
<!-- capability: copilot-usage; requirement: a-failed-reading-keeps-the-last-one -->

Si una máquina no consigue leer la cuenta que estaba usando, la cuenta conserva su última lectura. El motivo del fallo se dice con palabras, por ejemplo que GitHub ha rechazado la lectura o que `laptop` no ha contestado a tiempo, y nunca con la orden que se ejecutó.

Ese motivo solo se enseña mientras haya fallado la última lectura de todas las máquinas conectadas que usan la cuenta:

- Si `dev-box` la lee y `laptop` no puede, se ve la lectura de `dev-box`, sin ningún error.
- Una máquina apagada no cuenta, aunque su última lectura fuera buena: si `laptop` está desconectada y GitHub rechaza la lectura de `dev-box`, el motivo se enseña.
- Si no hay ninguna conectada, cuentan todas las que usan la cuenta.

Una respuesta de GitHub que no trae los créditos incluidos y los gastados, en un plan con límite, cuenta como un fallo y no como un mes a cero, de modo que tampoco repite un aviso ya enviado.

### El motivo del fallo, al día en los paneles abiertos
<!-- capability: copilot-usage; requirement: open-panels-hear-at-once-what-a-connection-changes -->

Que una cuenta de GitHub Copilot enseñe o no el motivo de un fallo depende de qué máquinas están conectadas. Por eso, cuando una se conecta o se apaga y eso cambia lo que hay que decir de la cuenta, los paneles abiertos lo reflejan al momento, sin esperar a la siguiente lectura. Por ejemplo, con `octo-dev` en uso en `dev-box` y en `laptop`:

- Si `dev-box` falló en su última lectura y `laptop` leyó bien la cuenta, al apagarse `laptop` aparece enseguida el motivo del fallo de `dev-box`.
- Si después se apaga también `dev-box`, el motivo desaparece enseguida, porque ya no queda ninguna conectada y la última lectura de `laptop` fue buena.

### Cuentas que ya no usa ninguna máquina
<!-- capability: copilot-usage; requirement: an-account-no-machine-uses-is-not-kept -->

Una cuenta de GitHub Copilot desaparece del panel cuando ninguna máquina la usa. Si quitas del servidor central la última máquina que la usaba, se va en el momento, también de los paneles abiertos, aunque se estuviera leyendo justo entonces. Si el Copilot CLI de esa máquina cierra la sesión o cambia de cuenta, se va en la siguiente lectura. La cuenta nueva aparece en cuanto se consigue leer; si esa primera lectura falla, la anterior deja de verse igualmente.

### Aviso cuando se acaba el mes de Copilot
<!-- capability: copilot-usage; requirement: the-hub-warns-when-a-copilot-month-runs-out -->

El servidor central manda una notificación push cuando una cuenta en uso llega al 90 % de los créditos incluidos del mes, cuando los agota y cuando llega al 90 % de su presupuesto para uso adicional.

- Cada umbral avisa una vez al mes, aunque el servidor central se reinicie entre medias.
- Si una lectura encuentra varios umbrales superados, solo se manda el aviso del más avanzado: una primera lectura con los créditos ya agotados dice que se han agotado, y no que se ha gastado el 90 %.
- Si GitHub no da la fecha de reinicio, un consumo que vuelve a empezar desde abajo cuenta como un mes nuevo, y los umbrales avisan otra vez.
- Un plan sin límite no avisa nunca.

### Avisos de Copilot que no llegaron
<!-- capability: copilot-usage; requirement: a-copilot-warning-nobody-received-is-sent-later -->

Un aviso solo cuenta como enviado cuando lo ha aceptado algún navegador. Mientras las notificaciones estén silenciadas o en horario de descanso, o si ningún navegador lo acepta, el servidor central lo vuelve a intentar en cada lectura siguiente, con el umbral más avanzado que se haya alcanzado para entonces. Si `octo-dev` llega al 90 % durante el horario de descanso, el aviso sale con la primera lectura después de que termine. Si el mes se reinicia antes, ya no se avisa del mes que terminó. Como este aviso no sale en «Pendientes» ni en «Actividad», si estás trabajando con twb a la vista llega igualmente, solo al dispositivo que usas, y cuenta como enviado. Un servicio de notificaciones que no contesta se da por fallido al cabo de un tiempo, y las cuentas se siguen leyendo cada 10 minutos.

## Pegar en el terminal

### Pegar con la tecla del ordenador
<!-- capability: terminal-paste; requirement: the-computer-s-paste-key-pastes-into-the-terminal -->

En el ordenador, la tecla de pegar de cada sistema pega en el terminal lo que hay en el portapapeles: Cmd+V en el Mac, y Ctrl+V o Ctrl+Shift+V en Linux y Windows, también con teclados cirílicos o griegos. Un texto se pega en el panel. Una imagen o un fichero sin texto se sube a la máquina del panel abierto y su ruta se escribe en el panel sin pulsar Enter, lista para que Claude la lea. Si el portapapeles lleva texto e imagen a la vez, como al copiar celdas de una hoja de cálculo, solo se pega el texto. Fuera del Mac, Ctrl+V ya no envía `^V` al panel. En el Mac, Ctrl+V sigue llegando al panel, para que Claude Code lea el portapapeles del propio Mac.

## Detalles al pasar el ratón

### Los detalles salen tras 0,2 segundos
<!-- capability: window-details; requirement: a-window-s-details-show-after-the-mouse-rests-on-it -->

La lista de espacios y agentes corta con «…» los nombres, las ramas y las carpetas largas. Si dejas el ratón 0,2 segundos encima de un agente o un terminal, aparece a su lado un recuadro con sus detalles completos. Pasar el ratón por encima sin pararse no muestra nada. El recuadro siempre cabe en la pantalla, también en la última fila de la lista: si no cabe a la derecha, sale a la izquierda, y nunca queda cortado por los bordes.

### Qué muestran los detalles de un agente
<!-- capability: window-details; requirement: a-window-s-details-list-the-window-and-each-of-its-panes -->

El recuadro muestra el nombre completo del agente o del terminal, su estado con su icono y desde cuándo lo tiene, y el nombre de la máquina cuando el panel muestra varias. Después, panel a panel:

- el comando que ejecuta;
- el worktree de git o, si no está en uno, la rama;
- la carpeta completa;
- la cuenta de Claude que usa, si tiene una;
- cada cambio de OpenSpec activo de su carpeta, con su nombre completo y lo que se sepa de él: las tareas hechas sobre el total con su porcentaje («7/23 (30 %)»), la PR, la ronda de revisión y los bloqueantes abiertos.

Todo sale entero, sin cortar. Si el agente está dividido en paneles, se marca el activo. Lo que el panel no sabe, como el estado de un terminal, la rama de una carpeta fuera de git o los cambios de un repositorio sin el harness, simplemente no aparece.

### Los detalles se actualizan solos
<!-- capability: window-details; requirement: the-details-stay-current-while-they-show -->

Mientras el recuadro está abierto, refleja lo último que el panel sabe de ese agente: si Claude termina, pasa de 🔨 a ✅ sin mover el ratón. Si el agente, el terminal, el espacio o el panel que describe se cierra, el recuadro se cierra con él.

### Espacios y barra plegada
<!-- capability: window-details; requirement: a-space-s-and-a-pending-pane-s-details -->

El mismo recuadro, con la misma espera de 0,2 segundos, sale en los demás sitios de la lista que cortan texto:

- En un espacio con un solo agente o terminal, que ocupa una fila, muestra el nombre completo del espacio y los detalles de ese agente o terminal.
- En la cabecera de un espacio, muestra su nombre completo, cuántos agentes y terminales tiene, como «4 agentes y 1 terminal», y, cuando el panel tiene varias máquinas, en cuál está.
- En los iconos de la lista plegada de las pantallas anchas, muestra los detalles del agente o el terminal de ese icono y marca su panel.

### Sin el tooltip del navegador
<!-- capability: window-details; requirement: the-tooltip-replaces-the-native-title-of-what-it-covers -->

Donde sale el recuadro del panel ya no sale además el del navegador: la segunda línea de cada agente (worktree, rama o carpeta), el botón de plegar la cabecera de un espacio y los iconos de la lista plegada dejan de tenerlo. Los lectores de pantalla siguen leyendo los mismos nombres que antes.

### Solo con ratón
<!-- capability: window-details; requirement: the-tooltip-shows-only-with-a-mouse-and-closes-on-any-other-action -->

El recuadro sale solo con ratón o trackpad: en el móvil, tocar y mantener un agente no lo muestra. Se cierra al sacar el ratón de lo que describe, al hacer clic o tocar en cualquier sitio, con Escape (que sigue llegando al terminal) y al desplazar la lista o la página o cambiar el tamaño de la ventana. Un clic en el agente lo abre como siempre.

## Tablero «Agentes»

### El modo «Agentes»
<!-- capability: task-board; requirement: the-agentes-mode-is-a-board-of-five-columns -->

El botón «Agentes» de la barra de la lista, o su atajo, abre a pantalla completa un tablero con cinco columnas, en este orden: «En cola», «En reposo», «Trabajando», «Te esperan» y «Hechas». Todos los dispositivos ven las mismas tareas y se ponen al día solos cuando cambian, sin recargar: si se lanza una tarea de «En cola», el móvil y el ordenador la enseñan en «Trabajando». Una columna sin tareas lo dice: con «Trabajando» vacía, que nadie está trabajando ahora mismo.

El botón que cierra el tablero lleva siempre a la lista de espacios, en el móvil y en el ordenador, también si abriste el tablero desde un agente; volver atrás en el navegador después no lo abre otra vez. El botón atrás del móvil lleva también a la lista (ver [El botón atrás del móvil va del tablero a la lista](#el-botón-atrás-del-móvil-va-del-tablero-a-la-lista)).

Cada columna se desplaza por su cuenta, con su nombre siempre a la vista: al bajar por las tarjetas de «Trabajando», «Hechas» se queda donde estaba.

La tarea de un correo enseña su asunto, sin número, y, como las demás, la máquina con su espacio o su carpeta: «linux-box · cuentas». La cuenta del correo, como `yo@example.com`, sale en el detalle. Su enlace «Correo», en la tarjeta y en el detalle, abre el correo en una pestaña nueva.

### En qué columna va cada tarea
<!-- capability: task-board; requirement: a-task-s-stage-and-its-agent-s-state-decide-its-column -->

Una tarea pasa por tres etapas, que este catálogo llama Inbox (espera a que la cola la lance), Doing (está en marcha, con su agente abierto) y Done (ha terminado). Su etapa y lo que hace su agente deciden la columna:

| Columna | Qué tareas lleva |
|---|---|
| «En cola» | Las del Inbox. Mientras una se lanza sigue aquí, y lo dice, hasta que su agente arranca. |
| «Trabajando» | Las de Doing cuyo agente trabaja o ya no pregunta nada, si no te esperan. |
| «Te esperan» | Las de Doing que esperan algo de ti, aunque su agente siga trabajando, y las que no se han podido lanzar. |
| «En reposo» | Las demás de Doing: su agente ha terminado un turno que ya has visto o todavía no ha hecho nada. |
| «Hechas» | Las de Done. |

Así, cuando un agente termina su turno sin que lo estés mirando, su tarjeta pasa a «Te esperan», y a «En reposo» en cuanto lo abres o abres su detalle. Si la máquina deja de responder, la tarjeta se queda en la columna en la que estaba y dice que la máquina no está conectada; si abres el panel con la máquina ya desconectada, sale en la columna que recuerda el servidor central o, si no recuerda ninguna, en «En reposo».

Un agente que se ve dentro del [equipo de su orquestador](#sus-agentes) no tiene tarjeta en ninguna columna.

### Una columna vacía dice si sus agentes están en un equipo
<!-- capability: task-board; requirement: an-empty-column-says-when-its-agents-are-in-a-team -->

Una columna sin tarjetas lo dice. Si hay agentes en su estado dentro de los [equipos](#sus-agentes) del tablero, dice en su lugar cuántos son: con «plan» en «Trabajando» y sus tres agentes en reposo, «En reposo» cuenta 0 y pone «3 agentes en reposo, en sus equipos».

A «Trabajando» no le pasa: quien trabaja [tiene su tarjeta en ella](#un-agente-que-trabaja-sale-de-un-equipo-que-no-está-en-trabajando) o es una fila de una tarjeta que está en ella. Con «plan» en «En reposo» y sus tres agentes trabajando, «Trabajando» tiene tres tarjetas y cuenta 3, y la cabecera del tablero dice que trabajan tres. Si no trabaja ninguno, la columna dice que no hay nadie trabajando ahora mismo.

### Una tarea recién lanzada va a «Trabajando»
<!-- capability: task-board; requirement: a-task-just-launched-is-in-trabajando -->

Durante los 20 segundos siguientes a su lanzamiento, una tarea cuyo agente aún no ha dado señales está en «Trabajando» y dice «Lanzando», así que pasa de «En cola» a «Trabajando» sin dar un salto por «En reposo» mientras el agente arranca. En cuanto el agente trabaja, pregunta, termina un turno o quiere escribir a otro, manda su estado: si nada más arrancar pregunta si te fías de la carpeta, o envía un mensaje que espera tu decisión, la tarjeta pasa a «Te esperan».

Si pasan los 20 segundos sin saber nada del agente, la tarjeta va a «En reposo» y dice «Abierta». Los agentes que abres tú no tienen ese margen.

### Las tarjetas de una máquina sin conexión, atenuadas
<!-- capability: task-board; requirement: the-cards-of-a-disconnected-machine-are-dimmed -->

Mientras una máquina no responde, las tarjetas de sus tareas en cola y en marcha se ven atenuadas, con la mascota quieta, en la columna en la que están. El aviso de que la máquina no está conectada se lee igual de bien que siempre, y se pueden seguir abriendo el detalle, el menú «⋯» y los enlaces. Las tarjetas de «Hechas» no se atenúan.

Una tarea que te preguntaba algo sigue en «Te esperan», pero sin opciones que pulsar, y la cabecera deja de contarla. Si lo que espera es un mensaje para otro agente, conserva sus botones, porque se puede decidir sin la máquina, y la cabecera la sigue contando. Cuando la máquina vuelve a responder, sus tarjetas recuperan su aspecto y van a la columna de lo que hace su agente en ese momento.

### Las tarjetas se colocan solas
<!-- capability: task-board; requirement: nobody-files-a-card-by-hand -->

Ninguna tarjeta se puede llevar a mano a una columna que no le toca: si arrastras una de «Trabajando» hasta «En reposo» y la sueltas, sigue en «Trabajando». La única acción que termina una tarea desde el tablero, «Marcar como hecha», está solo en los menús «⋯».

### Arriba, la última tarjeta que se movió
<!-- capability: task-board; requirement: the-last-card-that-moved-goes-on-top -->

En todas las columnas, arriba está la última tarjeta que llegó, tanto si es nueva en el tablero como si viene de otra columna, y abajo, la que lleva más tiempo en ella. Si contestas a una tarea de «Te esperan» y su agente sigue, su tarjeta sube a lo más alto de «Trabajando» y las demás quedan debajo, en el orden que tenían. Al abrir el detalle de un turno terminado, su tarjeta pasa a «En reposo», por encima de las que ya estaban.

Una tarjeta solo cambia de sitio cuando cambia de columna. Se queda donde está si su tarea pasa a otro estado de la misma columna, como un turno terminado cuyo agente deja de encontrarse, si el estado dura solo un momento o si su máquina deja de responder.

Un agente que sale de su [equipo](#sus-agentes) se coloca por el momento en que llegó a su estado, no por el momento en que salió. Si «api» trabaja desde las 10:00 en el equipo de «plan» y «plan» termina su turno a las 10:10, la tarjeta de «api» sale en «Trabajando» por debajo de la de «web», que llegó a las 10:05. El orden es el mismo en todos los dispositivos.

Si varias tareas cambian de columna mientras tu móvil duerme, al despertar salen en el orden en que llegaron, como en un dispositivo que abre el tablero en ese momento. Una tarjeta que estabas usando, por ejemplo con su menú abierto, pasa a su columna al dejarla, por debajo de las que llegaron después que ella.

La cola lanza las tareas en su propio orden, y cada tarjeta de «En cola» dice su puesto. Con dos tareas de «linux-box» en la cola, la tercera que añades sale arriba, con el tercer puesto, y la primera que se lanza sigue siendo la de abajo.

### El mismo orden en todos los dispositivos
<!-- capability: task-board; requirement: every-device-shows-the-cards-in-the-same-order -->

El servidor central recuerda el orden de las tarjetas de cada columna, también después de reiniciarse. Al abrir el tablero en otro dispositivo, las tarjetas salen en ese orden: tres tareas de «En reposo» siguen colocadas como estaban. También recuerda la columna: una tarea de «Te esperan» cuya máquina ya no responde sale atenuada en «Te esperan», en el mismo sitio, aunque abras el tablero después.

### Qué dice cada tarjeta
<!-- capability: task-board; requirement: a-card-says-what-its-task-is-and-where-it-runs -->

Cada tarjeta enseña el título de la tarea, su estado, la máquina con su espacio al lado, como «linux-box · shop», y, cuando el servidor central la conoce, la rama o el worktree en el que trabaja. Si la tarea aún no se ha lanzado y no tiene espacio, junto a la máquina va la carpeta en la que se abrirá.

De dónde viene la tarea lo dice su detalle: el repositorio y el número de un issue, el tablero y el número de una tarjeta de Trello, la cuenta de un correo o «Escrita por ti». Una tarea que has escrito tú no lleva número ni enlace a un issue, una tarjeta o un correo.

Una tarea en marcha enseña también el progreso de cada cambio de OpenSpec de su repositorio, en una barra con las tareas hechas, como «75/78», y al lado la ronda de su revisión, «ronda 2/3» (ver [Cambios de OpenSpec](#cambios-de-openspec)).

### La tarjeta no repite sus enlaces
<!-- capability: task-board; requirement: a-card-does-not-repeat-what-its-links-say -->

La tarjeta no repite lo que ya dicen sus enlaces:

- el tablero y el número de una tarjeta de Trello salen solo en su enlace, «Web #613»;
- el número de un issue sale solo en su enlace, «Issue #42»;
- el progreso de un cambio no dice el número de la PR si la tarjeta tiene el enlace a ella: con el enlace «PR #380», quedan la barra «75/78» y «ronda 2/3». Si el servidor central no ha encontrado la PR en GitHub, no hay enlace y el número sale en el progreso.

### Una línea para cada dato de la tarjeta
<!-- capability: task-board; requirement: each-fact-of-a-card-takes-one-line-and-the-detail-shows-them-whole -->

En la tarjeta, la máquina y el espacio van en una línea, la rama en otra y cada cambio en la suya, a todo el ancho de la tarjeta, también por debajo de la mascota. Lo que no cabe se corta con «…». El detalle de la tarea lo enseña todo entero: el origen con su servicio y su número («GitHub · acme/shop #42», «Trello · Web #613») o, si el agente no lo ha lanzado el tablero, «Agente» y su espacio, la máquina, el espacio, la rama y el progreso con su PR. También dice la carpeta, si no se llama igual que el espacio.

### La mascota del agente en cada tarjeta
<!-- capability: task-board; requirement: every-card-shows-its-agent-s-mascot -->

Cada tarjeta lleva, en todas las columnas, la mascota del agente de su tarea, siempre junto al estado escrito con palabras:

- en una tarea en marcha, en el estado que tiene su agente en ese momento y con la paleta de su espacio; cambia sola cuando cambia el estado, por ejemplo cuando el agente pide un permiso;
- en «En cola», en reposo y quieta;
- en «Hechas», quieta y en su postura de terminado.

En un dispositivo con las mascotas apagadas en Ajustes, las tarjetas enseñan en su lugar el emoji del estado.

### El menú «⋯» de cada tarjeta
<!-- capability: task-board; requirement: every-card-has-a-menu-with-its-other-actions -->

Cada tarjeta y cada detalle tienen un botón «⋯» que abre un menú con las acciones que no están a la vista. Solo salen las que se pueden hacer en ese momento, y pulsarlo no abre el detalle.

| Tarea | Qué ofrece el menú |
|---|---|
| En cola | «Editar» y «Quitar» |
| En marcha | «Ver agente» y «Marcar como hecha» |
| Hecha | «Ver agente», «Reabrir» y «Quitar» |
| Abierta por otro agente | Además, «Separar», que la saca de su [familia](#familias-de-agentes) |

Un agente que es una fila de un equipo tiene ese menú en su detalle: pulsa la fila y luego «⋯».

Una tarea que se está lanzando no tiene botón, porque todavía no se puede hacer nada con ella. En una pantalla táctil el botón es lo bastante grande para acertar con el dedo, y un lector de pantalla dice de qué tarea es.

### Las tareas que te esperan, en su columna
<!-- capability: task-board; requirement: the-tasks-that-wait-for-the-owner-have-their-own-column -->

Una tarea te espera cuando su agente te pregunta algo, te pide un permiso, ha terminado un turno que aún no has visto o quiere enviar a otro agente un [mensaje](#mensajes-en-el-tablero) que tienes que decidir, cuando no se ha podido lanzar o cuando no se encuentra su agente. Todas están en la columna «Te esperan», junto con las tarjetas atenuadas que ya estaban ahí cuando su máquina dejó de responder. Como en las demás columnas, la última que llega se pone arriba: con dos turnos terminados en «Te esperan», la tarjeta de un agente que hace una pregunta entra la primera.

El botón de la cabecera y las flechas del detalle, en cambio, las recorren por urgencia: primero las preguntas, luego los permisos, los mensajes por decidir, los turnos terminados, los lanzamientos fallidos y los agentes que no se encuentran. Entre las que son igual de urgentes, va antes la que lleva más tiempo esperando. Así, si la pregunta está abajo y un turno que terminó después está arriba, «Te esperan 2» abre la pregunta, y la flecha siguiente, el turno terminado.

Una tarea que no se pudo lanzar sale aquí con su motivo y «Reintentar», y las demás siguen en «En cola» con su orden y su puesto.

### «Te esperan», en la cabecera
<!-- capability: task-board; requirement: the-header-takes-the-owner-to-who-waits -->

Mientras alguna tarea te espera, la cabecera del tablero dice cuántas son («Te esperan 2»), y al pulsarlo se abre el detalle de la más urgente. Si no te espera ninguna, no aparece. La cabecera dice también cuántas tareas están trabajando. En el móvil, los dos recuentos son un icono y el número.

### Pasar de una tarea que te espera a otra
<!-- capability: task-board; requirement: the-detail-goes-to-the-next-and-the-previous-who-waits -->

Mientras alguna tarea te espera, la barra de arriba del detalle tiene dos flechas que abren la anterior y la siguiente que te esperan, por orden de urgencia; después de la última vuelve a la primera, y al revés. Al lado va el puesto de la tarea abierta entre las que te esperan («1/5») o, si la abierta no te espera, cuántas lo hacen («Te esperan 4»).

Las flechas no cambian de sitio en la pantalla al pasar de una tarea a otra, así que puedes recorrerlas pulsando siempre en el mismo punto. Con una sola tarea que te espera, si es la abierta, dice «1/1» y las flechas están desactivadas. Si no te espera ninguna, la barra no tiene flechas ni recuento.

### Las tareas atendidas salen del recorrido
<!-- capability: task-board; requirement: going-through-who-waits-leaves-out-the-ones-answered -->

Al contestar o atender una tarea que te espera, su detalle sigue abierto, el recuento baja al momento y las flechas continúan desde el puesto que tenía, sin volver a pararse en ella. Si contestas la segunda de tres, la cabecera pasa a «Te esperan 2» y la flecha siguiente abre la tercera. Un turno terminado queda atendido al elegir «Marcar como hecha», al escribirle algo al agente, al abrirlo o al mirarlo unos segundos en el detalle. Pasar a otra sin contestar no quita la que te pregunta algo: te sigue esperando. Tampoco deja de esperarte la que tiene un mensaje por decidir, aunque atiendas su turno terminado.

La tarea vuelve a esperarte si su agente pregunta otra cosa o termina otro turno, o si lo que preguntaba sigue sin respuesta unos segundos después. Cuando el agente conserva su marca de pregunta o de permiso pero ya no hay nada que contestar, como tras rechazar un permiso, la tarea dice «Ya no pregunta nada», no cuenta entre las que te esperan y pasa a «Trabajando», por encima de las que ya estaban.

### Mirar un turno terminado en el detalle cuenta como verlo
<!-- capability: task-board; requirement: looking-at-the-detail-of-a-finished-turn-counts-as-seeing-it -->

Si el detalle de una tarea enseña un agente que ha terminado su turno y lo tienes a la vista unos segundos, el turno cuenta como visto en todos los dispositivos, igual que al abrir el agente: sale de «Pendientes», y la tarea deja de esperarte y pasa a «En reposo». Si su agente tiene además un mensaje por decidir, la tarea sigue en «Te esperan» con él hasta que lo decidas. El detalle sigue abierto, con «Turno terminado». Lo mismo pasa si el agente termina mientras tienes abierto su detalle.

Pasar de largo con las flechas, sin detenerte, no lo marca como visto: la tarea te sigue esperando. Si en otros paneles hay más agentes con el turno terminado, solo cuenta como visto el del que enseña el detalle.

### Marcar un turno terminado como leído
<!-- capability: task-board; requirement: a-finished-turn-is-marked-as-read-from-its-card -->

La tarjeta de una tarea que te espera porque su agente ha terminado un turno que aún no has visto tiene el botón «Marcar como leída»: un doble check verde, sin texto, que dice su nombre al pasar el ratón por encima y a los lectores de pantalla. Al pulsarlo no se abre nada: el turno cuenta como visto en todos los dispositivos, la cabecera y «Pendientes» dejan de contarlo y la tarjeta pasa a «En reposo», ya sin el botón. Si tiene también un mensaje por decidir, pierde el botón pero sigue en «Te esperan» con el mensaje. Ninguna otra tarjeta lo tiene: si un agente que has abierto tú ha terminado y el de otro de sus paneles te pregunta algo, su tarjeta enseña la pregunta y no el botón.

En un agente que has abierto tú, cuentan como vistos los turnos terminados de todos sus paneles. En una tarea lanzada desde el tablero, solo el de su agente, aunque en otro panel haya uno que también ha terminado.

Si no se puede marcar, por ejemplo porque la máquina acaba de perder la conexión, un aviso lo dice y la tarea te sigue esperando. Si el agente ya ha empezado otro turno cuando lo pulsas, en él no cambia nada y la tarjeta pasa a «Trabajando».

### El detalle de una tarea
<!-- capability: task-board; requirement: a-task-has-a-detail -->

Al tocar una tarjeta, en cualquier columna, se abre el detalle de su tarea: la mascota de su agente, su estado, la máquina, la carpeta y la rama, sus avisos, lo que se le pidió, entero, y sus enlaces (ver [Enlaces de las tareas](#enlaces-de-las-tareas)). En una tarea en marcha, lo que se le pidió sale plegado y se abre al pulsarlo.

| Tarea | Qué puedes hacer desde el detalle |
|---|---|
| En cola | «Ejecutar ya», «Editar» y «Quitar» |
| En marcha | Ver su terminal y abrir su agente desde él, contestarle o escribirle y, en el menú «⋯», «Marcar como hecha» |
| Hecha | Volver a leer lo que se pidió y «Reabrir» |

La tarjeta ofrece también, sin abrir el detalle, la acción que pide su estado: «Ejecutar ya» en «En cola», «Reintentar» si no se pudo lanzar y «Marcar como leída» si su agente ha terminado un turno que aún no has visto. Para terminar una tarea sin abrir su detalle está «Marcar como hecha», en el menú «⋯» de la tarjeta. Si la tarea se quita del tablero desde otro dispositivo, su detalle se cierra.

### El detalle deja usar el tablero
<!-- capability: task-board; requirement: the-detail-of-a-task-leaves-the-board-in-use -->

En una pantalla de 900 px de ancho o más, el detalle es un panel a la derecha del tablero, que no se oscurece y se sigue pudiendo usar, igual que la cabecera de encima: al tocar otra tarjeta, el panel pasa a esa tarea. En una pantalla más estrecha, como la del móvil, cubre el tablero entero, con su cabecera. Al cerrarlo, el tablero vuelve tal como estaba.

### El terminal de la tarea, en su detalle
<!-- capability: task-board; requirement: the-detail-of-a-task-in-doing-shows-its-terminal -->

El detalle de una tarea de Doing enseña la pantalla del panel de su agente, con sus colores, y la vuelve a leer cada pocos segundos mientras está a la vista, así que puedes seguir lo que hace sin abrirlo. Es solo para mirar: tocarla o teclear sobre ella no envía nada. Si el panel del agente se ha cerrado, enseña el panel activo de los que quedan, y si no se encuentra el agente, lo dice y no enseña ninguna pantalla. Sin ningún detalle abierto, el servidor central no lee ninguna.

### «Ver agente», en la esquina de la pantalla
<!-- capability: task-board; requirement: ver-agente-is-in-the-corner-of-the-detail-s-screen -->

Para abrir el agente en el modo terminal, la pantalla del detalle tiene en su esquina superior derecha el botón «Ver agente», o «Ver terminal» si el agente ya ha terminado y solo queda el shell. Lleva solo el icono de un terminal y no se mueve de ahí al desplazarla. Su nombre sale al pasar el ratón por encima y lo dicen los lectores de pantalla.

### Los botones llevan su icono
<!-- capability: task-board; requirement: every-action-button-carries-an-icon -->

Todos los botones del tablero, del detalle de una tarea, de «Nueva tarea» y de «Límites de la cola» que hacen algo llevan un icono junto a su texto. La misma acción tiene el mismo icono en todas partes, y dos acciones que se ofrecen juntas nunca comparten el suyo: «Ejecutar ya» se reconoce igual en el detalle y en «Nueva tarea». Un botón sin texto tiene un nombre para los lectores de pantalla. Las opciones de la pregunta de un agente llevan, en lugar de icono, su número en el menú del agente.

### En el móvil, una columna cada vez
<!-- capability: task-board; requirement: on-a-phone-the-columns-are-tabs -->

En el móvil el tablero enseña una sola columna, y se cambia de una a otra con cinco pestañas que dicen el nombre de cada columna y cuántas tarjetas tiene. Las cinco caben a lo ancho de la pantalla, sin desplazarlas. Si alguna tarea te espera, la pestaña «Te esperan» destaca sobre las demás, y su nombre lo dice también sin depender del color.

También se cambia de columna deslizando el dedo de lado sobre las tarjetas: la siguiente o la anterior entra siguiendo al dedo y su pestaña queda elegida. En la primera y en la última, el gesto no pasa de ahí. Desplazar las tarjetas hacia abajo no cambia de pestaña, y cada columna conserva el punto por el que ibas: si bajas por «Te esperan», pasas a «Trabajando» y vuelves, ves las mismas tarjetas.

### Ver solo un proyecto
<!-- capability: task-board; requirement: the-board-shows-one-project-when-asked -->

Cuando las tarjetas del tablero son de dos o más repositorios, la cabecera ofrece elegir un proyecto y deja solo las de ese repositorio, cada una en su columna: las de cualquier máquina, en cualquiera de sus clones o worktrees, y también las tareas de «En cola». Los números de las columnas y el salto a quien te espera cuentan entonces solo esas tarjetas, y un botón vuelve a enseñarlas todas.

Dos clones son del mismo proyecto aunque su remoto `origin` esté escrito de otra forma, con mayúsculas o con un nombre propio de la configuración de SSH de esa máquina. Si leer esa configuración tarda demasiado, la carpeta cuenta con el nombre tal como está escrito en su remoto. Una carpeta sin `origin` no es de ningún proyecto.

Elegir un proyecto quita el filtro de una familia, y al revés. El filtro es de cada dispositivo.

### El botón atrás del móvil cierra lo que hay encima del tablero
<!-- capability: task-board; requirement: the-phone-s-back-button-closes-what-is-open-over-the-board -->

En el móvil, el botón atrás cierra paso a paso lo que está abierto encima del tablero antes de salir de él: desde el formulario de una tarjeta o un issue vuelve a su lista, desde la lista vuelve a los tableros y repositorios, y luego cierra el explorador. También cierra el formulario de una tarea del Inbox, «Nueva tarea», «Límites de la cola», la conversación de dos agentes y el detalle de una tarea y, por último, quita el filtro de una familia o de un proyecto. Si abriste el formulario con «Editar» desde el detalle, el primer atrás vuelve al detalle y el segundo, al tablero. Con una conversación abierta desde el detalle, el primero cierra la conversación y el segundo, el detalle. Lo que hayas escrito en un formulario solo se pierde cuando ese formulario se cierra.

### El botón atrás del móvil va del tablero a la lista
<!-- capability: task-board; requirement: the-phone-s-back-button-leaves-the-board-for-the-list -->

En el móvil, sin nada abierto encima del tablero, el botón atrás lleva a la lista de espacios, abrieras el tablero desde donde lo abrieras. Si lo abriste desde un agente, ese agente no aparece por el camino, y otro atrás no vuelve a abrir el tablero.

Si desde el tablero abres el agente de una tarea, o la dirección de un agente en la misma pestaña del navegador, el primer atrás vuelve al tablero y el segundo, a la lista.

En el ordenador, volver atrás en el navegador lleva a donde abriste el tablero, por ejemplo al agente que tenías delante. El atajo del tablero hace lo mismo en cualquier pantalla.

### Ventanas centradas en el ordenador
<!-- capability: task-board; requirement: what-opens-over-the-board-is-a-window-centred-on-a-computer -->

En una pantalla de 900 px de ancho o más, todo lo que se abre encima del tablero sale como una ventana centrada: la rejilla de tableros y repositorios, las columnas de un tablero o un repositorio, una tarjeta o un issue entero, el formulario de una tarea, «Nueva tarea» y «Límites de la cola». En una pantalla más estrecha, como la del móvil, suben desde abajo y se cierran arrastrándolas hacia abajo. Una ventana del explorador abierta encima de otra oscurece la de debajo, así se ve como una ventana aparte.

### Cerrar una ventana cierra solo esa
<!-- capability: task-board; requirement: closing-a-window-over-the-board-closes-only-that-one -->

Un clic o un toque fuera de la ventana de arriba, Escape o arrastrarla hacia abajo cierran solo esa ventana y dejan a la vista la de debajo tal como estaba, igual que el botón atrás del móvil. Por ejemplo, al cerrar una tarjeta entera vuelven las columnas con la misma búsqueda y la misma columna a la vista, y al cerrar el formulario abierto desde una tarjeta vuelve la tarjeta. Sobre la rejilla o las columnas, que son la primera ventana del explorador, cierran el explorador. Al añadir la tarea con «A la cola» o «Ejecutar ya» se cierra el explorador entero. Si no hay ninguna ventana encima del tablero, Escape cierra la conversación de dos agentes y, si no hay ninguna abierta, el detalle de la tarea: con el formulario abierto sobre el detalle, el primer Escape cierra el formulario y el segundo, el detalle. Si estás [dictando el prompt](#dictado-del-prompt) de ese formulario, Escape descarta antes el dictado y no cierra nada.

### Qué guarda una tarea
<!-- capability: task-board; requirement: a-task-holds-its-origin-target-and-launch-options -->

Una tarea guarda de dónde viene (una tarjeta de Trello, un issue de GitHub, un correo, tú mismo, si la has escrito a mano, otro agente que la lanzó o un agente que no ha lanzado el tablero), la máquina, dónde corre (una de las carpetas de «Nuevo espacio» de esa máquina, cuyo espacio se abre, o se reutiliza si ya está abierto, al lanzarla, o una carpeta temporal), el prompt, si corre en un worktree nuevo con su nombre y su rama base, si se salta los permisos y el agente que lanza, Claude Code, Antigravity o Copilot CLI. El prompt, el nombre del worktree y la rama base siguen las mismas reglas que al lanzar sobre ese origen. La tarea recuerda cuándo se añadió y, una vez lanzada, qué agente se abrió para ella.

Una tarea con Antigravity lo muestra como su agente y, cuando la cola la lanza, se abre `agy` con el prompt, que sigue pidiéndole primero que se ponga el nombre de la tarjeta.

Al abrir con «Editar» la tarea de un correo que sigue en el Inbox, el formulario enseña el asunto del correo, sin número, «Correo · » con su cuenta, el prompt que mandó el cliente de correo y «Abrir el correo», que abre la dirección del correo.

El detalle de una tarea que lanzó otro agente enseña su título, qué agente la lanzó, la máquina, la carpeta y el prompt.

El detalle de una tarea en una carpeta temporal enseña «Carpeta temporal» donde el de las demás enseña el nombre de su carpeta. Por ejemplo, el de un correo «Factura de diciembre» que el cliente de correo manda a la cola con la carpeta temporal enseña su asunto, «Correo · » con su cuenta, la máquina y «Carpeta temporal».

### Escribir una tarea a mano
<!-- capability: task-board; requirement: the-owner-writes-a-task-by-hand -->

El botón «Añadir» del tablero abre «Nueva tarea», para encargar un trabajo sin que exista antes una tarjeta, un issue o un correo. Ahí dices qué hay que hacer y eliges el agente, la carpeta o «Carpeta temporal», la máquina, si va en un worktree nuevo, con su nombre y su rama base, y si se salta los permisos. Se añade con «A la cola» o «Ejecutar ya», que no se pueden pulsar mientras no haya texto. No hace falta tener cuenta de Trello ni de GitHub.

Al marcar «En un worktree nuevo», el formulario propone un nombre sacado del texto, como «feature/quita-los-avisos-del-build», que lo va siguiendo hasta que lo cambias a mano.

Un enlace del formulario abre en su lugar el explorador, para traer una tarjeta de Trello o un issue de GitHub. Si lo cierras sin añadir nada, al volver a pulsar «Añadir» el texto sigue como lo dejaste.

### El título de una tarea escrita a mano
<!-- capability: task-board; requirement: a-task-written-by-hand-is-named-after-its-text -->

Una tarea escrita a mano se llama como la primera línea con texto de lo que has escrito, cortada a 90 caracteres con «…», y cambia de título si editas esa línea mientras está en el Inbox. Su agente recibe el texto entero y, como en cualquier otra tarea, se le pide que se ponga ese título como nombre. Cuando el agente termina su turno, la tarea te espera, y llega a Done al cerrarse el agente. Ni al lanzarla ni al acabarla se lee o se cambia nada en Trello ni en GitHub.

### «Nueva tarea» recuerda el último sitio
<!-- capability: task-board; requirement: nueva-tarea-remembers-where-the-last-one-went -->

En cada dispositivo, «Nueva tarea» propone la carpeta, o la carpeta temporal, de la última tarea que escribiste a mano en él, mientras la tenga alguna máquina conectada; si no la tiene ninguna, por ejemplo porque la quitaste de «Nuevo espacio», propone la primera carpeta de la lista. La máquina no se recuerda: propone la menos cargada de las que tienen la carpeta. El agente lo propone como los demás diálogos de lanzamiento. Lo que se recuerda para cada tablero de Trello, cada repositorio de GitHub y cada cuenta de correo va aparte y no se mezcla con esto.

### Solo el panel escribe tareas a mano
<!-- capability: task-board; requirement: only-the-panel-writes-tasks-by-hand -->

Una tarea sin tarjeta, issue ni correo solo se puede añadir desde el panel, con la sesión iniciada. Si la pide un programa con un token de acceso, como la extensión o un cliente de correo, el servidor central la rechaza con un error 400 y el tablero se queda como estaba, aunque el token sea de lectura y escritura.

### Una tarea en una carpeta temporal abre un espacio temporal nuevo
<!-- capability: task-board; requirement: a-task-in-a-temporary-folder-opens-a-new-temporary-space-when-it-launches -->

Una tarea en una carpeta temporal no crea ninguna carpeta mientras espera en el Inbox. Al lanzarse, el servidor central crea una carpeta temporal nueva en su máquina, abre en ella un espacio `tmp-xxxx` cuyo agente queda marcado como temporal y lo arranca con el prompt de la tarea, la instrucción de ponerse el título como nombre y su elección de permisos, igual que en cualquier otra tarea. Desde ahí sigue las reglas del tablero: pasa a Doing y llega a Done cuando se cierra su agente, y entonces su carpeta temporal se borra.

Funciona en cualquier máquina conectada, aunque no tenga carpetas en «Nuevo espacio» ni «Comando al abrir»: una tarea con Claude Code arranca Claude Code en la carpeta temporal nueva. Si la máquina de la tarea se ha quitado del panel mientras esperaba en el Inbox, la tarea lo dice y la cola sigue con la siguiente.

### Sin worktree en una carpeta temporal
<!-- capability: task-board; requirement: a-task-in-a-temporary-folder-has-no-worktree -->

Una tarea en una carpeta temporal no va en un worktree. El servidor central rechaza una tarea nueva o una edición que pide la carpeta temporal junto con un worktree o una rama base, con un mensaje que dice que una tarea en una carpeta temporal no va en un worktree, y no guarda nada: el tablero se queda como estaba.

### «Carpeta temporal» en el formulario de la tarea
<!-- capability: task-board; requirement: the-task-form-offers-the-temporary-folder -->

El formulario de la tarea del panel ofrece «Carpeta temporal» junto a las carpetas, en cualquier máquina conectada. Al elegirla se ocultan la casilla «En un worktree nuevo», su nombre y su rama base, y «A la cola» añade la tarea con la carpeta temporal y sin worktree.

Al editar una tarea del Inbox se puede pasar de una carpeta a la carpeta temporal y al revés. Con la carpeta temporal, la tarea enseña «Carpeta temporal», se queda sin worktree y sigue esperando en su puesto del Inbox; con una carpeta, como «shop», enseña su nombre y se lanza en ella.

Como con las carpetas, el formulario recuerda la carpeta temporal para cada tablero, repositorio o cuenta de correo: después de añadir una tarea del repositorio «acme/shop» en una carpeta temporal de «linux-box», al abrirlo sobre otro issue de ese repositorio propone «Carpeta temporal» y la máquina conectada con menos carga, sea o no «linux-box».

### A la cola o ejecutar ya
<!-- capability: task-board; requirement: a-task-is-added-to-run-now-or-to-the-queue -->

Al añadir una tarea, desde «Nueva tarea», desde el explorador del tablero o desde la extensión, hay dos botones: «A la cola», que la pone la última de la cola, y «Ejecutar ya», que la lanza en ese momento, sin mirar el límite de su máquina ni preguntar nada más: con 10 tareas en curso de 10 en «linux-box», pasa a tener 11. Una tarjeta o un issue solo pueden tener una tarea en cola o en marcha: si ya la tienen, el panel no añade otra y dice cómo está, por ejemplo «La tarjeta ya tiene una tarea en cola». Las tareas escritas a mano no tienen ese límite: puede haber dos con el mismo texto.

### El tablero no tiene un máximo de tareas
<!-- capability: task-board; requirement: the-board-has-no-maximum-of-tasks -->

El tablero admite todas las tareas que añadas, sea cual sea el número de las que ya hay en Inbox y en Doing.

### Lanzar, terminar y reabrir tareas
<!-- capability: task-board; requirement: the-owner-launches-ends-and-reopens-tasks -->

Una tarea en cola se puede lanzar al momento con «Ejecutar ya», editar o quitar. Una en marcha se puede terminar antes de que se cierre su agente con «Marcar como hecha»: pasa a «Hechas», su agente sigue abierto y, si es de un issue, este se cierra igual que al cerrar el agente. Una de «Hechas» se puede quitar o devolver al trabajo con «Reabrir»; si su agente sigue abierto, vuelve a la columna de lo que está haciendo y cuenta otra vez para el límite de su máquina. Ninguna tarea vuelve a la cola. Quitar una tarea no cambia nada en su tarjeta ni en su issue.

Una tarea de «Hechas» cuyo agente sigue abierto no se puede quitar: en lugar de «Quitar», su detalle dice que el agente sigue abierto y ofrece «Ver agente».

### Límites y pausa de la cola
<!-- capability: task-board; requirement: the-owner-sets-the-limits-and-pauses-the-queue -->

Un botón de la cabecera del tablero abre «Límites de la cola», con una fila por máquina del panel: sus tareas en curso y su límite, que es 10 hasta que lo cambias. El límite es un número entero a partir de 1, sin máximo; otro valor, como 0, no se guarda. Cada máquina tiene el suyo: si pones 4 en «mac», «linux-box» sigue con 10. Una máquina que ha pasado su límite enseña su recuento en rojo, como 11/10, y dice con palabras que está por encima. El servidor central guarda los límites para todos los dispositivos, y cambiar el de una máquina en uno no deshace el de otra que se acaba de cambiar en otro.

Ahí está también el interruptor que pausa la cola de todas las máquinas. Con la cola en pausa, la cabecera lo dice en todos los dispositivos y no se lanza ninguna tarea del Inbox por su cuenta, aunque haya hueco; «Ejecutar ya» sigue lanzando.

### Cómo va una tarea en Doing
<!-- capability: task-board; requirement: a-task-in-doing-shows-the-state-of-its-window -->

Cada tarea de Doing dice con palabras en qué estado está su agente y, cuando el servidor central lo sabe, desde hace cuánto: por ejemplo, «Te pregunta» y que lleva así 3 minutos.

| Estado | Cuándo |
|---|---|
| «Lanzando» | Se acaba de lanzar y su agente está arrancando. |
| «Trabajando» | Su agente está con la tarea. |
| «Te pregunta» | Su agente espera la respuesta a una pregunta. |
| «Pide permiso» | Su agente espera un permiso, por ejemplo para ejecutar una orden. |
| «Ya no pregunta nada» | El agente sigue marcado con una pregunta o un permiso, pero ya no hay nada que contestar. |
| «Turno terminado» | Su agente ha acabado su turno. Si ya lo has mirado, sigue diciéndolo, pero no cuenta entre las que te esperan. |
| «Abierta» | Su terminal está abierto y no se conoce el estado de ningún agente. |

Si el servidor central no encuentra el agente, o la máquina no está conectada, la tarea lo dice en lugar del estado; una máquina sin conexión no cuenta como tarea que te espera. Al tocar la tarea se abre su detalle, y «Ver agente» lo abre desde ahí en el modo terminal.

### Done guarda las tareas 7 días
<!-- capability: task-board; requirement: done-keeps-its-tasks-for-7-days -->

Una tarea desaparece de Done a los 7 días de llegar, sin tocar su tarjeta ni su issue. Se queda más tiempo si su agente sigue abierto o si su máquina no responde: en ese caso, hasta que la máquina responde y se sabe que el agente está cerrado. Si la tarea vuelve a Doing, al llegar otra vez a Done empieza a contar de nuevo los 7 días.

### Vaciar «Hechas» de una vez
<!-- capability: task-board; requirement: the-owner-clears-hechas-at-once -->

El botón «Limpiar» de «Hechas» quita del tablero, de una vez y en todos los dispositivos, las tareas de la columna que se pueden quitar, sin esperar a que pasen los 7 días. En el ordenador está en la cabecera de la columna; en el móvil, encima de las tarjetas, siempre a la vista por mucho que bajes. Si no hay ninguna que se pueda quitar, por ejemplo porque la columna está vacía o porque sus agentes siguen abiertos, el botón no sale.

Limpiar no cambia nada en las tarjetas de Trello, los issues ni los correos de los que venían las tareas, no cierra ningún agente y no borra ningún worktree. Si la columna se queda vacía, dice que no tiene ninguna tarjeta, no que no haya terminado nada.

### Qué tareas se quedan al limpiar «Hechas»
<!-- capability: task-board; requirement: clearing-hechas-leaves-what-the-7-days-would-leave -->

«Limpiar» sigue la misma regla que [los 7 días de Done](#done-guarda-las-tareas-7-días): se quedan las tareas cuyo agente sigue abierto y las de una máquina que no responde. La confirmación dice cuántas se quedan y por qué antes de quitar nada: con una tarea en «mac», que está apagada, y otra ya cerrada en «linux-box», avisa de que una se queda porque su máquina no responde y quita solo la otra. Las tareas de una máquina que ya no está en el panel sí se quitan.

El servidor central lo vuelve a comprobar cuando confirmas. Si mientras tanto has reabierto una tarea desde otro dispositivo o se ha vuelto a abrir el agente de otra, las dos se quedan en el tablero, y un aviso dice que una se queda porque su agente sigue abierto.

### «Limpiar» quita solo lo que ves
<!-- capability: task-board; requirement: clearing-hechas-removes-only-what-the-owner-has-in-view -->

Solo se quitan las tareas que enseñaba «Hechas» al pulsar el botón: sus tarjetas y los agentes ya hechos de los [equipos](#sus-agentes) de esas tarjetas, estén plegados o no.

| Caso | Qué pasa al limpiar |
|---|---|
| El tablero enseña [solo un proyecto](#ver-solo-un-proyecto) o una familia | Salen las tareas que deja ver el filtro; las demás siguen ahí al quitarlo. |
| Un equipo entero en «Hechas» | Sale con todos sus agentes: con «plan» y sus dos agentes hechos, la confirmación dice que salen tres tareas, dos de ellas en equipos. |
| Un agente hecho en el equipo de una tarjeta de otra columna | Se queda en su equipo. |
| Un orquestador hecho con un agente que aún trabaja | Sale el orquestador; la tarjeta del agente se queda donde estaba y dice quién lo abrió, como «Abierto por plan». |
| Una tarea que llega a «Hechas» con la confirmación abierta | Se queda. |

### «Limpiar» pide confirmación
<!-- capability: task-board; requirement: clearing-hechas-asks-first -->

Antes de quitar nada, «Limpiar» abre una confirmación que dice cuántas tareas salen, que no se puede deshacer y que aquello de lo que venían se queda como está. Con un filtro puesto, dice también que solo sale lo que el filtro enseña. Si cancelas, pulsas Escape o tocas fuera, no se quita nada. Si el servidor central no responde al confirmar, un aviso dice qué ha fallado y las tareas se quedan.

Con el teclado, la confirmación se abre con el foco en «Cancelar». Al cerrarla, el foco vuelve a «Limpiar» o, si el botón ya no está, a la columna, así que Av Pág desplaza las tarjetas que quedan. También las desplaza después de hacer clic entre dos tarjetas, como en las demás columnas.

### Solo el panel limpia «Hechas»
<!-- capability: task-board; requirement: only-the-panel-clears-hechas -->

«Hechas» solo se puede limpiar desde el panel, con la sesión iniciada. Si lo pide un agente o un programa con un token de acceso, el servidor central lo rechaza con un error 401 y no quita nada. También rechaza, con un error 400, una petición que no dice qué tareas quitar, y pasa por alto las que no conoce.

### Un fondo de estrellas detrás de las columnas
<!-- capability: task-board; requirement: the-board-has-an-animated-background -->

Detrás de las columnas, el tablero tiene un campo de estrellas con los colores del tema, igual en el oscuro que en el claro. Las estrellas salen de un punto bajo del tablero, debajo de las columnas, y vienen hacia ti en curvas suaves, sobre una nebulosa tenue alrededor de ese punto. Las tarjetas de las tareas siguen siendo opacas, así que su texto se lee igual que sin fondo. Si el sistema pide reducir el movimiento, las estrellas se quedan quietas y repartidas por todo el tablero, no juntas en un punto.

## Saltos en el tablero

### La mascota salta a la columna nueva
<!-- capability: board-jumps; requirement: the-mascot-jumps-to-the-new-column -->

Cuando una tarjeta cambia de columna con el tablero a la vista, su mascota salta en arco desde su tarjeta hasta su sitio en la columna nueva, y la tarjeta se abre a su alrededor al caer. La tarjeta antigua se desvanece, las que hacen hueco se deslizan y los recuentos de las columnas cambian al aterrizar. Por ejemplo, si un agente de «Trabajando» te pregunta algo, su mascota salta a lo alto de «Te esperan» y allí se abre su tarjeta con la pregunta.

Ninguna columna se desplaza sola: si el sitio de la tarjeta queda fuera de la vista, la mascota cae en el borde de la columna. Lo que cambió mientras no mirabas el tablero no salta: al abrirlo, cada tarjeta está ya en su columna.

### El rastro del salto
<!-- capability: board-jumps; requirement: the-jump-leaves-a-trail -->

La mascota deja tras de sí un rastro de píxeles a lo largo del arco, más grueso cerca de ella y suelto al final. Lleva el color de su cuerpo en la paleta de su espacio (verde, si el espacio tiene una paleta verde) o, con Antigravity, los colores de su arco, uno al lado del otro. Cuando la mascota aterriza, el rastro se apaga desde el principio y no queda nada en el tablero.

### En el móvil, la mascota salta a la pestaña
<!-- capability: board-jumps; requirement: on-a-phone-the-mascot-jumps-to-the-tab -->

En el móvil, donde se ve una sola columna, la mascota de una tarea que sale de la columna a la vista salta con su rastro hasta la pestaña de la nueva, que marca el aterrizaje. Una tarea que llega a la columna a la vista salta desde la pestaña de la anterior hasta su sitio. Si cambia entre dos columnas que no se ven, solo cambian sus recuentos.

El tablero nunca cambia de columna por su cuenta: si un agente termina su turno mientras miras «Trabajando», su mascota salta a la pestaña «Te esperan», que suma uno, y tú sigues en «Trabajando».

### Los saltos entre un equipo y las columnas
<!-- capability: board-jumps; requirement: an-agent-that-leaves-its-team-or-goes-back-to-it-jumps -->

Con el tablero a la vista, la mascota de un agente también salta cuando sale de su [equipo](#sus-agentes) para tener una tarjeta propia y cuando vuelve a él. Si «tests» te pregunta algo, su mascota salta de su fila a lo alto de «Te esperan», donde se abre su tarjeta, y en el equipo queda su hueco; al contestarle, si «plan» trabaja, salta de la tarjeta a su fila. Al elegir «Separar», salta de su fila a su tarjeta, que se abre en el sitio que le toca en su columna. Con el equipo plegado, salta desde la línea del equipo. En el móvil salta a la pestaña de la columna, que suma uno, y el tablero no cambia de columna.

Valen los mismos límites y excepciones que entre dos columnas: con el movimiento reducido, por ejemplo, la tarjeta aparece poco a poco y nada cruza el tablero. Un cambio de estado dentro del equipo no hace saltar a nadie. Cuando se mueve la tarjeta del orquestador, saltan su mascota y las de los agentes que salen del equipo o vuelven a él; los demás van con la tarjeta, sin saltar:

- Si «plan» termina su turno con «api» trabajando y «docs» en reposo, «plan» salta a «Te esperan» y «api», de su fila a su tarjeta en «Trabajando».
- Si «plan» vuelve a trabajar, salta a «Trabajando» y «api» salta de su tarjeta a su fila.

Si son más que las «Mascotas que saltan a la vez» de ese dispositivo, el resto aparece en su sitio poco a poco.

Mientras pulsas una fila, un hueco o la tarjeta de un agente en «Trabajando», o tienes abierto su menú, no se mueven ni ese agente, ni la tarjeta de su equipo, ni los agentes que hay entre los dos. Al levantar el dedo, la pulsación abre el detalle de ese agente o enseña su tarjeta, como siempre. Una respuesta a medias en una tarjeta de «Te esperan» conserva su texto y no retiene a su orquestador: si «plan» empieza a trabajar, su tarjeta pasa a «Trabajando».

Filtrar el tablero tampoco provoca saltos.

### Cuándo espera una tarjeta para cambiar de columna
<!-- capability: board-jumps; requirement: a-card-in-use-or-a-passing-state-does-not-jump -->

Un cambio de estado que se deshace en menos de un segundo no mueve ninguna tarjeta. Tampoco se mueve la que estás usando: con una respuesta a medio escribir o marcar, con su menú abierto o mientras la pulsas, se queda en su columna, ya con el estado nuevo, hasta que acabas. Así, si alguien contesta en el terminal la pregunta que tú estabas respondiendo en la tarjeta, esta sigue en «Te esperan» con tu texto hasta que lo envías o lo borras. Un texto sin enviar en el detalle no la retiene.

Una tarea que llega a «Hechas» o sale de ella se mueve sin esperar ese segundo. Si manejas el tablero con el teclado, el foco sigue a la tarjeta hasta su columna nueva.

### Sin movimiento, la tarjeta se desvanece y aparece
<!-- capability: board-jumps; requirement: without-movement-a-card-fades-into-its-column -->

Si el sistema pide reducir el movimiento, o el dispositivo tiene las mascotas apagadas, la tarjeta se desvanece en su columna y aparece en la nueva, sin salto, sin rastro y sin que las demás se deslicen. Lo mismo pasa con las tareas que superan el número de saltos a la vez del dispositivo: con seis saltos y diez tareas que cambian al reconectarse una máquina, saltan seis mascotas y las otras cuatro tarjetas aparecen poco a poco.

### Cuántas mascotas saltan a la vez
<!-- capability: board-jumps; requirement: the-owner-chooses-how-many-mascots-jump-at-once -->

En ⚙️ Ajustes › Apariencia, entre los ajustes del dispositivo, «Mascotas que saltan a la vez» fija cuántas pueden saltar juntas: un número entero de 0 a 50, que empieza en 6. Con 0 no salta ninguna y todas las tarjetas cambian de columna desvaneciéndose. El mismo número limita, contados aparte, los [sobres](#un-sobre-vuela-de-un-agente-a-otro) que vuelan a la vez: con 2, si una regla deja pasar tres mensajes juntos, vuelan dos sobres y los tres mensajes salen en quien los recibe. Si escribes otro valor, como 80, el panel dice cuáles admite y conserva el que había. El ajuste vale solo para ese dispositivo y está desactivado mientras «Mascotas de los agentes» esté apagado.

## Respuestas desde el tablero

### La pregunta del agente, en su tarea
<!-- capability: task-agent-reply; requirement: a-task-shows-the-question-its-agent-asks -->

Mientras el agente de una tarea de Doing te pregunta algo o te pide un permiso, la tarjeta y el detalle de la tarea lo enseñan: el texto y las opciones, con las palabras del agente y en su orden. En un permiso se ve lo que quiere ejecutar, como `pnpm test`. Una opción que en la pantalla del agente ocupa varias filas sale entera, también si esa pantalla es estrecha como la de un móvil. Cuando el agente recibe la respuesta, la des donde la des, la pregunta desaparece en unos segundos y la tarea dice que el agente trabaja.

### Contestar con un toque
<!-- capability: task-agent-reply; requirement: a-question-with-one-answer-takes-an-option-with-one-press -->

En una pregunta de una sola respuesta que sale sin páginas, o en un permiso, basta con pulsar una opción: el agente la recibe como si la hubieras elegido en el terminal y sigue. Funciona con Claude Code, Antigravity y Copilot CLI, también en los menús que se manejan con las flechas. Si rechazas un permiso, la orden no se ejecuta. Mientras se da la respuesta, las opciones quedan desactivadas. Si el panel está en el modo de copia de tmux, no se teclea nada y el panel dice que el agente no puede recibirlo en ese momento.

### Preguntas con varias respuestas
<!-- capability: task-agent-reply; requirement: a-question-with-several-answers-is-sent-with-a-button -->

Una pregunta que admite varias respuestas enseña sus opciones como casillas. Si sale sin páginas, están marcadas igual que en el terminal, sobre un botón «Enviar» que no se puede pulsar si no hay nada marcado ni escrito. El agente recibe exactamente las opciones marcadas al pulsar «Enviar»: si en el terminal estaba marcada la segunda y en la tarjeta la quitas y marcas la primera, recibe solo la primera.

### Contestar con tus palabras
<!-- capability: task-agent-reply; requirement: a-question-takes-a-free-answer -->

Cuando la pregunta del agente tiene un campo para responder con tus palabras, la tarjeta y el detalle ofrecen «Otra respuesta…», que abre un cuadro de texto con «Cancelar» y, si la pregunta sale sin páginas, «Responder»; en una página, el texto se manda con el «Enviar» de todas. El texto llega entero, sin los espacios sobrantes de alrededor y con sus saltos de línea, o con espacios en su lugar si el campo del agente no los admite. En una pregunta con varias respuestas se puede mandar junto con las opciones marcadas.

Un permiso solo ofrece sus opciones. Tampoco hay «Otra respuesta…» si el servidor central no reconoce el campo de la pregunta, por ejemplo en una versión nueva del agente: quedan las opciones y «Ver agente».

### La respuesta va solo a la pregunta que viste
<!-- capability: task-agent-reply; requirement: an-answer-goes-only-to-the-question-it-was-given-to -->

Justo antes de teclear, el servidor central vuelve a leer la pantalla y no escribe nada si ya no está la misma pregunta con las mismas opciones. Si la contestaste en el terminal y ahora el agente pide un permiso, pulsar una opción antigua no lo acepta: el panel dice que esa pregunta ya no está y la tarjeta enseña el permiso.

Una cuenta atrás no convierte la pregunta en otra: si Claude Code avisa en un permiso de que lo bloqueará en 0:46, puedes contestarlo desde la tarjeta mientras siga en pantalla, aunque hayan pasado 20 segundos. Si lo que hay ahora es el permiso de otra orden, con su propia cuenta atrás, no se teclea nada.

Con una respuesta escrita, comprueba la pantalla en cada paso y solo la envía cuando el campo de esa pregunta enseña el texto o, si es largo, lo que el agente enseña de él: el final o su número de líneas. Si no puede darla, lo dice, ofrece abrir el agente cuando hace falta y tu texto se queda en el panel para copiarlo o volver a enviarlo.

### Una sola cosa a la vez para cada agente
<!-- capability: task-agent-reply; requirement: only-one-thing-is-typed-to-an-agent-at-a-time -->

Mientras el servidor central da una respuesta o un texto a un agente, rechaza cualquier otro para ese agente y dice que ya hay uno en camino. El agente de otro panel sí puede recibir el suyo mientras tanto. Si contestas la misma pregunta casi a la vez en el móvil y en el ordenador, el agente recibe una sola respuesta y el otro dispositivo te explica por qué no se ha dado la suya.

### Varias preguntas a la vez, en páginas
<!-- capability: task-agent-reply; requirement: several-questions-asked-at-once-show-as-pages -->

Cuando el agente de una tarea hace varias preguntas a la vez, la tarjeta y el detalle las enseñan todas como páginas, con una a la vista: su número y cuántas son («2/3»), su nombre si el agente le da uno («1/2 · Base») y una flecha a la anterior y otra a la siguiente. Puedes leerlas todas antes de contestar ninguna, sin que se teclee nada en el agente. La primera a la vista es la primera sin respuesta, y lo que el agente dice de todas ellas, como «¿Cómo montamos el informe?», sale encima de cada página.

Funciona con Claude Code, Antigravity y Copilot CLI. Una pregunta sola sigue sin páginas y se contesta con un toque.

### Cambiar una respuesta antes de enviarlas
<!-- capability: task-agent-reply; requirement: the-answer-of-a-page-can-be-changed-until-all-are-sent -->

En una página de una sola respuesta, pulsar una opción la marca y pasa a la siguiente página sin respuesta, si queda alguna. En el agente no se teclea nada: hasta que pulsas «Enviar», puedes volver a cualquier página y cambiar lo que contestaste.

Un texto tuyo también es la respuesta de su página. Si la página admite una sola respuesta, sustituye a la opción marcada: con «PostgreSQL» marcada, escribir «MariaDB» en «Otra respuesta…» la desmarca. Si admite varias, se suma a las opciones que marques, y la página sigue a la vista mientras eliges.

### Páginas de texto y respuestas propuestas
<!-- capability: task-agent-reply; requirement: a-page-starts-with-its-text-box-or-with-what-the-agent-proposes -->

Una página sin opciones, como la que pide el nombre de un informe, enseña directamente su cuadro de texto. Si el agente propone una respuesta, como hace Copilot CLI, su página ya sale contestada con ella y la primera a la vista es la siguiente sin respuesta; puedes volver y marcar otra. Lo que ya se haya contestado en el agente cuenta más que la propuesta.

### Un solo «Enviar» para todas las páginas
<!-- capability: task-agent-reply; requirement: the-answers-of-the-pages-are-sent-together -->

Las páginas tienen un único «Enviar», que da al agente las respuestas y las confirma, sin nada más que pulsar: el paso con el que Claude Code pide confirmarlas no llega a salir en la tarjeta. La tarjeta dice cuántas páginas quedan sin respuesta («Falta 1 pregunta»), y el botón solo está desactivado si no la tiene ninguna. Mientras se dan las respuestas, las páginas quedan desactivadas.

Cada pregunta recibe la suya aunque en el agente hayas ido a otra con las flechas. Vale igual para opciones, textos y números: si Copilot CLI proponía 2 copias y escribes «3», recibe «3».

### Enviar sin contestarlas todas
<!-- capability: task-agent-reply; requirement: the-pages-with-no-answer-are-sent-unanswered -->

No hace falta contestar todas las páginas: «Enviar» da al agente las respuestas que haya y deja las demás preguntas sin contestar, sean las que sean, salvo la que haga falta para dar nombre a una respuesta sola. De una pregunta sin contestar, el agente nunca recibe la opción que tenga bajo el cursor ni una propuesta suya que hayas quitado en la tarjeta. Si la habías contestado en el agente y la tarjeta no lo enseña, por ejemplo porque después volviste atrás en el terminal, se conserva esa respuesta.

Cuando la que queda sin contestar es la última, Antigravity la recibe como omitida. Copilot CLI no puede enviar las demás sin una respuesta a la última si esta tiene opciones y admite una sola: en ese caso recibe «(sin contestar)». Si la última es de texto y has contestado las otras dos de tres, sigue solo con esas dos respuestas.

### Una respuesta sola llega con su pregunta
<!-- capability: task-agent-reply; requirement: a-lone-answer-reaches-the-model-with-its-question -->

Cuando un formulario de varias preguntas lleva una sola respuesta, Copilot CLI se la da a su modelo sin decir a qué pregunta contesta. Para que no tenga que adivinarlo, «Enviar» contesta también otra pregunta con «(sin contestar)», y las dos llegan con su nombre. Si de una base de datos, un nombre y un número de copias solo contestas las copias, con 3, el modelo recibe 3 como copias, «(sin contestar)» como nombre y nada de la base de datos. Lo que hayas contestado en el agente también cuenta, aunque la tarjeta no lo enseñe: con una respuesta allí y otra en la tarjeta, el modelo recibe las dos con su nombre y no se añade nada.

La respuesta se envía sola, y el kit avisa al modelo de que solo se contestó una, si esa otra pregunta:

- no admite un texto o solo ofrece una opción;
- no cabe en la pantalla del agente y el servidor central no puede agrandarla;
- tiene algo a medio escribir en el agente, que se queda allí y no se envía.

Hay un caso en el que el envío se detiene, como con cualquier respuesta que el servidor central no puede dar: lo que está a medio escribir es de la última pregunta y esta tiene opciones y admite una sola. Copilot CLI no puede enviar las demás sin una respuesta a esa.

Si cancelas las preguntas en el terminal mientras el servidor central las contesta, no pulsa más teclas y la tarjeta dice que revises el agente.

### Lo que contestas en el agente también cuenta
<!-- capability: task-agent-reply; requirement: what-is-answered-in-the-window-counts -->

Puedes contestar unas preguntas en el terminal y otras en el tablero. Las páginas anteriores a la que enseña el agente cuentan como contestadas allí: dicen «Contestada en el agente», no retienen «Enviar» y el agente se queda con la respuesta que tiene, salvo que des otra en el tablero. Las posteriores cuentan como pendientes, también si las habías contestado en el terminal y luego volviste atrás. Si las contestaste todas en el terminal y solo falta confirmarlas, «Enviar» las confirma.

Si en el agente pasaste de largo una pregunta sin contestarla, «Enviar» se detiene y te avisa una vez: el agente no sigue, y la tarjeta enseña esa página y dice que no tiene respuesta. Desde entonces cuenta entre las que faltan: puedes contestarla o pulsar «Enviar» otra vez para mandar las demás sin ella.

### Lo marcado en el agente sale marcado en su página
<!-- capability: task-agent-reply; requirement: the-page-the-window-shows-starts-with-the-options-marked-there -->

La página de la pregunta que enseña el agente empieza con las opciones que estén marcadas allí, por delante de las que él proponga, siempre que se vean en su pantalla y no las acompañe un texto. Si en el terminal marcaste «Correo» sin enviarlo, en la tarjeta sale marcada y puedes quitarla antes de pulsar «Enviar».

### Una marca en el nombre de una opción no es una respuesta
<!-- capability: task-agent-reply; requirement: a-mark-an-option-carries-in-its-own-name-is-no-answer -->

Si el agente llama a una opción «✔ PostgreSQL», con una marca como la que él mismo pone junto a una respuesta, la opción solo cuenta como marcada cuando el agente la marca de verdad. Mientras tanto, su página sale sin nada marcado y cuenta entre las que faltan. Si en el agente la pasaste de largo, «Enviar» no la da por contestada: se detiene y la tarjeta dice que no tiene respuesta.

### «Otra respuesta…» en las páginas
<!-- capability: task-agent-reply; requirement: a-page-offers-a-free-answer-when-its-field-is-recognised -->

Una página con opciones ofrece también «Otra respuesta…». Si la pantalla del agente enseña una pregunta con opciones cuyo campo el servidor central no reconoce, por ejemplo en una versión nueva del agente, ninguna página con opciones la ofrece: quedan las opciones y «Ver agente».

Si eso se descubre al enviar, al llegar a una página que lleva un texto, no se confirma nada ni se teclea en esa pregunta: la tarjeta enseña la página, con tu texto a la vista, y dice que no admite texto.

### Las respuestas se conservan hasta que el agente las recibe
<!-- capability: task-agent-reply; requirement: the-answers-of-the-pages-stay-until-the-agent-takes-them -->

Lo que marcas y escribes en las páginas se conserva mientras el panel esté abierto, aunque abras otro agente y vuelvas al tablero, con la misma página a la vista. Vale solo para esas preguntas: las siguientes empiezan sin respuestas, aunque sean las mismas. Si contestas en el terminal unas preguntas para las que habías escrito un texto en el tablero, el texto queda como «Tu respuesta sin enviar», para copiarlo, enviarlo o descartarlo.

Si el servidor central no puede darlas todas, por ejemplo porque el agente tarda en enseñar la pregunta siguiente, no confirma ninguna, el panel lo dice y ofrece abrir el agente, y las páginas conservan sus respuestas. Al pulsar «Enviar» otra vez, el agente recibe las de las páginas, con los textos enteros aunque sean más largos de lo que enseña su campo.

### Un texto escrito en el agente solo se cambia allí
<!-- capability: task-agent-reply; requirement: a-text-of-the-window-is-only-changed-there -->

Si el agente ya tiene un texto como respuesta de una página o a medias en su campo, lo haya escrito quien lo haya escrito, el tablero no lo sustituye por otro. Al pulsar «Enviar» con un texto distinto en esa página, no se confirma nada: el panel enseña la página, dice que hay algo escrito en el agente y ofrece abrirlo para cambiarlo allí. Pasa también si el agente recibió «MariaDB» en un envío que se quedó a medias y después escribes «Oracle». Hay dos textos que sí se cambian desde el tablero, por otro texto o por una opción: el que propone el propio agente y, en Copilot CLI, «(sin contestar)», que solo dice que nadie ha contestado. Si un envío a medias lo dejó en una pregunta y luego la contestas en la tarjeta, Copilot CLI recibe solo tu respuesta.

### Varias preguntas, de una en una
<!-- capability: task-agent-reply; requirement: questions-the-hub-cannot-list-are-answered-one-by-one -->

Si la máquina no dice qué preguntas hace el agente a la vez, porque su kit es anterior a las páginas o porque son demasiado largas, o si la pantalla del agente no enseña ninguna de ellas, la tarea no tiene páginas: enseña la que el agente tiene en pantalla y, al contestarla, la siguiente. Si al final pide confirmarlas todas, como Claude Code, la tarea enseña también ese paso, con las opciones de enviar las respuestas o cancelar. Un agente sin ese paso, como Antigravity, las recibe todas al contestar la última.

### Una pregunta se lee entera aunque la pantalla del agente sea baja
<!-- capability: task-agent-reply; requirement: a-question-is-read-whole-whatever-the-height-of-its-window -->

Una pregunta sale en el tablero con todas sus opciones, y se puede contestar con cualquiera de ellas, también cuando la pantalla del agente es demasiado baja para enseñarlas, como la deja el teclado de un móvil. Si ninguna terminal muestra ese agente, el servidor central hace más alta su pantalla durante el momento que tarda en leer la pregunta o en teclear la respuesta, y después la deja como estaba, con cada panel en su sitio y a su tamaño si está dividida. Con una pregunta de cuatro opciones en una pantalla de 15 filas que solo enseña la primera, la tarjeta ofrece las cuatro y, si pulsas la tercera, el agente sigue con ella. Funciona aunque el agente no avise de que hay más opciones, como Copilot CLI, y aunque sus descripciones sean largas: la tarjeta enseña las opciones sin ellas.

Mientras tienes el tablero abierto y en la pantalla del agente no cambia nada, esta crece una sola vez para leer la pregunta. El servidor central solo la vuelve a leer si la lectura pudo fallar, si la pantalla ha cambiado desde entonces o si ningún tablero ha preguntado por ella en 10 segundos, así que un segundo permiso sale en la tarjeta aunque deje a la vista las mismas filas que el primero. Si la pregunta sigue siendo la misma, por ejemplo porque lo que cambia es otro panel, la lee cada vez más de tarde en tarde, hasta una vez cada 30 segundos. Mientras tanto, el detalle de la tarea sigue enseñando su pantalla al tamaño de siempre.

El servidor central nunca cambia el tamaño de un agente que muestra alguna terminal, ni el de uno al que tú le has fijado el tamaño. Si abres el agente justo en ese momento, toma el tamaño de tu terminal.

### Una pregunta que no se puede leer desde el tablero
<!-- capability: task-agent-reply; requirement: a-question-the-hub-cannot-read-offers-the-window -->

Si el agente espera una respuesta o un permiso que el servidor central no puede leer entero en su pantalla, la tarjeta y el detalle dicen que hay que contestar en el agente, con «Ver agente», y no enseñan ninguna opción. Pasa, por ejemplo, con una pregunta cuyas opciones no caben en la pantalla de un agente que tienes abierto en una terminal: la pantalla conserva su tamaño, y la tarjeta no ofrece las pocas que se ven como si fueran todas.

Si en la pantalla ya no hay ninguna pregunta, sino la caja de entrada del agente, como después de rechazar un permiso, la tarea dice que ya no pregunta nada y el detalle ofrece «Escríbele algo» para decirle qué hacer en su lugar.

### Escribir al agente de una tarea
<!-- capability: task-agent-reply; requirement: the-owner-writes-to-the-agent-of-a-task -->

El detalle de una tarea de Doing tiene un cuadro, «Escríbele algo», para mandarle un texto a su agente sin abrirlo, tanto si trabaja como si espera. «Enviar» lo pega en su caja de entrada y lo envía sin interrumpir lo que esté haciendo: a un agente que ya terminó su turno le puedes decir «Ahora súbelo a una rama» y se pone con ello. El texto llega tal como lo escribiste, sin nada añadido, y puede tener hasta 10 000 caracteres.

Mientras el agente te pregunta algo o te pide un permiso, el cuadro no aparece, y una tarea de Done tampoco lo tiene. En el móvil, con el teclado abierto, las flechas, el cuadro y «Enviar» siguen a la vista, y un texto largo se desplaza dentro de su cuadro.

### Un texto que empieza por «!» no se ejecuta
<!-- capability: task-agent-reply; requirement: a-text-that-starts-with-never-runs-in-a-shell -->

Los agentes toman lo que empieza por «!» como una orden para el shell. Un texto tuyo que empiece así, como «!importante: no toques la base de datos», llega al agente como un mensaje y no ejecuta nada. Si el agente no tiene forma de recibirlo como texto, como Copilot CLI, el servidor central no teclea nada, el panel explica que lo ejecutaría como una orden y el texto se queda en el cuadro.

### Un texto que empieza por «/» es una orden del agente
<!-- capability: task-agent-reply; requirement: a-text-that-starts-with-is-an-order-to-the-agent -->

Un texto que empieza por «/» se envía como cualquier otro, así que el agente lo ejecuta si es una de sus órdenes, igual que si lo teclearas en el terminal: «/clear» desde «Escríbele algo» vacía la conversación de Claude Code.

### Lo que haya en la caja del agente se respeta
<!-- capability: task-agent-reply; requirement: what-is-in-the-agent-s-input-box-is-kept -->

El servidor central solo pega un texto tuyo en una caja de entrada que ve vacía. Si en el terminal habías dejado algo a medias, como «revisa el», no lo toca: el panel dice que hay algo escrito en ella y tu texto sigue en el detalle. Lo mismo pasa si la caja no está a la vista, por ejemplo con el panel en el modo de copia de tmux: no se teclea nada y el panel dice por qué.

### Lo que no has enviado se guarda
<!-- capability: task-agent-reply; requirement: a-text-not-sent-is-kept-while-the-panel-is-open -->

Una respuesta o un texto a medias siguen como los dejaste aunque cierres el detalle o salgas del tablero, por ejemplo para mirar el agente antes de contestar. Se guardan mientras el panel siga abierto, cada tarea con los suyos, hasta que los envías, los borras o la tarea sale de Doing. Si sigues escribiendo mientras se envía un texto, el agente recibe lo que mandaste y el cuadro conserva lo que hay en él.

Si la pregunta desaparece antes de que envíes tu respuesta, la tarjeta la enseña como «Tu respuesta sin enviar», con «Descartar» y «Enviar».

### Solo el panel contesta y escribe por ti
<!-- capability: task-agent-reply; requirement: only-the-panel-answers-and-writes-for-the-owner -->

Leer la pregunta de una tarea, contestarla o escribir a su agente solo se puede desde el panel, con tu sesión. El servidor central lo rechaza, sin teclear nada, si lo pide un token de acceso, aunque sea de lectura y escritura, el token de los agentes de una máquina o la página de otro sitio.

### Las preguntas se leen solo si alguien mira
<!-- capability: task-agent-reply; requirement: questions-are-read-only-while-somebody-looks -->

El servidor central solo lee las preguntas de las pantallas mientras algún dispositivo tiene el tablero a la vista, y solo en las tareas de Doing cuyo agente espera una respuesta o un permiso. Con el tablero cerrado, o con todos los agentes trabajando, no lee ninguna pantalla para buscarlas.

## Mensajes en el tablero

### Un agente que quiere escribir a otro te espera
<!-- capability: board-agent-messages; requirement: an-agent-with-a-message-that-waits-goes-to-te-esperan -->

Un agente en marcha que ha enviado un mensaje pendiente de tu decisión está en «Te esperan», aunque siga trabajando, y cuenta entre los que te esperan. Su tarjeta conserva la etiqueta de lo que hace: si «checkout» quiere escribir a «tests» y sigue con lo suyo, sale en «Te esperan» y dice «Trabajando». Vuelve a su sitio cuando no le queda ningún mensaje por decidir, salvo que te espere por otro motivo, como una pregunta.

Si está en un [equipo](#sus-agentes), sale de él con su propia tarjeta y deja un hueco que dice «quiere enviar un mensaje», si no te espera por nada más. Si es el orquestador, su tarjeta va a «Te esperan» con su equipo, salvo los agentes que trabajan: cada uno deja un hueco y [tiene su tarjeta en «Trabajando»](#un-agente-que-trabaja-sale-de-un-equipo-que-no-está-en-trabajando). Todos los dispositivos lo ven en la misma columna y en el mismo puesto.

### Decidir el mensaje desde la tarjeta de quien lo envía
<!-- capability: board-agent-messages; requirement: the-card-of-the-sender-decides-the-message -->

La tarjeta y el detalle de un agente enseñan cada mensaje suyo que espera tu decisión, el más antiguo primero: «Quiere escribir a tests», hasta tres líneas del texto, sin marcas de formato, y las mismas tres decisiones que en «Pendientes», donde el mensaje sigue también. Si el agente de destino no está abierto, dice que al aceptar se abrirá uno nuevo, o que se volverá a abrir el que se cerró, y la tercera decisión es «Permitir a su equipo» en lugar de «Permitir siempre».

Al pulsar «Rechazar», el mensaje sale de la tarjeta y de «Pendientes», y el agente vuelve a su columna. Si solo te espera un agente, por un mensaje, «Te esperan 1» en la cabecera abre su detalle con el mensaje y sus botones.

### Un mensaje que deja de esperar sale de la tarjeta
<!-- capability: board-agent-messages; requirement: a-message-that-stops-waiting-leaves-the-card -->

Cuando un mensaje deja de esperar sin que lo decidas en ese dispositivo, porque caduca o porque lo decides en otro, sus botones desaparecen al momento de la tarjeta, del detalle y de la conversación. La conversación dice entonces qué ha sido de él, por ejemplo que caducó sin decidir, y la tarjeta del agente vuelve a su sitio.

### Un sobre vuela de un agente a otro
<!-- capability: board-agent-messages; requirement: an-envelope-flies-from-the-sender-to-the-receiver -->

Con el tablero a la vista, cuando un mensaje se acepta, lo aceptes tú, una regla o un permiso de equipo, un sobre vuela una vez desde la mascota de quien lo envía hasta la de quien lo recibe, que queda marcada unos segundos. Si el que lo envía estaba en «Te esperan» solo por ese mensaje, primero salta de vuelta a su columna y luego sale el sobre. Si lo dejó pasar una regla, ninguna tarjeta cambia de columna.

#### Dónde aterriza

- Si el que lo recibe está en un equipo plegado, en su mascota de la línea del equipo.
- En el móvil, si el que lo recibe está en otra columna, en la pestaña de esa columna. Si ninguno de los dos está en la columna a la vista, no vuela nada.
- Si el que lo recibe todavía no tiene tarjeta, porque twb lo abre para el mensaje, el sobre sale cuando el mensaje se entrega y su tarjeta está en el tablero.

#### Cuándo no vuela

No hay sobre si el sistema pide reducir el movimiento, si las mascotas están apagadas en ese dispositivo o si el mensaje se aceptó mientras no mirabas el tablero. El mensaje sale igualmente en la tarjeta de quien lo recibe.

### El último mensaje recibido, en la tarjeta
<!-- capability: board-agent-messages; requirement: the-last-message-received-stays-at-its-receiver -->

La tarjeta de un agente, su fila en un equipo y su detalle enseñan el último mensaje que ha recibido de otro agente: «De checkout», cuándo se entregó y hasta dos líneas del texto, sin marcas de formato. Se queda ahí hasta que llega otro o el servidor central lo olvida, también cuando la tarjeta pasa a «Hechas». Dice que se ha entregado, nunca que el agente lo haya leído.

Los avisos que escribe el propio twb, como el de que un agente del equipo ha terminado, no salen ni sustituyen al mensaje que había. Con un equipo plegado, los mensajes de los agentes que lleva dentro tampoco se ven.

### Un mensaje aceptado que aún no ha llegado
<!-- capability: board-agent-messages; requirement: a-message-accepted-and-not-delivered-says-why -->

Un mensaje aceptado que todavía no se ha entregado sale en la tarjeta de quien lo recibe, delante del último entregado, con el borde discontinuo y, en lugar de la hora, lo que espera:

- que contestes a lo que te pregunta ese agente («Le llegará cuando le contestes»);
- que su máquina se conecte;
- que salgas del modo de copia de su terminal;
- que el agente arranque.

Si no lo retiene nada de eso, dice que le llegará enseguida. La conversación da el mismo motivo. Una vez entregado, el borde pasa a ser continuo y sale la hora.

### Abrir un mensaje entero
<!-- capability: board-agent-messages; requirement: a-message-opens-whole -->

Pulsar un mensaje en una tarjeta, en una fila o en un detalle abre la conversación de sus dos agentes, quepa o no su texto, y no el detalle del agente. «Leer entero ›» solo aparece cuando el texto no cabe en las líneas que tiene.

### La conversación de dos agentes
<!-- capability: board-agent-messages; requirement: the-conversation-shows-what-two-agents-wrote-to-each-other -->

La conversación se abre a la derecha del tablero, o a pantalla completa en el móvil, con los mensajes que el servidor central guarda entre los dos agentes, del más antiguo al más nuevo y con el último a la vista. Los del agente desde el que la abriste van a la derecha y los del otro, a la izquierda, cada uno con su mascota, su nombre, su hora y el texto con su formato. Los mensajes nuevos aparecen al final mientras está abierta. En el ordenador, pulsar una tarjeta la cierra y abre el detalle de esa tarjeta.

| Mensaje | Cómo sale |
|---|---|
| Largo | Cortado, con «Ver entero» |
| Pendiente de tu decisión | Entero, por largo que sea, con sus botones debajo |
| Rechazado, caducado o no entregado | Con lo que ha pasado debajo del texto |

Si el panel no tiene conexión, dice que no se pudieron leer los mensajes y ofrece «Reintentar».

### Una conversación con cada agente
<!-- capability: board-agent-messages; requirement: an-agent-that-writes-to-several-has-one-conversation-with-each -->

Si el agente se ha escrito con varios, arriba de la conversación hay un botón para cada uno, con el del último mensaje primero, que enseña la conversación con él. Por ejemplo, si «tests» se ha escrito con «checkout» y después con «docs», al abrirla desde el mensaje de «checkout» salen «docs» y «checkout», con este elegido. Si solo se ha escrito con uno, no hay botones.

### A qué responde un mensaje
<!-- capability: board-agent-messages; requirement: an-answer-says-what-it-answers-when-it-is-not-the-one-above -->

Un mensaje que responde a otro de la conversación dice «Responde a» y el principio de ese otro, pero solo si no es el que tiene justo encima. Si «checkout» envía dos mensajes seguidos y «tests» contesta al primero, la respuesta dice a cuál; si contesta al último, no hace falta.

### En qué tarjeta sale cada mensaje
<!-- capability: board-agent-messages; requirement: a-message-finds-the-cards-of-its-two-agents -->

Cada mensaje sale en las tarjetas de los dos agentes que nombra. Si tmux se reinicia en una máquina y sus agentes vuelven en tarjetas nuevas, los mensajes pasan a la nueva, que se reconoce por la máquina, el espacio y el nombre cuando solo hay una así y no puede ser la de [otro agente con el mismo nombre](#la-tarjeta-de-otro-agente-con-el-mismo-nombre). También los que esperan tu decisión: la tarjeta nueva va a «Te esperan» con el mensaje y sus botones, y la antigua se queda en «Hechas» sin él. En cambio, si cierras un agente y abres otro con el mismo nombre sin que tmux se haya reiniciado, el nuevo empieza sin mensajes y la tarjeta de «Hechas» conserva los suyos.

| Caso | Qué pasa |
|---|---|
| El que envía no tiene tarjeta en el tablero | El mensaje que espera tu decisión sale solo en «Pendientes». |
| El que envía está en «Hechas» | Su tarjeta, o su fila entre los hechos de un equipo, enseña el mensaje con sus botones, pero no cuenta entre los que te esperan. |
| Uno de los dos ya no está en el tablero | La conversación se abre igual, con los mensajes de ambos, y dice que ya no está. |
| Los dos están en paneles de la misma tarjeta | Sus mensajes salen en ella, sin sobre. |

### La tarjeta de otro agente con el mismo nombre
<!-- capability: board-agent-messages; requirement: another-agent-of-the-same-name-is-not-an-end-of-the-message -->

Si dos agentes abiertos a la vez se llaman igual, la tarjeta de uno nunca enseña los mensajes del otro. Por ejemplo, con dos «tests», si el que envió un mensaje se cierra y quitas su tarjeta del tablero, el mensaje que espera tu decisión queda solo en «Pendientes», y no pasa a la tarjeta del otro. Tampoco pasa si twb intenta volver a abrir el que se cerró y no consigue arrancarlo.

Cuando tmux se reinicia, twb no puede saber cuál de los dos ha vuelto, así que la tarjeta nueva de un «tests» no enseña los mensajes de ninguno de los de antes.

### Los mensajes de una máquina sin conexión
<!-- capability: board-agent-messages; requirement: a-disconnected-machine-keeps-its-messages -->

Mientras la máquina de quien envía un mensaje no responde, su tarjeta sigue atenuada en «Te esperan», con el mensaje y sus botones, y puedes decidirlo igual. Una vez decidido, el mensaje sale de la tarjeta, que se queda ahí hasta que la máquina vuelve a responder y entonces va a su sitio.

### Solo los mensajes que enseña el tablero
<!-- capability: board-agent-messages; requirement: the-hub-sends-the-board-only-the-messages-it-draws -->

Para que el tablero siga ligero con un historial largo, el servidor central manda a cada panel solo los mensajes aceptados que aún no se han entregado y el último que ha recibido cada agente, con el texto recortado y sin marcas de formato. Con 500 mensajes guardados de diez agentes, un panel que se conecta recibe diez. La conversación entera se pide al abrirla, y solo puede pedirla el panel: el servidor central la niega al token de mensajes de una máquina y a los tokens de acceso.

## Agentes en el tablero

### Cada agente está en el tablero
<!-- capability: board-sessions; requirement: every-window-with-an-agent-is-on-the-board -->

Doing enseña también los agentes que no ha lanzado el tablero. Cada agente de Claude Code, Antigravity o Copilot CLI es una tarea en marcha, lo haya abierto quien lo haya abierto, en todas las máquinas del panel que responden, también si ya estaba abierto antes de arrancar el servidor central. Si abres Claude Code desde una terminal, su tarjeta sale en unos segundos. Un terminal no sale en el tablero hasta que arranca en él un agente.

Si el agente lo ha abierto otro, puede ser una fila en el [equipo de su orquestador](#sus-agentes) en lugar de una tarjeta: cuando un mensaje de «plan» abre «tests» y los dos trabajan, «tests» es una fila de la tarjeta de «plan». Si «plan» está en reposo, «tests» tiene su tarjeta en «Trabajando» y deja un hueco en la de «plan».

Una tarea lanzada desde el tablero no sale dos veces: mientras el servidor central lanza una en una máquina, no añade nada por los agentes de esa máquina. Al reiniciar el servidor central, los agentes que no ha lanzado el tablero conservan su tarjeta y el tiempo que llevaban.

### La tarjeta de un agente cambia con él
<!-- capability: board-sessions; requirement: a-session-s-card-follows-its-window -->

La tarjeta de un agente que no ha lanzado el tablero se llama como él y cambia de nombre con él: si pasa de «claude» a «Arreglar el login», la tarjeta también. Enseña qué agente es, su máquina, su espacio y la rama en la que trabaja; «Agente» y la carpeta salen solo en su detalle. Cuando el agente ya no está, se queda con los últimos datos que tuvo.

Desde ella puedes hacer lo mismo que con una tarea lanzada que está en Doing: ver su estado y su terminal, contestar a sus preguntas, escribir a su agente y, en su menú «⋯», abrirlo con «Ver agente» o terminar la tarjeta con «Marcar como hecha». No se puede editar ni enseña lo que se le pidió, porque el tablero no le pidió nada.

### Los agentes de varios paneles comparten una sola tarjeta
<!-- capability: board-sessions; requirement: a-window-with-several-agents-has-one-card -->

Si un agente que no ha lanzado el tablero está dividido en paneles y hay más agentes en ellos, comparten una sola tarjeta, que enseña el que tiene el estado más urgente: si uno trabaja y otro te pregunta algo, sale la pregunta. El detalle enseña el estado, la pregunta y el terminal de ese mismo agente. Lo que contestas o escribes llega solo al agente que tenías a la vista al enviarlo, y se rechaza si ya no está.

Mientras tengas algo sin enviar para uno de ellos, la tarjeta o el detalle donde lo escribes se queda en ese agente y te avisa si otro espera una respuesta o ha terminado su turno. Al enviarlo, si otro te ha preguntado algo, el detalle pasa a su pregunta.

### El detalle sigue en el agente que ha terminado su turno
<!-- capability: board-sessions; requirement: the-detail-stays-on-the-agent-whose-finished-turn-it-shows -->

Si varios agentes comparten la tarjeta y su detalle enseña el turno terminado de uno, se queda en ese agente aunque el turno ya cuente como visto, así que puedes leerlo con calma. Si otro también ha terminado, el detalle lo dice; el turno de ese otro no cuenta como visto, y la tarea te sigue esperando. Al cerrar el detalle y volver a abrirlo, sale el del otro.

El detalle deja a ese agente cuando se pone otra vez a trabajar o ya no está en su panel, cuando otro te pregunta algo y no tienes nada a medio escribir, y cuando cierras el detalle o pasas a otra tarea.

### Cuándo pasa un agente a Done
<!-- capability: board-sessions; requirement: a-session-reaches-done-when-it-ends -->

La tarjeta de un agente que no ha lanzado el tablero pasa a Done en estos casos:

- eliges «Marcar como hecha»; el agente sigue abierto;
- se cierran todos sus paneles;
- el agente lleva 30 segundos cerrado, aunque quede abierto su terminal; si lo cierras y lo vuelves a abrir antes, por ejemplo para cambiar de cuenta, la tarjeta no sale de Doing;
- su máquina se reinicia y responde con otro servidor de tmux; los agentes que se restauran reciben tarjetas nuevas;
- quitas su máquina del panel.

En Done conserva el nombre que tenía el agente. Si la máquina no responde, la tarjeta se queda en Doing. El tablero nunca cierra uno de estos agentes, y la tarjeta de uno cerrado no se puede devolver a Doing.

### Una tarea que sigue trabajando vuelve a Doing
<!-- capability: board-sessions; requirement: a-task-at-work-again-goes-back-to-doing -->

Una tarea de Done que sigue abierta en su máquina, la haya lanzado el tablero o no, vuelve sola a Doing cuando su agente, después de haber parado, se pone otra vez a trabajar o te pregunta algo. También vuelve si arranca un agente en un terminal que se había quedado sin ninguno. Por ejemplo, si eliges «Marcar como hecha» y luego escribes al agente en el terminal, su tarjeta vuelve a Doing. Lo que el agente estaba haciendo al llegar a Done no cuenta: si la marcas como hecha mientras escribe su último resumen, se queda en Done cuando acaba.

Si hay agentes en varios paneles, cada uno cuenta por separado. A una tarea que no ha lanzado el tablero la devuelve cualquiera de ellos. A una lanzada, solo el suyo mientras siga en su panel: si trabaja otro que abriste al lado, la tarea se queda en Done.

### Solo el servidor central crea las tarjetas de los agentes que no ha lanzado el tablero
<!-- capability: board-sessions; requirement: only-the-hub-makes-the-cards-of-sessions -->

Un agente que ya está abierto no se puede añadir como tarea, ni desde el panel ni con un token de acceso, aunque sea de lectura y escritura: el servidor central responde con un error 400 y el tablero se queda como estaba. La cola tampoco lanza ninguno. Una tarjeta nueva de un agente abierto no manda notificaciones ni deja nada en «Actividad», así que al conectar una máquina con diez agentes abiertos no te llega ningún aviso por ello.

### Los agentes de otros paneles, en su tarjeta
<!-- capability: board-sessions; requirement: a-card-lists-the-other-agents-of-its-window -->

Si el agente de una tarjeta tiene otros en los paneles de al lado, también en la de una tarea lanzada, la tarjeta termina con «En otros paneles», que da una línea a cada uno de ellos: su mascota en la postura de su estado, su nombre y lo que hace. Con Claude Code preguntándote algo y Antigravity trabajando al lado, la tarjeta está en «Te esperan» con la pregunta de Claude Code y acaba con «Antigravity, trabajando».

Esas líneas no se pulsan, y esos agentes no deciden la columna de la tarjeta ni hacen saltar ninguna mascota. Si el agente no lo ha lanzado el tablero y otro pasa a ser el más urgente, la tarjeta lo enseña a él y el anterior pasa a la lista. En una tarea lanzada manda su propio agente: si pregunta otro que abriste al lado, la tarjeta no se mueve y es la lista la que lo dice. Sin agentes en otros paneles, y en «Hechas», no hay lista.

### La lista de los otros agentes va con su tarjeta
<!-- capability: board-sessions; requirement: the-list-of-the-other-agents-follows-its-card -->

En un dispositivo con las mascotas apagadas, cada línea de «En otros paneles» se queda con el nombre y el estado, sin mascota ni emoji. Mientras la máquina no responde, la lista sigue como el panel la vio por última vez, atenuada con su tarjeta.

### Los agentes de otros paneles, en la fila de un equipo
<!-- capability: board-sessions; requirement: the-row-of-an-agent-in-a-team-says-the-other-agents-of-its-window -->

Si un agente que está en un [equipo](#sus-agentes) tiene otros agentes en los paneles de al lado, su fila lo dice, en la tarjeta y en el detalle de su orquestador, con el nombre y el estado de cada uno en texto, sin mascotas: «En otros paneles: Antigravity, te pregunta».

Esos otros agentes no sacan la fila del equipo: si «plan» y «tests» trabajan y Antigravity, al lado de «tests», te pregunta algo, «tests» sigue en su fila del equipo de «plan», trabajando. Mientras la máquina no responde, la fila se ve atenuada y conserva lo último que supo el panel.

## Enlaces de las tareas

### Los enlaces de cada tarjeta
<!-- capability: task-links; requirement: a-card-links-to-everything-its-task-has -->

Cada tarjeta y cada detalle enlazan con el issue, la tarjeta de Trello, el correo y las pull requests de su tarea. Solo salen los que tiene; una tarea sin ninguno no deja un hueco. Cada enlace dice qué es y su número («Issue #214», «PR #231» o, en una tarjeta de Trello, el nombre de su tablero, «Web #31») y abre su página en una pestaña nueva, sin abrir el detalle.

El nombre que lee un lector de pantalla añade el repositorio o el tablero y, en una pull request, su estado. En una pantalla táctil, los enlaces son lo bastante altos para acertar con el dedo.

### Las pull requests de la rama
<!-- capability: task-links; requirement: the-hub-finds-the-pull-requests-of-a-task-s-branch -->

Para una tarea lanzada o un agente abierto a mano que trabaja en una rama de un repositorio de GitHub, el servidor central busca las pull requests que salen de esa rama: las abiertas, y las fusionadas o cerradas después de añadirse la tarea. Una antigua de la misma rama, fusionada un mes antes de abrir el agente, no sale. Las busca cuando cambia la rama, cuando el agente termina un turno y cada 2 minutos mientras haya un panel conectado: si el agente abre la PR 231 y termina su turno, su tarjeta enseña «PR #231» sin recargar.

En un repositorio que no es de GitHub, como uno de Bitbucket, el enlace sale de la revisión del cambio en el que trabaja la tarea, si tiene apuntada su pull request; en ese caso no dice su estado.

### Una pull request abierta se sigue hasta el final
<!-- capability: task-links; requirement: an-open-pull-request-is-followed-until-it-ends -->

El panel sigue una pull request abierta de una tarea hasta que se fusiona o se cierra, aunque la tarea ya esté en «Hechas» o su agente haya cambiado de rama. Como mucho 2 minutos después de fusionarla en GitHub, su enlace lleva el icono de fusionada y su nombre lo dice.

### El número de la rama enlaza su issue o su tarjeta
<!-- capability: task-links; requirement: a-branch-with-a-number-links-its-issue-or-its-card -->

Una tarea sin issue ni tarjeta que trabaja en una rama cuyo nombre lleva un número tras el prefijo, como «feature/214-avisos», enlaza con la tarjeta de ese número si el proyecto tiene un tablero de Trello o, si no, con ese issue del repositorio. Así, un agente que abres a mano en «acme/shop» sobre esa rama enseña «Issue #214».

El enlace solo sale cuando el servidor central ha encontrado la tarjeta o el issue: un número que no es de ninguno, como el de «chore/2026-limpieza», o que es de una pull request, no enlaza nada.

### Una tarea conserva sus enlaces
<!-- capability: task-links; requirement: a-task-keeps-its-links -->

Los enlaces que ha encontrado una tarea siguen en ella al cerrarse su agente, cuando su máquina no responde y después de reiniciar el servidor central: en «Hechas» se ven igual. Si su agente pasa a una rama con enlaces propios, esos sustituyen a los anteriores; si pasa a una que no tiene, como «master», se quedan los que había.

### Si un enlace no se puede leer
<!-- capability: task-links; requirement: what-cannot-be-read-is-left-out-with-its-reason-in-ajustes -->

Un enlace que no se puede buscar no pone ningún error en la tarjeta ni quita lo que ya enseña, y se vuelve a intentar más tarde: si GitHub no responde, «PR #231» sigue ahí. Cuando el token de GitHub no puede leer las pull requests de un repositorio, ⚙️ Ajustes › GitHub dice qué permiso le falta («Pull requests», de lectura) y en qué repositorio.

Sin cuenta de GitHub o de Trello, el tablero enseña los enlaces que no la necesitan: la tarea de un issue sigue enlazando con él, sin decir nada de pull requests.

## Cola de tareas

### La cola lanza el Inbox por orden y dentro de los límites
<!-- capability: task-queue; requirement: the-hub-launches-inbox-tasks-in-arrival-order-within-the-limits -->

Mientras la cola no está en pausa, el servidor central lanza las tareas del Inbox por su cuenta, en el orden en que llegaron y abriendo los agentes de uno en uno. Lo mira cada vez que cambia una tarea, un límite, una máquina o un agente, y como mucho cada 20 segundos. Solo lanza una tarea si en Doing hay menos tareas de su máquina que el límite de esa máquina, contando también los agentes que has abierto tú: con un límite de 3 en «linux-box» y tres agentes abiertos a mano, la tarea espera a que uno de esos agentes llegue a Done.

No hay un límite para todas las máquinas juntas: con 9 tareas en curso en «linux-box» y 9 en «mac», las dos con un límite de 10, la cola lanza una más en cada una. Una tarea lanzada pasa a Doing y ocupa su hueco hasta que llega a Done, también mientras su agente espera una respuesta.

### El puesto de una tarea en la cola de su máquina
<!-- capability: task-queue; requirement: a-queued-task-says-its-place-in-its-machine-s-queue -->

Al añadir una tarea con «A la cola», el panel dice qué puesto tiene en la cola de su máquina, y su tarjeta del Inbox también lo enseña. Solo cuentan las tareas de esa máquina que la cola puede lanzar: con tres tareas para «mac» y una para «linux-box» en el Inbox, una nueva para «linux-box» es la segunda de su cola.

### Las tareas en curso de cada máquina, al elegirla
<!-- capability: task-queue; requirement: choosing-a-machine-shows-its-load -->

En todos los sitios del panel donde eliges la máquina de un lanzamiento, cada una enseña sus tareas en curso y su límite: en el campo de la máquina de «Nueva tarea», por ejemplo, «linux-box» lleva a su derecha «3/10 en curso», y «mac», «1/4 en curso». En «Nuevo espacio», el paso «¿En qué máquina?» las enseña junto a la ruta de la carpeta en cada una. Cuentan los agentes abiertos y lo que se está lanzando.

Si una máquina ha llegado a su límite o lo ha pasado, el recuento de la que has elegido, y el de cada una que sale como botón, se ve en rojo y lo dice con palabras. Aun así se puede elegir: «A la cola» sigue disponible, y «Ejecutar ya» o abrir ahí un agente lanzan sin preguntar nada más.

### Una espera que pasará no bloquea a las demás máquinas
<!-- capability: task-queue; requirement: a-passing-block-skips-the-task-keeping-each-machine-s-order -->

Si la siguiente tarea no se puede lanzar por algo de su máquina que se arreglará solo (la máquina no está conectada, su cuenta de Claude ha llegado al umbral de 5 horas o al semanal de «Cambio automático de cuenta», o la máquina ya tiene en curso todas las tareas que admite), se queda en el Inbox diciendo por qué espera, y la cola sigue con la siguiente tarea de otra máquina. Nunca lanza antes una tarea posterior de la misma máquina.

### Una tarea con error no para la cola
<!-- capability: task-queue; requirement: a-task-that-cannot-launch-gets-an-error-and-does-not-block-the-queue -->

Si una tarea no se puede lanzar por algo suyo (su máquina o su carpeta ya no están en el panel) o su lanzamiento falla, también porque su agente no arranca, se queda en el Inbox con el error y la cola sigue con las demás. Si el terminal llegó a abrirse, el error dice por qué no arrancó el agente y que el terminal sigue abierto. No se reintenta sola: se puede reintentar, editar o quitar desde el tablero.

### Un agente que tarda en arrancar no para la cola
<!-- capability: task-queue; requirement: an-agent-slow-to-start-does-not-hold-the-queue -->

En cuanto la orden de una tarea está escrita en su terminal, la cola sigue con la siguiente, sin esperar a que ese agente arranque. Así, mientras el terminal de una tarea en «mac» sigue con su hook de worktrees, la cola lanza la siguiente en «linux-box». Entretanto, la tarea que se está lanzando ocupa su hueco en el límite de su máquina, y su agente no sale en el tablero con otra tarjeta.

### Un reinicio no lanza una tarea dos veces
<!-- capability: task-queue; requirement: a-task-launching-when-the-hub-stops-is-never-launched-twice -->

El servidor central apunta que una tarea se está lanzando antes de lanzarla. Si se reinicia en medio, al arrancar deja esa tarea en el Inbox con un error que dice que se reinició mientras la lanzaba, y no la vuelve a lanzar por su cuenta: así nunca se abren dos agentes para la misma tarea.

### Cerrar el agente termina la tarea
<!-- capability: task-queue; requirement: a-task-reaches-done-when-its-window-closes -->

Cuando el agente de una tarea lanzada desaparece de su máquina, sin que quede ni su terminal, la tarea pasa de Doing a Done, pero solo si la máquina responde y su servidor de tmux es el mismo en el que se lanzó. Si la máquina no responde, o se reinició su tmux, la tarea se queda en Doing; en el segundo caso dice que no se encuentra su agente. Los agentes que has abierto tú siguen sus propias reglas, en [Agentes en el tablero](#agentes-en-el-tablero).

Al agente no se le pide que dé su tarea por terminada: aunque haya acabado todo lo que se le encargó, la tarea sigue en Doing hasta que lo cierras o eliges «Marcar como hecha».

### Una tarea devuelta a Doing espera a ver su agente
<!-- capability: task-queue; requirement: a-task-moved-back-to-doing-waits-to-see-its-window-again -->

Una tarea que devuelves de Done a Doing solo vuelve a Done por el cierre de su agente después de que el servidor central lo haya visto abierto otra vez. Mientras su agente no está, se queda en Doing diciendo que no se encuentra, y su tarjeta o su issue no cambian: no se mueve la tarjeta ni se cierra el issue una segunda vez.

### El aviso de un kit anterior no termina la tarea
<!-- capability: task-queue; requirement: an-older-kit-s-notice-of-a-task-done-changes-nothing -->

El kit de una versión anterior conserva el comando con el que un agente marcaba su propia tarea como hecha. Si un agente lo ejecuta, el servidor central responde sin error que no se ha marcado ninguna tarea, y todas se quedan como estaban. No hace falta actualizar la máquina por esto.

## Explorador de tareas

### El explorador se abre desde «Nueva tarea»
<!-- capability: work-item-explorer; requirement: the-explorer-opens-from-nueva-tarea -->

Para traer una tarjeta de Trello o un issue de GitHub, pulsa «Añadir» en el tablero y, en «Nueva tarea», el enlace «Traer una tarjeta de Trello o un issue de GitHub». El explorador se abre en el lugar del formulario. El tablero no tiene otro botón para abrirlo.

### Los tableros y repositorios de las cuentas del panel
<!-- capability: work-item-explorer; requirement: the-explorer-lists-the-boards-and-repositories-the-accounts-reach -->

El explorador enseña los tableros abiertos de la cuenta de Trello del panel y los repositorios a los que llega su token de GitHub, en una rejilla de fichas. Cada grupo va bajo su origen, con los cambiados más recientemente primero. Cada ficha enseña el nombre entero: si no cabe en una línea, lo parte solo entre palabras o detrás de «/», «-», «.» o «_», así que «acme/tmux-web-bridge» puede ocupar varias líneas, pero nunca se corta una palabra por la mitad. Si falta una de las cuentas, su grupo lo dice y señala dónde se añade (⚙️ Ajustes › Trello o ⚙️ Ajustes › GitHub).

### El explorador abre en el último tablero o repositorio
<!-- capability: work-item-explorer; requirement: the-explorer-opens-on-the-last-board-or-repository -->

Cada dispositivo recuerda el último tablero o repositorio que abriste en el explorador, y el enlace de «Nueva tarea» abre el explorador directamente en él, con sus tarjetas o sus issues. En el móvil, el botón atrás lleva de ahí a la lista de tableros y repositorios, y otro atrás cierra el explorador y deja a la vista el tablero.

### Cada tarjeta o issue con sus detalles
<!-- capability: work-item-explorer; requirement: the-explorer-shows-each-card-or-issue-with-its-details -->

Al abrir un tablero o un repositorio, sus tarjetas o sus issues se ven en columnas, como en Trello. Un tablero de Trello enseña sus listas abiertas en su orden, cada una con sus tarjetas abiertas. Un repositorio de GitHub agrupa sus issues abiertos, sin las pull requests, en una columna por etiqueta, por orden alfabético: un issue con varias etiquetas aparece en cada una de sus columnas, y los que no tienen ninguna van a una última columna «Sin etiqueta».

Cada tarjeta o issue enseña su título, su número, sus etiquetas, sus miembros o personas asignadas, el principio de la descripción y cuándo cambió por última vez.

### Las tarjetas y los issues que ya tienen una tarea
<!-- capability: work-item-explorer; requirement: an-item-of-the-explorer-says-it-has-a-task -->

Una tarjeta o un issue que ya tiene una tarea lo dice en el explorador, y no se puede añadir otra vez: «Ya en cola» mientras la tarea espera a lanzarse y «Ya en marcha» cuando ya se ha lanzado y no ha terminado.

### Buscar en todas las columnas
<!-- capability: work-item-explorer; requirement: the-explorer-s-search-filters-every-column -->

El buscador del explorador filtra por título o por número («#12») en todas las columnas a la vez. Cada columna se queda con lo que coincide, y las que no tienen nada desaparecen mientras se busca: con «login», solo se ven las tarjetas que lo llevan en el título, cada una en la columna de su lista.

### Elegir una tarjeta o un issue abre el formulario
<!-- capability: work-item-explorer; requirement: choosing-an-item-opens-the-task-form -->

Al elegir una tarjeta o un issue se abre el formulario de la tarea: la carpeta y, después, la máquina (ver [Sitio de cada lanzamiento](#sitio-de-cada-lanzamiento)), el prompt sacado de la plantilla de ⚙️ Ajustes › Trello o ⚙️ Ajustes › GitHub, la opción de un worktree nuevo con su nombre y su rama base, y «Saltarse los permisos», con los botones «A la cola» y «Ejecutar ya». El formulario recuerda la última carpeta y la última rama base de cada tablero de Trello y de cada repositorio de GitHub, pero no la máquina: tras añadir una tarjeta de «Producto» en «shop», la siguiente propone «shop» y, de las máquinas que la tienen, la menos cargada. En la pantalla ancha de un ordenador, el formulario no pasa del ancho de la rejilla de tableros y repositorios, en vez de ocupar toda la pantalla.

### Ver entera una tarjeta o un issue
<!-- capability: work-item-explorer; requirement: the-owner-can-open-a-card-or-an-issue-whole -->

Cada tarjeta o issue de las columnas tiene un botón «Ver entera» que lo abre completo como un paso más del explorador, también si ya tiene una tarea en el tablero. Desde ahí se puede abrir en Trello o en GitHub, o crear su tarea con «Crear tarea», salvo que ya tenga una en Inbox o en Doing. En el móvil, el botón atrás vuelve del formulario a la tarjeta o el issue entero, y de ahí a las columnas tal como estaban: con la misma búsqueda y la misma columna a la vista.

### Todo lo que lleva una tarjeta o un issue
<!-- capability: work-item-explorer; requirement: a-card-or-an-issue-whole-shows-all-it-holds -->

La tarjeta o el issue entero enseña su título, su número, sus etiquetas, sus miembros o personas asignadas y cuándo cambió por última vez. Debajo van la descripción completa con su formato Markdown (listas, tablas, código), los comentarios del más antiguo al más reciente con su autor y su fecha (hasta 100), los adjuntos como enlaces y, en una tarjeta de Trello, sus checklists con cada elemento marcado o no.

Las imágenes de la descripción y de los comentarios salen como enlaces que se abren aparte, también las capturas pegadas en el editor de GitHub. Así el panel no descarga ningún fichero de la tarjeta o del issue, y nada de lo que lleven cambia el aspecto del panel. Una imagen dentro de un enlace, como un badge, se queda en un solo enlace a su destino.


### Tableros y repositorios ocultos en todos los dispositivos
<!-- capability: work-item-explorer; requirement: the-owner-can-hide-boards-and-repositories-on-every-device -->

Cada ficha del explorador tiene un botón en la esquina para ocultar su tablero o su repositorio. Los ocultos salen de su grupo y pasan a una sección plegada «Ocultos», al final del explorador, que dice cuántos hay. Desde ahí se siguen pudiendo abrir, y «Mostrar» devuelve cada uno a su grupo, en su sitio según su último cambio. Al principio no hay nada oculto, y un tablero o un repositorio nuevo aparece en su grupo. El servidor central guarda la lista, así que lo que ocultas en el móvil tampoco se ve en el ordenador.

### Las columnas se recorren con el dedo en el móvil
<!-- capability: work-item-explorer; requirement: the-board-of-columns-scrolls-sideways-on-a-phone -->

En el móvil, las columnas se recorren deslizando el dedo hacia los lados y se detienen al principio de cada una. Cada columna es algo más estrecha que la pantalla, para que se vea asomar la siguiente, y sus tarjetas o issues se desplazan arriba y abajo por su cuenta. En una pantalla ancha, las columnas se ven una al lado de otra, tantas como quepan.

### Lo que lee el explorador se guarda en el dispositivo
<!-- capability: work-item-explorer; requirement: the-explorer-keeps-what-it-read-on-the-device -->

Cada dispositivo guarda lo que el explorador ha leído de Trello y de GitHub: los tableros, los repositorios y las tarjetas o issues de cada tablero o repositorio que hayas abierto. Al volver a abrirlos se ven al momento, sin esperar a la red. Si lo guardado tiene menos de una hora, el panel no vuelve a preguntar; si tiene más, se sigue viendo mientras el explorador lo vuelve a leer por su cuenta y lo sustituye. Lo que se leyó con otra cuenta de Trello o de GitHub no se enseña: si la cuenta del panel cambia, se leen los tableros de la nueva.

### Volver a leer a mano
<!-- capability: work-item-explorer; requirement: the-owner-can-read-the-explorer-again-by-hand -->

La rejilla de tableros y repositorios y las columnas tienen un botón «Volver a leer» que las lee de nuevo de Trello o de GitHub en cualquier momento, sin importar cuánto tiempo tenga lo guardado. Una línea dice hace cuánto se leyó lo que se ve. Si la lectura falla, lo guardado se queda a la vista y la línea dice que no se ha podido volver a leer y por qué. Eso vale también cuando Trello o GitHub no responden ni para decir la cuenta: se sigue viendo lo que el dispositivo leyó con la última cuenta que vio.

### Cerrar sesión borra lo guardado
<!-- capability: work-item-explorer; requirement: logging-out-drops-what-the-explorer-kept -->

Al cerrar sesión en el panel, el dispositivo borra todo lo que el explorador había guardado, porque incluye títulos y descripciones de tableros y repositorios privados. En un ordenador compartido no queda nada de ellos.
## Tareas desde tarjetas de Trello

### El agente se pone un nombre sacado de la tarjeta
<!-- capability: trello-card-launch; requirement: a-card-s-board-task-renames-its-window-after-the-card -->

Al lanzar la tarea de una tarjeta de Trello del tablero «Agentes», por la cola o con «Ejecutar ya», el prompt de su agente empieza con una instrucción para el agente: antes de nada, cambiar el nombre de su propia ventana de tmux por un resumen del título de la tarjeta, sin el número y de 30 caracteres como máximo. La instrucción cita el título y da el comando exacto que renombra la ventana en la que está el agente. Detrás va el prompt de la tarea, sin cambios y sin ninguna otra instrucción en medio; si lo dejaste vacío, el agente recibe solo la instrucción. Sin «Saltar permisos», el kit de la máquina deja pasar esa orden de renombrar sin pedir permiso; con un kit anterior, Claude lo pide.

### El nombre del lanzamiento hasta que el agente lo cambia
<!-- capability: trello-card-launch; requirement: the-window-keeps-its-launch-name-until-the-agent-renames-it -->

El agente nace con el nombre de siempre: el de su worktree con feat/ o bug/ o, si no hay worktree, el título de la tarjeta. Ese nombre queda fijo, así que el nombre que se ponga él después se mantiene mientras Claude trabaja y la máquina no lo sustituye. El comentario que se deja en la tarjeta nombra el agente como se lanzó.

### Una tarjeta que no se puede leer
<!-- capability: trello-card-launch; requirement: a-card-the-hub-cannot-read-launches-without-the-instruction -->

El servidor central lee la tarjeta una vez cada vez que lanza su tarea. Si Trello no responde o da un error, la tarea arranca igualmente con el prompt solo y el nombre que le da la tarea, y en el tablero la tarea avisa de que no se pudo leer la tarjeta, igual que cuando no se puede mover ni comentar.

### Los lanzamientos sin tarjeta no cambian
<!-- capability: trello-card-launch; requirement: launches-without-a-card-do-not-change -->

Un lanzamiento sin tarjeta de Trello ni issue de GitHub, como un worktree nuevo desde «Nuevo espacio» o «Nuevo agente» o una automatización, da a su agente solo su prompt, sin ninguna instrucción delante.

### La tarjeta sigue a su tarea hasta Done
<!-- capability: trello-card-launch; requirement: the-card-follows-its-task-to-doing-and-to-done -->

Al lanzarse la tarea, la tarjeta pasa al final de la lista Doing de su tablero y recibe un comentario que dice dónde corre. Cuando la tarea llega a Done, la tarjeta pasa a la lista Done del tablero (la que se llama «Done», con emoji o sin él), salvo que ya esté ahí porque el trabajo la movió. Si el tablero no tiene lista Doing o Done, o Trello no deja mover o comentar, la tarea enseña un aviso y no cambia nada más.

Que la tarea vuelva de Done a Doing no mueve la tarjeta. Si volvió sola, porque su agente siguió trabajando, tampoco la mueve al llegar otra vez a Done: una tarjeta que habías llevado a «👀 Review» se queda ahí, sin ningún aviso.

## Tareas desde issues de GitHub

### La cuenta de GitHub del panel
<!-- capability: github-issue-launch; requirement: the-hub-keeps-one-github-account -->

El panel tiene una cuenta de GitHub, en ⚙️ Ajustes › GitHub: un token personal con el que lee los issues desde los que se lanzan tareas y los actualiza. Al guardarlo, el panel lo comprueba con GitHub y solo se queda con él si GitHub lo acepta; si no, avisa y conserva la cuenta que había. La sección enseña de quién es la cuenta y permite olvidarla. El token no vuelve nunca al panel, a la extensión ni a los registros. Sin cuenta, lanzar sobre un issue pide añadirla.

### El prompt de un issue
<!-- capability: github-issue-launch; requirement: an-issue-s-task-gets-the-issue-s-prompt -->

La tarea de un issue lleva como prompt la plantilla de ⚙️ Ajustes › GitHub, que por defecto es «Haz el issue {url}». La plantilla admite la dirección del issue (`{url}`), su título (`{title}`), su número (`{number}`) y su repositorio (`{repo}`), y deja el resto del texto como está. El prompt se puede retocar en el formulario antes de añadir la tarea, en el explorador del tablero o en la extensión, y después mientras la tarea está en el Inbox.

### Worktree y agente con el nombre del issue
<!-- capability: github-issue-launch; requirement: an-issue-s-worktree-and-window-are-named-after-it -->

El worktree que propone el diálogo para un issue sigue la misma regla que con una tarjeta: `bugfix/` si alguna de sus etiquetas dice bug, fix o issue, y `feature/` si no, seguido de su número y de su título en minúsculas y sin acentos, en 64 caracteres como mucho (`bugfix/42-arreglar-el-login-en-movil`). El agente se llama como el worktree, con `bug/` o `feat/` delante, o como el título del issue si no hay worktree.

### El agente se renombra con el título del issue
<!-- capability: github-issue-launch; requirement: an-issue-s-task-renames-its-window-after-the-issue -->

Igual que con una tarjeta, al lanzar la tarea de un issue del tablero «Agentes», el prompt de su agente empieza con una instrucción para el agente: antes de nada, cambiar el nombre de su ventana de tmux por un resumen del título del issue, sin el número y de 30 caracteres como máximo, con el comando exacto para hacerlo. Detrás va el prompt de la tarea, sin cambios y sin ninguna otra instrucción en medio; si lo dejaste vacío, el agente recibe solo la instrucción.

### El panel se asigna el issue y lo comenta
<!-- capability: github-issue-launch; requirement: the-hub-takes-the-issue-once-its-task-runs -->

Cuando la tarea ya está en marcha, el panel se asigna el issue (al usuario de su token) y comenta en él «🤖 Lanzada con twb · agente «…»». El comentario no nombra la máquina ni el espacio, porque el issue de un repositorio público lo lee cualquiera. Si GitHub no deja asignar o comentar (un token que solo puede leer, por ejemplo), la tarea sigue y enseña en el tablero un aviso por cada paso que no se hizo.

### Un issue que no se puede leer
<!-- capability: github-issue-launch; requirement: an-issue-the-hub-cannot-read-launches-without-the-instruction -->

El panel lee el issue una vez cada vez que lanza su tarea, antes de abrir el agente. Si GitHub no responde o da un error, la tarea arranca igualmente, con el prompt solo y el nombre que le da la tarea, y en el tablero avisa de que no se pudo leer el issue.

### Solo issues de github.com
<!-- capability: github-issue-launch; requirement: only-issues-of-github-com-are-launched -->

El panel no lee ni añade una tarea sobre una pull request, aunque llegue con el número de un issue: al añadir la tarea lee antes el issue, así que una pull request no llega nunca al tablero y no se abre ningún agente. Tampoco acepta un repositorio o un número que no sean de GitHub, ni una tarea que nombre a la vez una tarjeta y un issue. Sin cuenta de GitHub, la extensión y el explorador dicen que falta en ⚙️ Ajustes › GitHub. El repositorio de un issue se guarda como lo escribe GitHub, así que un issue abierto desde una página con el propietario en otras mayúsculas es la misma tarea que el del explorador.

### Una tarea hecha cierra su issue
<!-- capability: github-issue-launch; requirement: a-done-task-closes-its-issue -->

Cuando la tarea de un issue llega a Done, el panel cierra el issue, salvo que ya esté cerrado, por ejemplo porque lo cerró la pull request que lo arreglaba. Si GitHub no deja cerrarlo, la tarea enseña un aviso y no cambia nada más.

Que la tarea vuelva de Done a Doing no reabre el issue. Si volvió sola, porque su agente siguió trabajando, tampoco lo cierra al llegar otra vez a Done: un issue que habías reabierto se queda abierto, sin ningún aviso.
## Tareas desde correos

### Una tarea sobre un correo
<!-- capability: mail-task-launch; requirement: the-hub-accepts-a-task-on-an-email -->

Un cliente de correo puede añadir al tablero «Agentes» una tarea sobre un correo, con un token de lectura y escritura de ⚙️ Ajustes › Tokens de acceso. La tarea guarda la cuenta del correo, en minúsculas, su identificador de mensaje (el `Message-ID`, sin los `<` y `>` que lo rodean), su asunto y la dirección en la que se abre en el cliente de correo. La máquina, la carpeta, el prompt, el worktree nuevo con su rama base, el agente, «Saltar permisos», y «A la cola» o «Ejecutar ya» funcionan igual que con una tarjeta o un issue.

### Un correo que no se reconoce
<!-- capability: mail-task-launch; requirement: the-hub-refuses-an-email-it-cannot-recognise -->

El servidor central rechaza con «No se reconoce el correo» un correo cuya cuenta no es una dirección de correo (`nombre@dominio`, sin espacios, de 254 caracteres como mucho), cuyo identificador de mensaje falta, lleva caracteres de control o pasa de 998 caracteres, o cuya dirección no es un enlace completo `http:` o `https:` de 2048 caracteres como mucho: un `javascript:`, por ejemplo, no se acepta. A un correo sin asunto le responde «Falta el asunto del correo». En ninguno de los casos llega una tarea al tablero.

### Una tarea abierta por correo y cuenta
<!-- capability: mail-task-launch; requirement: an-email-has-one-open-task-per-account -->

Un correo se reconoce por su cuenta y su identificador de mensaje. Si ya tiene una tarea en cola o en marcha, otra sobre él se rechaza con «El correo ya tiene una tarea en cola» (o «en marcha»). El mismo identificador en otra cuenta es otro correo y se acepta, igual que un correo cuya tarea ya está en Done.

### Sin cuentas del panel
<!-- capability: mail-task-launch; requirement: an-email-s-task-needs-no-account-of-the-hub -->

La tarea de un correo se acepta y se lanza aunque el panel no tenga cuenta de Trello ni de GitHub, porque lanzarla no lee nada: el servidor central nunca lee el correo.

### El agente toma el nombre del asunto
<!-- capability: mail-task-launch; requirement: an-email-s-task-renames-its-window-after-the-subject -->

Igual que con una tarjeta o un issue, al lanzar la tarea de un correo el prompt de su agente empieza con una instrucción para el agente: cambiar su propio nombre por un resumen del título de «este correo», que cita su asunto, de 30 caracteres como máximo y sin mencionar ningún número. Detrás va el prompt de la tarea, sin cambios y sin ninguna otra instrucción en medio.

### Una tarea hecha no sale del panel
<!-- capability: mail-task-launch; requirement: a-done-email-task-changes-nothing-outside-the-hub -->

Cuando la tarea de un correo llega a Done, por ejemplo porque se cierra su agente, el servidor central no avisa a ningún servicio, ni a Trello ni a GitHub, y la tarea no enseña ningún aviso.

### El worktree con el nombre del asunto
<!-- capability: mail-task-launch; requirement: an-email-s-worktree-is-named-after-its-subject -->

Al activar el worktree nuevo en el formulario de la tarea de un correo, el nombre que propone es `feature/` seguido del asunto en minúsculas, sin acentos y con guiones, sin ningún número: para «Factura de diciembre», `feature/factura-de-diciembre`.

## Diálogo de la extensión de Trello

### El diálogo abierto se queda con el teclado
<!-- capability: trello-launch-dialog; requirement: the-open-dialog-keeps-the-keyboard-from-trello -->

Mientras el diálogo de la extensión está abierto sobre un tablero de Trello, Trello no recibe ninguna tecla como atajo. Cada letra que escribes en el prompt o en el nombre del worktree entra en el campo, también las que en Trello son atajos (`q`, `f`, `b`, `t`…), y Trello no te saca el foco ni abre su filtro o sus menús. Tab, las flechas y las teclas de las listas funcionan como en cualquier página: con la lista de máquinas abierta, ↓ y Enter eligen la siguiente, y Trello no selecciona otra tarjeta.

Si estás [dictando el prompt](#dictado-del-prompt), Escape descarta solo el dictado. Si no, con una lista abierta, cierra solo la lista y deja el foco en su desplegable; sin ninguna abierta, cierra el diálogo y devuelve el foco a donde estaba. En ningún caso lo nota Trello. Con el formulario ya a la vista, Ctrl+Enter (Cmd+Enter en el Mac) lanza la tarea al momento desde cualquier campo, como el botón «Ejecutar ya», sin añadir un salto de línea al prompt. Al cerrar el diálogo, los atajos de Trello vuelven a funcionar como siempre.

## Extensión de twb

### El nombre de la extensión
<!-- capability: browser-extension; requirement: the-extension-is-named-after-twb-not-after-trello -->

La extensión de Chrome se llama «twb» y su descripción dice que manda tarjetas de Trello e issues de GitHub a twb como tareas de Claude. Sus opciones, el título de su botón y sus mensajes la llaman «la extensión de twb». Su token es uno de ⚙️ Ajustes › Tokens de acceso, y las máquinas que la reciben se eligen en ⚙️ Ajustes › Extensión, que ya no lleva token, aparte de ⚙️ Ajustes › Trello, que se queda con la cuenta de Trello y su plantilla. Si el panel no acepta su token, sus opciones lo dicen y mandan a crear otro en ⚙️ Ajustes › Tokens de acceso.

### Un botón en cada issue de GitHub
<!-- capability: browser-extension; requirement: a-github-issue-offers-to-launch-a-task -->

En github.com, la extensión pone un botón junto al título de la página de cada issue, abierto o cerrado, y en cada fila de la lista de issues de un repositorio, donde aparece al pasar el ratón. El botón abre el diálogo de la tarea de ese issue, con los mismos campos que en una tarjeta de Trello, sin salir de la página. Las pull requests no tienen botón.

Los botones salen cuando GitHub ha terminado de montar la página o, si GitHub no lo dice, a los pocos segundos. Así, el botón funciona desde el momento en que aparece, y GitHub no tiene que rehacer la página por su culpa.

### El mismo diálogo que en otros programas
<!-- capability: browser-extension; requirement: the-extension-s-dialog-is-twb-s-shared-one -->

Sobre una tarjeta de Trello o un issue de GitHub, la extensión enseña el [diálogo para otros programas](#diálogo-para-otros-programas) del servidor central, siempre con las mascotas de los agentes. Sale oscuro si la web se ve oscura y claro si no, aunque el sistema diga otra cosa, y cambia con ella si cambia mientras está abierto, sin perder lo que habías rellenado. Si la web sigue el tema del sistema, el diálogo también.

Abrirlo y cerrarlo no toca el historial de la pestaña: si habías llegado al issue yendo atrás, puedes seguir yendo adelante. Funciona también con un servidor central de la red local cuya dirección empieza por `http://`.

### Lo que recuerda por repositorio
<!-- capability: browser-extension; requirement: the-dialog-remembers-its-choices-per-repository -->

El diálogo recuerda, para cada repositorio de GitHub, la carpeta y la rama base de la última tarea que añadió, igual que hace por tablero de Trello. Al abrirlo sobre otro issue del mismo repositorio, propone esas mismas opciones; la rama base, solo si sigue en el remoto. La máquina no la recuerda: propone cada vez la menos cargada de las que tienen la carpeta. Si la última tarea de «acme/shop» fue a «shop» en «linux-box» y ahora «mac», que también la tiene, está menos cargada, propone «mac».

### El agente que recuerda por carpeta
<!-- capability: browser-extension; requirement: the-dialog-remembers-the-agent-per-folder -->

El diálogo recuerda, para cada máquina y carpeta, el agente de la última tarea que añadió, y lo propone cuando vuelves a elegir esa carpeta, también sobre otra tarjeta u otro issue. Si no recuerda ninguno, propone el agente por defecto de la máquina: Antigravity si su «Comando al abrir» es `agy`, y Claude Code si no. Un agente que eliges a mano se queda aunque luego cambies de máquina o de carpeta.

### El diálogo abierto se queda con el teclado en GitHub
<!-- capability: browser-extension; requirement: the-open-dialog-keeps-the-keyboard-from-github -->

Mientras el diálogo está abierto sobre una página de GitHub, ninguna tecla llega a sus atajos: lo que escribes en un campo entra en él, también las letras que en GitHub son atajos (`s`, `c`, `g`, `i`, `/`, `?`), y GitHub no abre su búsqueda, un issue nuevo ni su ayuda. Las listas también reciben todas las teclas: en una lista de carpetas larga puedes escribir para buscar y elegir con ↓ y Enter. El atajo del dictado (Ctrl+Shift+Espacio por defecto) empieza a grabar en el diálogo, y GitHub tampoco lo recibe.

Si estás dictando, Escape descarta solo el dictado. Si no, con una lista abierta, cierra solo la lista; sin ninguna abierta, cierra el diálogo. En ningún caso lo nota GitHub. Con el formulario ya a la vista, Ctrl+Enter (Cmd+Enter en el Mac) ejecuta la tarea al momento, como en Trello.

### Dictar el prompt en Trello y en GitHub
<!-- capability: browser-extension; requirement: the-extension-s-dialog-can-dictate -->

Sobre una tarjeta de Trello o un issue de GitHub, puedes [dictar el prompt](#dictado-del-prompt) con el 🎤 del diálogo o con el atajo del dictado. Hace falta que el servidor central tenga el dictado activado y se abra por HTTPS, y que aceptes el micrófono cuando el navegador lo pida. Lo que dices entra detrás del texto que ya traía la tarjeta o el issue, y el diálogo sigue abierto.

Ningún script de Trello o de GitHub recibe el sonido, el texto dictado ni el permiso para dictar. Con un servidor central de una versión que aún no dicta en formularios, el diálogo sale sin 🎤 y la tarea se añade como siempre.

### La web no puede manejar el diálogo
<!-- capability: browser-extension; requirement: the-site-s-scripts-cannot-use-the-dialog -->

Mientras el diálogo está abierto, ningún script de Trello o de GitHub puede leer sus máquinas, sus carpetas ni su prompt, ni lo que la extensión dice de la tarea. Tampoco puede añadir una tarea simulando una tecla o un clic: si un script simula Ctrl+Enter, el diálogo se queda como estaba.

### El diálogo añade la tarea al tablero
<!-- capability: browser-extension; requirement: the-dialog-adds-a-task-to-the-board -->

El diálogo de la extensión, sobre una tarjeta de Trello o un issue de GitHub, no lanza el agente directamente: añade una tarea al tablero «Agentes». Su formulario tiene la carpeta y, después, la máquina, el agente, el prompt, el worktree nuevo con su nombre y su rama base, y «Saltar permisos», y dos botones: «A la cola», que pone la tarea la última del Inbox, y «Ejecutar ya», que la lanza en ese momento. Al terminar dice dónde ha ido la tarea (su puesto en la cola de su máquina, o la máquina en la que se lanzó y el nombre de su agente) y los avisos de su tarjeta o su issue. Con «Ejecutar ya» en una máquina lenta no te deja esperando: si a los 25 segundos el agente aún no ha arrancado, dice que la tarea se está lanzando en esa máquina y que el tablero dirá si arranca.

Con Antigravity elegido, la tarea arranca `agy`, y su prompt le sigue pidiendo que se ponga el nombre del issue o la tarjeta.

### Las tareas en curso de cada máquina, en el diálogo
<!-- capability: browser-extension; requirement: the-dialog-shows-the-tasks-in-course-of-each-machine -->

El diálogo de la extensión enseña, a la derecha de cada máquina, sus tareas en curso y su límite, como «3/10 en curso» en «linux-box», con los datos que da el servidor central al abrirlo. Si la máquina elegida ha llegado a su límite o lo ha pasado, el recuento sale en rojo, como «12/10 en curso», y lo dice con palabras; «A la cola» y «Ejecutar ya» se pueden pulsar igual.

### «Carpeta temporal» en el diálogo
<!-- capability: browser-extension; requirement: the-dialog-offers-a-temporary-folder-of-a-connected-machine -->

Cuando hay alguna máquina conectada, el diálogo de la extensión ofrece «Carpeta temporal» junto a las carpetas; si no hay ninguna, no la ofrece. Al elegirla se ocultan el worktree nuevo, su nombre y su rama base, y la tarea llega al Inbox del tablero con «Carpeta temporal» y sin worktree.

El diálogo recuerda esta elección por tablero de Trello o por repositorio de GitHub, igual que una carpeta: después de añadir una tarea del repositorio «acme/shop» en una carpeta temporal de «linux-box», al abrirlo sobre otro issue de ese repositorio propone «Carpeta temporal» y la máquina conectada con menos carga, sea o no «linux-box».

### Los agentes que lanza el panel
<!-- capability: browser-extension; requirement: the-dialog-offers-the-agents-of-its-hub -->

El diálogo de la extensión ofrece los agentes que lanza el servidor central, y ningún otro: por ejemplo, Claude Code, Antigravity y GitHub Copilot CLI. Si una versión nueva del panel lanza un agente más, el diálogo lo ofrece también, aunque la extensión aún no se haya actualizado.

### Lo que el panel no acepta
<!-- capability: browser-extension; requirement: the-dialog-says-why-a-task-was-refused -->

Si la tarjeta o el issue ya tienen una tarea en el Inbox o en Doing, el diálogo enseña el mensaje del panel, como «El issue ya tiene una tarea en cola», y no se añade nada.

Si el token de la extensión es de solo lectura, el diálogo lo dice y te manda a crear uno de lectura y escritura en ⚙️ Ajustes › Tokens de acceso, y no se añade nada.

### Por qué no se abre el diálogo
<!-- capability: browser-extension; requirement: the-extension-says-why-the-dialog-cannot-open -->

Cuando el diálogo no se puede abrir, la extensión dice por qué en su lugar, con un mensaje que se puede cerrar, también con Escape:

| Qué pasa | Qué dice la extensión | «Abrir opciones» |
|---|---|---|
| La dirección del panel falta o no está permitida | Lo que le pasa a la dirección | Sí |
| El servidor central no contesta | Que no ha podido conectar con twb | No |
| El servidor central no admite el navegador | Que compruebes que la dirección es la misma con la que abres el panel | Sí |
| El panel es de una versión anterior a este diálogo | Que hay que actualizar el panel | No |

El tercer caso se da, por ejemplo, con un servidor central detrás de Tailscale, si la dirección guardada no le dice quién entra. Un panel antiguo no se confunde con un problema del token.

### Del diálogo a las opciones
<!-- capability: browser-extension; requirement: the-extension-s-dialog-leads-to-the-options -->

Si no se pueden leer las máquinas o añadir la tarea por algo que se arregla en las opciones de la extensión, como un token revocado, el diálogo dice qué pasa y ofrece «Abrir opciones», que las abre.

Cuando el kit ha dejado en el ordenador una versión más nueva de la extensión, el diálogo dice cuál es y ofrece «Recargar». La tarea se puede añadir igual sin recargarla.

### Las opciones avisan de un token que no añade tareas
<!-- capability: browser-extension; requirement: the-options-page-says-when-the-token-cannot-add-tasks -->

Cuando el panel acepta el token de la extensión, sus opciones dicen también si con él se pueden añadir tareas. Con un token de lectura y escritura dicen solo que twb está conectado, sin ningún aviso. Con uno de solo lectura dicen que twb está conectado pero que el token es de solo lectura, así que la extensión no puede añadir tareas, y que hay que cambiarlo por uno de lectura y escritura de ⚙️ Ajustes › Tokens de acceso.

### El kit instala la extensión
<!-- capability: browser-extension; requirement: the-kit-delivers-the-extension -->

En ⚙️ Ajustes › Extensión se eligen las máquinas que reciben la extensión. En cada una, cada actualización del kit descarga la extensión de su versión en `~/.local/share/tmux-web-bridge/browser-extension`, encima de la anterior, para que Chrome la siga cargando desde ahí; el panel enseña esa carpeta para cargarla. Si la descarga falla, el kit se actualiza igualmente, lo dice y vuelve a intentarlo en la siguiente actualización.

### De la extensión de Trello a la de twb
<!-- capability: browser-extension; requirement: a-machine-with-the-trello-extension-moves-to-the-renamed-one -->

Una máquina que tenía la extensión de Trello activada pasa a la extensión de twb en su primera actualización del kit: la descarga en la carpeta nueva, deja la antigua donde estaba y avisa una vez de que en Chrome hay que quitar la de antes, cargar la carpeta nueva y volver a poner sus opciones. El panel conserva esas máquinas como activadas, sin tener que volver a elegirlas.

### El kit instala el ayudante de la extensión
<!-- capability: browser-extension; requirement: the-kit-installs-the-extension-s-helper -->

En una máquina con la extensión activada en ⚙️ Ajustes › Extensión, el kit instala también el ayudante que deja a la extensión abrir carpetas en ese ordenador. Lo registra en cada navegador Chromium que tiene un perfil en ella (Chrome, Chromium, Brave o Edge), solo para la extensión de twb. Una actualización sin nada nuevo no lo reescribe. Al desactivar la extensión para esa máquina, o al desinstalar su kit, el ayudante desaparece de todos sus navegadores.

### La extensión solo abre carpetas para el panel
<!-- capability: browser-extension; requirement: the-extension-serves-abrir-carpeta-only-to-the-panel -->

La extensión le dice al panel, en el navegador donde está cargada, si su ayudante contesta, y solo pasa al ayudante las peticiones de «Abrir carpeta» que llegan de páginas del panel cuya dirección tiene en sus opciones. Una página de cualquier otra web no recibe respuesta y no abre nada.

### Las opciones dicen si las carpetas se abren en este ordenador
<!-- capability: browser-extension; requirement: the-options-page-says-whether-the-helper-answers -->

Las opciones de la extensión dicen dónde abre «Abrir carpeta»: en este ordenador, cuando el ayudante contesta, o en la máquina del fichero, cuando no. En ese caso explican que, para abrirlas aquí, hay que activar la extensión para esta máquina en ⚙️ Ajustes › Extensión, con el kit al día.

## Diálogo para otros programas

### Un solo diálogo para todos los programas
<!-- capability: shared-launch-dialog; requirement: one-dialog-for-every-client -->

El servidor central tiene un diálogo para añadir una tarea al tablero «Agentes» que cualquier programa de fuera del panel, como la extensión del navegador o un cliente de correo, enseña encima de su propia página. Tiene la carpeta, la máquina, el agente, el prompt, el worktree nuevo con su nombre y su rama base, y «Saltar permisos», y los botones «A la cola» y «Ejecutar ya». Propone la carpeta, la máquina y la rama base con las mismas reglas que los formularios del panel (ver [Sitio de cada lanzamiento](#sitio-de-cada-lanzamiento)), y sus desplegables son [los del panel](#desplegables-del-panel): en una pantalla táctil, las opciones se abren en una hoja desde abajo.

Dos programas que le dan los mismos datos enseñan el mismo diálogo, con los mismos campos, las mismas propuestas y el mismo aspecto. Como lo sirve el servidor central, se actualiza con él: si una versión nueva lanza un agente más, el diálogo lo ofrece sin tocar el programa. Cómo enseñarlo en un programa tuyo está en [la guía del diálogo](launch-dialog.md).

### Los textos y el prompt los da el programa
<!-- capability: shared-launch-dialog; requirement: the-client-gives-the-texts-and-the-starting-values -->

El programa que abre el diálogo puede darle un título, un subtítulo, un prompt inicial, un texto de ayuda para el prompt y un nombre para el worktree. Un cliente de correo, por ejemplo, puede abrirlo con el prompt «Responde a este correo» y la ayuda «El correo va adjunto a la tarea». El prompt se puede retocar y la tarea lo lleva tal como lo dejes. Lo que el programa no da no deja ningún hueco: con solo un título, el prompt y el nombre del worktree salen vacíos, sin subtítulo ni ayuda.

### El diálogo solo trata con su programa
<!-- capability: shared-launch-dialog; requirement: the-dialog-reads-and-sends-only-through-its-client -->

El diálogo le pide al programa que lo enseña las máquinas, las carpetas y las ramas de la carpeta elegida, y le entrega la tarea para que la añada él. Por su cuenta solo se conecta al servidor central para [dictar el prompt](#dictado-del-prompt), con un permiso que le da el programa; no le pide nada más ni recibe nunca el token de acceso. Tampoco usa la sesión del panel, así que funciona en un navegador en el que nunca has entrado en él y no pide ninguna contraseña. La tarea sale del diálogo completa salvo por su origen (el correo, la tarjeta o el issue del que viene), que lo pone el programa.

### Abierto sin un programa no enseña nada
<!-- capability: shared-launch-dialog; requirement: the-dialog-alone-shows-nothing -->

Si alguien abre la dirección del diálogo en una pestaña del navegador, no ve ninguna máquina, carpeta ni tarea, ni nada que pulsar. Dentro de un programa, el diálogo solo hace caso a la ventana que lo contiene: ignora los mensajes de cualquier otra y no le contesta. Lo que escribes en él solo se envía al sitio que lo abrió.

### Los fallos se dicen en el diálogo
<!-- capability: shared-launch-dialog; requirement: what-fails-is-said-inside-the-dialog -->

Si no se pueden leer las máquinas o no se puede añadir la tarea, el diálogo enseña el mensaje que le da el programa y, si este lo ofrece, un botón para arreglarlo, como «Abrir opciones». Cuando falla la tarea, el formulario se queda como lo tenías, con el prompt que habías escrito, listo para volver a pulsar.

Si cierras el diálogo mientras la tarea se está añadiendo, desaparece al momento, y el programa recibe después lo que haya que decir, por ejemplo que el servidor central la ha rechazado, para enseñarlo él.

### Lo que recuerda lo guarda el programa
<!-- capability: shared-launch-dialog; requirement: the-client-keeps-what-the-dialog-remembers -->

El diálogo no guarda nada en el navegador ni cambia los ajustes del panel en ese dispositivo: abrirlo en oscuro y con mascotas deja el panel en claro y sin ellas, si así lo tenías. Con cada tarea entrega al programa lo que hay que recordar (la última máquina, carpeta y rama base, el agente de cada máquina y carpeta, y las dos casillas), y la próxima vez propone lo que el programa le devuelve. Si lo recordado falta, está dañado o es de otra versión, se abre como si no recordara nada.

### Los colores de twb, en claro o en oscuro
<!-- capability: shared-launch-dialog; requirement: twb-s-colours-in-the-theme-the-client-says -->

El diálogo lleva siempre los colores de twb, claros u oscuros según diga el programa. Si el programa cambia de tema con el diálogo abierto, este cambia con él sin perder el foco ni lo que habías rellenado. Alrededor de la tarjeta del diálogo se sigue viendo la página, atenuada y sin un fondo opaco que la tape, también cuando una está en claro y el otro en oscuro. El programa puede quitar las mascotas de los agentes.

### Dentro de un diálogo del programa
<!-- capability: shared-launch-dialog; requirement: the-dialog-works-inside-its-client-s-own-dialog -->

El diálogo funciona también dentro de una ventana modal del propio programa que ocupe toda la página. Sus listas se ven enteras junto a su desplegable, aunque la ventana sea baja y el desplegable esté cerca del borde. Lo que escribes nada más abrirlo va al prompt, sin tener que pulsar antes en él, en Chrome, en Firefox y en Safari. Mientras tiene el foco, ninguna tecla llega a la página: si esta tiene atajos de una letra o usa las flechas, no reacciona a lo que haces en el diálogo.

### Escape cierra antes la lista abierta
<!-- capability: shared-launch-dialog; requirement: the-open-list-closes-before-the-dialog -->

Con una lista abierta, Escape cierra solo la lista y deja abiertos el diálogo y la ventana del programa que lo contiene; sin ninguna lista abierta, cierra el diálogo. Mantener Escape pulsado sobre una lista cierra la lista, pero no el diálogo, así que no pierdes el prompt.

El programa sabe en cada momento si hay una lista o una hoja abierta y puede cerrarla. Así, en un móvil, el botón de atrás puede cerrar la hoja de un desplegable y dejar el diálogo abierto.

Un dictado cuenta también como algo abierto, desde que lo empiezas hasta que entra su último texto. Mientras grabas, Escape o el botón de atrás solo lo descartan, y el diálogo sigue abierto con su prompt. Mientras el servidor central termina el dictado, ninguno de los dos hace perder el texto.

### Cuándo se puede dictar en el diálogo
<!-- capability: shared-launch-dialog; requirement: the-client-says-whether-its-dialog-can-use-the-microphone -->

El diálogo tiene el 🎤 y el atajo del dictado solo si el programa, al abrirlo, dice que le deja usar el micrófono y le pasa el permiso para dictar que da el servidor central. No los tiene, y funciona como siempre, en estos casos:

- El programa es anterior al dictado en el diálogo.
- El dictado está desactivado en el servidor central.
- El token de acceso del programa es de solo lectura.
- El navegador no da el micrófono a la página.
- El diálogo se ha abierto solo para elegir un destino, que no tiene prompt.

### La página que lo abre no puede manejarlo
<!-- capability: shared-launch-dialog; requirement: the-client-s-page-cannot-use-the-dialog -->

Ningún script de la página sobre la que se abre el diálogo puede leer lo que enseña, como el prompt o los nombres de las máquinas, ni pulsar sus botones o escribir en él simulando teclas o clics. Si un script simula Ctrl+Enter, no se añade ninguna tarea.

### Elegir un destino sin añadir una tarea
<!-- capability: shared-launch-dialog; requirement: a-destination-without-a-task -->

Un programa puede abrir el diálogo solo para elegir una carpeta, su máquina y su agente, por ejemplo en sus ajustes, para decir adónde van sus tareas. Entonces no salen el prompt, el worktree ni los permisos, y en lugar de los botones que añaden una tarea está «Guardar», que entrega la elección al programa y no añade nada.

Un destino guardado que las máquinas ya no ofrecen se sigue enseñando y sigue elegido hasta que escojas otro; si su máquina se ha quitado, sale como «sin conexión».

### Programas y servidores de versiones distintas
<!-- capability: shared-launch-dialog; requirement: clients-and-hubs-of-different-versions -->

El diálogo dice al programa de qué versión es su servidor central. Un programa hecho para una versión anterior sigue funcionando con un servidor central más nuevo, y uno más nuevo puede dar datos que el servidor central aún no conoce: lo que una de las dos partes no entiende, lo ignora sin dar ningún error, y la tarea se añade igual.

## Tokens de acceso

### Tokens con nombre y permiso
<!-- capability: access-tokens; requirement: the-owner-makes-named-tokens-with-a-permission -->

En ⚙️ Ajustes › Tokens de acceso se crean los tokens con los que los programas de fuera del panel (la extensión de twb, un cliente de correo, un widget de estado) hablan con el servidor central. Cada uno lleva un nombre y un permiso, «Solo lectura» o «Lectura y escritura», y se enseña una sola vez al crearlo: «Copia el token ahora: no se volverá a mostrar.». La lista enseña de cada token su nombre, su permiso y cuándo se creó.

El nombre no puede quedar vacío, pasar de 60 caracteres ni repetir el de otro token, aunque cambien las mayúsculas: con un token «Widget», otro «widget» se rechaza. Caben 20 tokens; el servidor central no crea uno más.

### Lo que necesita su programa
<!-- capability: access-tokens; requirement: a-new-token-comes-with-what-its-client-needs -->

Al crear un token, la sección enseña a su lado, cada cosa con su botón de copiar, la dirección del panel, la de la ruta de estado y una petición de ejemplo con `curl` a la ruta de estado que ya lleva el token nuevo en la cabecera `Authorization: Bearer`, lista para probar.

### Lo que abre un token de solo lectura
<!-- capability: access-tokens; requirement: a-read-only-token-opens-the-status-route-and-the-extension-s-reads -->

Un token de solo lectura abre la ruta de estado y todo lo que la extensión de twb solo lee, como las máquinas y sus carpetas. No deja añadir tareas ni cambiar nada, ni en el servidor central ni en una máquina: esas peticiones se rechazan con «Este token es de solo lectura». Tampoco deja listar las ramas de una carpeta, porque para leerlas el panel trae antes las del remoto en la máquina; eso pide un token de lectura y escritura.

### Lo que abre un token de lectura y escritura
<!-- capability: access-tokens; requirement: a-read-write-token-opens-the-extension-s-writes-too -->

Un token de lectura y escritura abre lo mismo que uno de solo lectura y, además, todo lo que la extensión cambia: con él se añaden tareas al tablero.

### Un token no abre el panel
<!-- capability: access-tokens; requirement: an-access-token-opens-nothing-of-the-panel -->

Un token de acceso solo sirve para la ruta de estado y para lo que usa la extensión. Con él no se entra al resto del panel (la lista de tokens, las vistas previas…): esas peticiones se rechazan igual que si no llevaran credenciales. Y al revés, la ruta de estado y lo de la extensión piden siempre un token activo, sea cual sea la forma de entrar al panel: la sesión del panel no basta, y sin token el servidor central responde «Token inválido o revocado».

### Revocar un token
<!-- capability: access-tokens; requirement: each-token-is-revoked-on-its-own -->

Cada token de la lista tiene «Revocar», que pide confirmación y le cierra todo al momento, sin tocar los demás: si revocas «Cliente de correo», su token deja de valer y «Extensión de Chrome» sigue funcionando.

### Cuándo se usó por última vez
<!-- capability: access-tokens; requirement: each-token-shows-when-it-was-last-used -->

La lista dice de cada token el último día que se usó, o «Sin usar». Cuenta cualquier petición que el token abra. Para que un programa que pregunta cada segundo no escriba en disco cada segundo, el servidor central apunta el uso de cada token como mucho una vez por hora.

### El servidor central guarda solo su huella
<!-- capability: access-tokens; requirement: the-hub-keeps-only-each-token-s-hash -->

El servidor central no guarda los tokens, sino su huella (SHA-256), con su nombre, su permiso, cuándo se crearon y cuándo se usaron por última vez, en un solo fichero de su carpeta de datos que solo puede leer su usuario. Los tokens siguen valiendo tras reiniciar el servidor central, y sus registros nombran cada token por su nombre, nunca con el token ni con su huella. Si el fichero de tokens no se puede leer, el servidor central lo aparta con otro nombre, sin sobrescribirlo, y la lista empieza vacía.

### Los tokens de versiones anteriores
<!-- capability: access-tokens; requirement: the-single-tokens-of-earlier-releases-move-into-the-list -->

Al arrancar, el servidor central pasa a la lista los tokens sueltos de versiones anteriores: el de la extensión, como «Extensión de Chrome», de lectura y escritura, y el de la ruta de estado, como «Ruta de estado», de solo lectura. Cada uno conserva su token y la fecha en que se creó, así que la extensión y quien leía la ruta de estado siguen funcionando sin cambiar nada, y los ficheros antiguos desaparecen. Un token ya pasado no se añade otra vez, y si solo había uno de los dos, solo ese llega a la lista.

## Ruta de estado

### Las máquinas y sus agentes
<!-- capability: status-api; requirement: the-status-route-lists-each-machine-and-its-agent-panes -->

La ruta de estado, `GET /api/status`, responde con todas las máquinas del servidor central, en el orden de la lista del panel, cada una con su nombre y si está conectada. De cada máquina conectada lista los paneles de agente que preguntan (🙋), piden atención (💬), han terminado (✅) o están trabajando (🔨), sea Claude Code, Antigravity o Copilot CLI: la máquina, el espacio, el agente con su nombre, el panel, el programa (`claude`, `agy` o `copilot`, el de la mascota que el panel dibuja para él), el estado, desde cuándo cuando se sabe, y el enlace del panel a ese panel (`#/h/<máquina>/w/<ventana>/p/<panel>`). Así, un `agy` terminado sale con el estado `done` y el programa `agy`, y un Copilot CLI que pregunta, con `question` y `copilot`. Los agentes en reposo y las sesiones ssh no salen.

Los paneles van del más urgente al menos: primero las preguntas, luego lo que pide atención, lo terminado y lo que trabaja; a igualdad de estado, por el puesto de su espacio en la lista del panel, el del agente en su espacio y el del panel en el agente. Una máquina desconectada sale con su error y sin paneles.

### El primer agente o terminal de cada máquina
<!-- capability: status-api; requirement: the-status-route-gives-each-machine-s-first-window -->

Cada máquina conectada de la ruta de estado que tenga algo abierto trae el enlace del panel al primer agente o terminal del primero de sus espacios en la lista del panel (`#/h/<máquina>/w/<ventana>`): un programa de fuera puede abrir esa máquina con un toque, como hace la tecla «Máquina» del plugin de Stream Deck. Cuenta el orden de la lista, no los números de su tmux: si «shop» va por delante de «api» en la lista, el enlace abre «shop», aunque en el tmux de la máquina «api» sea el 1. Una máquina desconectada no trae enlace.

### El número de espacio de cada panel
<!-- capability: status-api; requirement: a-pane-s-space-number-is-its-machine-s -->

El número de espacio que la ruta de estado da con cada panel (`spaceNum`) es el que tiene ese espacio en el tmux de su máquina, no el de la lista del panel. Los paneles de «api», tercero en la lista y segundo en el tmux de su máquina, salen con un 2.

### Las carpetas de cada máquina
<!-- capability: status-api; requirement: the-status-route-gives-each-machine-s-folders -->

Cada máquina de la ruta de estado, conectada o no, trae sus carpetas de «Nuevo espacio» en el orden del panel, cada una con su nombre, su ruta y si es una carpeta con subcarpetas. Con ellas, la tecla «Atajo» del plugin de Stream Deck ofrece en sus ajustes las carpetas de la máquina elegida.

### Cuántos hay de cada estado
<!-- capability: status-api; requirement: the-status-route-counts-the-panes-per-state -->

La respuesta suma, de todas las máquinas juntas, cuántos paneles hay en cada estado (pregunta, atención, terminado y trabajando), también los que están a cero. Un indicador puede enseñar solo esos números sin recorrer la lista.

### Las tareas abiertas del tablero
<!-- capability: status-api; requirement: the-status-route-counts-the-board-s-open-tasks -->

La respuesta dice también cuántas tareas del tablero «Agentes» hay en Inbox, a la espera de lanzarse, y cuántas en Doing, con su agente, sea cual sea la columna en la que las enseña el tablero: una tarea que no se pudo lanzar cuenta en Inbox, aunque el tablero la enseñe en «Te esperan».

### Solo un token de acceso la abre
<!-- capability: status-api; requirement: only-an-access-token-opens-the-status-route -->

La ruta solo se abre con un token activo de ⚙️ Ajustes › Tokens de acceso en la cabecera `Authorization: Bearer <token>`, sea cual sea la forma de entrar al panel. Vale cualquiera, de solo lectura o de lectura y escritura, como el de la extensión. Ni la sesión del panel, ni la identidad de Tailscale, ni un token revocado la abren: el servidor central responde 401 con el motivo.

### Desde cualquier origen
<!-- capability: status-api; requirement: the-status-route-answers-any-origin -->

La ruta se puede leer desde una página de cualquier dirección (un widget servido en local, por ejemplo) y desde un script sin navegador. Sus respuestas, también los rechazos, permiten la lectura desde cualquier origen y no se guardan en caché, y la consulta previa del navegador se responde sin token.

### La carga de cada máquina
<!-- capability: status-api; requirement: the-status-route-gives-each-connected-machine-s-load -->

De cada máquina conectada, la respuesta da también su carga tal como el panel la enseña bajo su nombre: el uso de CPU, de memoria y del disco principal en porcentajes enteros, y la temperatura en grados enteros. Una máquina con un 37,4 % de CPU, 4 GiB libres de 16, 61,6 °C y un disco con 450 GB usados de 500 sale con CPU 37, memoria 75, temperatura 62 y disco 90.

Un valor que el panel oculta (en ⚙️ Ajustes › Máquinas) o que la máquina no puede dar falta solo él. Una máquina desconectada, o todas si el panel no enseña ningún valor de carga, sale sin carga.

### Los límites de cada cuenta
<!-- capability: status-api; requirement: the-status-route-gives-each-account-s-limits -->

La respuesta lista todas las cuentas del servidor central, primero las de Claude Code y después las de Gemini, cada una con su identificador, su agente (`claude` o `agy`), su alias y su plan y, si se saben, el uso de 5 h y el semanal en porcentajes enteros con la hora a la que se reinicia cada uno. En una cuenta de Gemini, esos dos usos son los de sus límites de Gemini: con Gemini 5 h al 91 %, Gemini semanal al 40 % y Claude y GPT 5 h al 70 %, la cuenta sale con 91 % y 40 %. El uso es el mismo que enseña la franja: la lectura más reciente entre la del servidor central y las de las barras de estado de las máquinas, sin las que se publicaron con la cuenta equivocada, y a 0 % si su ventana ya se ha reiniciado. El email de las cuentas no sale.

### La paleta de cada panel
<!-- capability: status-api; requirement: the-status-route-gives-each-pane-s-palette -->

Cada panel de la ruta de estado trae el número de la paleta de colores de las mascotas elegida para el nombre de su espacio, del 1 al 20, o la 1 si ese nombre no tiene ninguna, para que un programa de fuera dibuje su mascota igual que el panel. Así, un panel que pregunta en el espacio «shop», con la paleta 7, sale con la paleta 7, y uno que trabaja en «blog», que no tiene paleta elegida en ninguna máquina, con la 1. Si hay un espacio «shop» en dos máquinas, los paneles de los dos salen con la paleta 7, aunque se eligiera desde una sola.

## Mensajes programados

### El botón del reloj de la lista
<!-- capability: scheduled-messages; requirement: a-new-message-starts-with-no-place-chosen -->

La cabecera de la lista tiene, junto al «+» de «Nuevo espacio», un botón con un reloj despertador: «Programar mensaje». Es uno solo para todas las máquinas y abre el formulario sin carpeta ni máquina elegidas, sea cual sea el agente o el terminal que tengas abierto. Al elegir la carpeta, propone la menos cargada de las máquinas que la tienen y sugiere las horas de la cuenta de esa máquina. Sin ninguna máquina conectada, el formulario se abre igual, pero dice que no hay ninguna y no deja programar nada.

El formulario tiene los campos de una automatización: nombre, carpeta, máquina, prompt, worktree nuevo con su rama base y saltarse los permisos, y en lugar de un horario, una fecha y una hora.

### Horas sugeridas por los límites de la cuenta
<!-- capability: scheduled-messages; requirement: the-form-suggests-times-from-the-machine-s-account-limits -->

Para gastar el límite semanal que queda al final de la semana, el formulario propone horas a partir de la última lectura de los límites de la cuenta de Claude que usa la máquina elegida: 1 día, 12 horas y 3 horas antes de que se reinicie el límite semanal, y el momento en que se reinicia el límite de 5 horas. Solo salen las que aún no han pasado. Elegir una solo rellena la fecha y la hora, que se guardan tal cual: si después se reinicia el límite en otro momento o la máquina cambia de cuenta, el mensaje se lanza a la hora guardada. Mientras no haya una máquina elegida, o si el panel no sabe qué cuenta usa o cuándo se reinician sus límites, no sugiere nada y la fecha y la hora se escriben a mano.

### Lo que se comprueba al guardar
<!-- capability: scheduled-messages; requirement: a-scheduled-message-is-checked-when-saved -->

El servidor central no guarda un mensaje sin nombre, sin prompt, con una máquina que el panel no tiene, con una carpeta que no está entre las de esa máquina, con una hora que ya ha pasado o con una rama base que no es válida, ni pasa de 50 mensajes. En cada caso explica el motivo, por ejemplo «Esa hora ya ha pasado» o «Esa carpeta no está entre las de …». El formulario avisa de lo mismo antes de enviar.

### Se lanza una vez, a su hora
<!-- capability: scheduled-messages; requirement: a-scheduled-message-launches-once-at-its-time -->

Cuando llega la fecha y la hora, el servidor central lanza el prompt una sola vez, como una tarea en un agente nuevo del espacio de la carpeta, con las opciones del mensaje: Claude Code, Antigravity o Copilot CLI, el worktree nuevo con su rama base y si se salta los permisos. Un mensaje guardado con Antigravity arranca `agy` con el prompt. El agente se llama como el mensaje o, con worktree nuevo, como el worktree, que lleva el nombre del mensaje y la hora prevista (`limpieza-20261120-1830`) y parte de la rama base elegida. El mensaje queda como lanzado, con su agente, y el lanzamiento aparece en la Actividad como «Lanzado el mensaje programado «…»».

### Se lanza aunque el límite esté agotado
<!-- capability: scheduled-messages; requirement: a-message-launches-whatever-the-account-s-limits -->

El mensaje se lanza a su hora aunque la cuenta de la máquina haya gastado su límite semanal o el de 5 horas, como las automatizaciones: el servidor central no mira los límites al lanzar.

### Si el servidor central estaba parado
<!-- capability: scheduled-messages; requirement: a-message-missed-while-the-hub-was-stopped-launches-when-it-starts -->

Si el servidor central estaba parado cuando le tocaba a un mensaje, lo lanza al arrancar, en su primera comprobación, como mucho 20 segundos después. El resultado dice que se lanzó tarde y a qué hora tocaba.

### Nunca se lanza dos veces
<!-- capability: scheduled-messages; requirement: a-message-is-never-launched-twice -->

El servidor central apunta que está lanzando un mensaje antes de lanzarlo. Si se para justo en ese momento, al arrancar no lo vuelve a lanzar, porque el agente puede estar ya abierto: lo deja como error, con el motivo «El hub se reinició mientras lo lanzaba». Un lanzamiento lento tampoco se repite en la siguiente comprobación.

### Cuando no se puede lanzar
<!-- capability: scheduled-messages; requirement: a-message-that-cannot-launch-says-so -->

Si el mensaje no se puede lanzar (la máquina no está conectada o ya no está en el panel, la carpeta ya no existe o el lanzamiento falla), el error queda en el resultado del mensaje y en la Actividad, y se envía una notificación push diciendo que el mensaje programado no se ha podido lanzar. La notificación sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)): si están silenciadas, es horario de descanso o estás trabajando con twb a la vista, no llega, pero el error sigue en el resultado y en la Actividad.

### La sección «Programados»
<!-- capability: scheduled-messages; requirement: the-panel-shows-the-scheduled-messages -->

Mientras hay algún mensaje programado, el panel derecho muestra encima de los scratchpads la sección «Programados (n)», que se puede plegar. Cada mensaje dice cuándo se lanza, en qué máquina y en qué carpeta. Los pendientes tienen «Editar» y «Cancelar». Los lanzados muestran cuándo se lanzaron, «Ir al agente», o «Ir al terminal» si solo queda el shell, mientras siga abierto, y «Quitar». Los que fallaron muestran el error y «Quitar». Sin ningún mensaje, la sección no aparece.

### Editar o cancelar un pendiente
<!-- capability: scheduled-messages; requirement: a-pending-message-can-be-edited-or-cancelled -->

Mientras no se ha lanzado, cualquier campo del mensaje se puede cambiar: se lanza a su nueva hora con los datos nuevos. Cancelarlo, tras confirmarlo, lo quita de la lista y ya no se lanza. Un mensaje que ya se lanzó o que falló no se puede editar.

### Los resultados duran 7 días
<!-- capability: scheduled-messages; requirement: results-stay-for-7-days -->

Un mensaje lanzado o fallido se queda en la lista con su resultado durante 7 días desde que se ejecutó y después desaparece solo. Con «Quitar» se puede retirar antes.

## Cambio automático de cuenta

### Un interruptor por máquina
<!-- capability: account-auto-switch; requirement: the-owner-turns-the-automatic-switch-on-per-machine -->

En Ajustes › Claude Code, cada máquina de «Máquinas con Claude Code» tiene su interruptor del cambio automático de cuenta. Todos empiezan apagados, y el servidor central nunca cambia por su cuenta la cuenta de Claude de una máquina con el interruptor apagado. El interruptor se guarda en el servidor central, así que se ve igual desde el móvil y desde el ordenador. Si se quita una máquina del panel, pierde su interruptor: una máquina nueva con el mismo nombre empieza apagada.

### Dos umbrales para todas las máquinas
<!-- capability: account-auto-switch; requirement: two-thresholds-the-same-for-every-machine -->

«Cambio automático de cuenta» tiene dos umbrales, comunes a todas las máquinas y dispositivos: uno para el límite de 5 horas y otro para el semanal, el 90 % y el 95 % por defecto. Cada uno es un porcentaje entero del 1 al 100. Un valor fuera de ese rango o con decimales no se guarda: el panel avisa con «Tiene que ser un número entero del 1 al 100.» y deja el anterior. Los umbrales siguen igual después de reiniciar el servidor central.

### El cambio a una cuenta con margen
<!-- capability: account-auto-switch; requirement: a-machine-over-a-threshold-switches-to-an-account-with-margin -->

Cuando la cuenta de una máquina con el interruptor encendido llega al umbral de su límite de 5 horas o del semanal, el servidor central la pasa a otra cuenta, igual que al cambiarla desde la franja de límites y sin reiniciar sus Claude Code. Solo puede pasarla a una cuenta de la que guarde una sesión libre y que esté por debajo de los dos umbrales. Entre esas, prefiere una que no use ninguna otra máquina y, después, la que menos lleve gastado.

### De dónde sale el uso de cada cuenta
<!-- capability: account-auto-switch; requirement: the-usage-the-decision-uses -->

El servidor central toma el uso de cada cuenta de su lectura más reciente: la que hace él mismo cada pocos minutos o la que publica la línea de estado de un Claude Code con el correo de esa cuenta, siempre que no la considere de otra cuenta. Un límite que ya se ha reiniciado cuenta como 0 %. No es destino una cuenta sin ninguna lectura, ni una cuyo uso no se pudo leer la última vez, ni una que necesita volver a iniciar sesión. Una máquina cuya cuenta no tiene lectura no se cambia. Los límites semanales de un solo modelo no cuentan.

### Sin cuentas por debajo de los umbrales
<!-- capability: account-auto-switch; requirement: with-no-account-below-the-thresholds-only-a-clearly-less-used-one -->

Si ninguna cuenta con sesión libre está por debajo de los dos umbrales, el servidor central solo cambia la máquina a la menos usada cuando esta lleva al menos 10 puntos menos que la actual, contando el mayor de sus dos porcentajes. Con una al 97 % y otra al 92 %, la máquina se queda donde está; con una al 100 % y otra al 90 %, cambia.

### Sin aviso después de un cambio así
<!-- capability: account-auto-switch; requirement: a-switch-to-an-account-over-a-threshold-is-not-followed-by-a-warning -->

Si el servidor central acaba de pasar una máquina a una cuenta que también está por encima de un umbral, no avisa además de que la máquina no tiene destino mientras esa cuenta siga en la misma ventana del límite: el aviso del cambio ya dice adónde ha ido. Cuando esa ventana se reinicia y la cuenta vuelve a pasar el umbral sin destino, sí avisa.

### Un solo aviso por ventana cuando no hay destino
<!-- capability: account-auto-switch; requirement: no-target-leaves-one-warning-per-window -->

Si una máquina pasa un umbral y ninguna cuenta sirve de destino, se queda en su cuenta y el servidor central avisa una vez, en «Actividad» y con una notificación push, diciendo la máquina, la cuenta y el límite. No vuelve a avisar de esa máquina, esa cuenta y ese límite hasta que la ventana del límite se reinicia, aunque el uso se lea muchas veces o venga a la vez de su propia lectura y de la línea de estado. Con los dos límites pasados, avisa como mucho una vez de cada uno. La notificación sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)).

### Sin idas y vueltas
<!-- capability: account-auto-switch; requirement: no-going-back-and-forth -->

El servidor central no vuelve a elegir para una máquina la cuenta que acaba de dejar en un cambio automático mientras esa cuenta siga por encima de un umbral, aunque la nueva también lo pase. Tampoco devuelve la máquina sola a su cuenta de antes cuando esta se reinicia: se queda en la nueva mientras esté por debajo de los umbrales.

### Varias máquinas en la misma cuenta
<!-- capability: account-auto-switch; requirement: machines-on-the-same-account-are-decided-one-after-the-other -->

Si varias máquinas en la misma cuenta pasan un umbral a la vez, el servidor central las decide y las cambia de una en una, y cada decisión ve las cuentas como las dejó el cambio anterior. Con una sola sesión libre de la cuenta destino, una máquina cambia y la otra se decide sabiendo que esa sesión ya no está libre.

### Cada cambio se avisa
<!-- capability: account-auto-switch; requirement: each-automatic-switch-is-reported -->

Cada cambio automático deja una entrada en «Actividad», con el icono 🔄 y solo bajo el filtro «Todo», y manda una notificación push. Las dos dicen la máquina, la cuenta que deja, la que estrena y el límite que pasó con su porcentaje, por ejemplo «Cuenta cambiada de Personal a Trabajo: límite de 5 h al 91 %». La notificación sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)): en horario de descanso, por ejemplo, no llega. La entrada de «Actividad» sale siempre.

### Un cambio que falla se avisa una vez
<!-- capability: account-auto-switch; requirement: a-failed-automatic-switch-is-reported-once -->

Si un cambio automático no se puede hacer (la máquina no está conectada, la sesión guardada ya no vale o la máquina no deja escribirla), la máquina sigue como estaba y el servidor central lo avisa, con el motivo, en «Actividad» y con una notificación push, que sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)). Un fallo con el mismo motivo no se vuelve a avisar en la misma ventana del límite; uno con otro motivo, sí. Si la cuenta de la máquina cambia por cualquier vía, por ejemplo a mano desde el panel, se olvida lo avisado. Una máquina que aún está conectando, como todas justo después de arrancar el servidor central, no se decide hasta que conecta, así que no recibe un aviso falso de «sin conexión».

### Reintento a los 5 minutos
<!-- capability: account-auto-switch; requirement: a-failed-switch-is-tried-again-after-5-minutes -->

Un cambio que ha fallado no se vuelve a intentar hasta 5 minutos después, por mucho que cambien entretanto el uso, las cuentas o las máquinas, y el nuevo intento no repite el aviso si falla por el mismo motivo. La excepción es que cambie la cuenta de la propia máquina, por ejemplo si se pasa a mano a otra y se devuelve: entonces se intenta en el acto.

### Solo entre cuentas de Claude Code
<!-- capability: account-auto-switch; requirement: the-automatic-switch-moves-only-among-claude-code-accounts -->

El cambio automático solo pasa el Claude Code de una máquina de una cuenta de Claude Code a otra: nunca elige, cuenta ni cambia una cuenta de Gemini. Si la única cuenta con margen es de Gemini, el Claude Code de la máquina se queda en la suya y el servidor central avisa una vez de que no tiene adónde ir. Y aunque el `agy` de una máquina con el interruptor encendido pase el umbral de su cuenta de Gemini, el cambio automático no le hace nada: las cuentas de Gemini solo cambian a mano. Los umbrales y los interruptores de Ajustes › Claude Code son solo para Claude Code; los de Gemini están en Ajustes › Antigravity.

## Vistas de la barra

### Cuatro botones y el menú «Más»
<!-- capability: top-bar-views; requirement: the-bar-has-four-buttons-and-the-mas-menu-holds-the-rest -->

La barra de la lista lleva cuatro botones, en este orden y en todos los dispositivos: «Agentes», que abre el [tablero](#tablero-agentes), la lupa «Buscar», la campana y la flecha «Más». «Agentes» destaca sobre los demás con un color y un fondo propios. La flecha abre un menú con el resto, y al elegir una entrada se abre:

- «Cuadrícula».
- «Actividad».
- «Conexiones», con el número de dispositivos que tienen el panel abierto: con dos, enseña un 2.
- «Ajustes».

Los cuatro botones tienen el mismo ancho, y sus iconos el mismo tamaño, a cualquier ancho de la barra. En un móvil de 360 px se ven todos enteros, también con algo pendiente. En el ordenador, con la columna de la lista en su mínimo, el número de pendientes se ve entero y no tapa ningún botón.

### La lupa abre la búsqueda
<!-- capability: top-bar-views; requirement: the-magnifier-opens-the-search -->

La lupa «Buscar», justo después de «Agentes» en la barra de la lista, abre la [búsqueda](#búsqueda) en su pestaña «Abiertos», igual que su atajo de teclado. Así se busca también desde el móvil.

### Se ve cuándo está abierta la cuadrícula
<!-- capability: top-bar-views; requirement: the-open-windows-view-shows-in-the-bar-and-in-the-menu -->

En el ordenador, mientras la cuadrícula está abierta junto a la lista, la flecha «Más» sale resaltada y los lectores de pantalla la anuncian como pulsada. Su menú cambia la primera entrada por «Cerrar la cuadrícula», seguida de las demás, que no cambian; elegirla cierra la cuadrícula, vuelve a donde estabas y quita el resaltado. En el móvil, la cuadrícula ocupa toda la pantalla, encima de la barra, y se cierra con su propio botón «Volver a la lista».

### El robot de «Agentes» parpadea
<!-- capability: top-bar-views; requirement: the-icon-of-agentes-moves-a-little -->

El robot del botón «Agentes» parpadea y enciende su antena de vez en cuando, en todos los dispositivos. El botón no cambia de tamaño ni de sitio, y nada más de la barra se mueve. Si el sistema pide reducir el movimiento, el robot se queda quieto.

### Un punto avisa de otro dispositivo conectado
<!-- capability: top-bar-views; requirement: another-connected-device-shows-on-the-chevron -->

Mientras más de un dispositivo tiene el panel abierto, la flecha «Más» lleva un punto y «Conexiones» destaca en su menú. El nombre de la flecha dice además cuántas conexiones hay, para los lectores de pantalla. Si abres el panel en un segundo dispositivo, el punto sale en los dos; al cerrarlo en uno, desaparece en el otro.

### Al pasar el ratón, cada botón dice qué es
<!-- capability: top-bar-views; requirement: the-mouse-over-a-button-of-the-bar-colours-its-icon-and-names-it -->

Con ratón, al dejarlo sobre un botón de la barra, su icono toma un color y debajo sale un recuadro con su nombre y su atajo, si lo tiene: sobre «Agentes», su nombre y la combinación que abre el tablero. Con las notificaciones silenciadas, el de la campana dice hasta cuándo lo están y que al pulsarla vuelven a activarse. El recuadro sustituye al del navegador y se cierra al sacar el ratón o al pulsar el botón. En el móvil no sale: un toque solo hace lo que hace el botón.

## Cambios de OpenSpec

### Qué cambios se muestran
<!-- capability: change-progress; requirement: the-active-changes-of-a-harness-repository-are-found -->

Mientras OpenSpec está activado en «Ajustes › OpenSpec», el panel conoce, en un repositorio que usa el harness ka (tiene `.claude/ka.json`), los cambios de OpenSpec activos de la carpeta de cada panel: cada carpeta de `openspec/changes/` salvo `archive/`, en orden alfabético y hasta 20. Un worktree con varios cambios los muestra todos. Una carpeta con un tabulador o un salto de línea en el nombre se deja fuera. Un repositorio sin la configuración del harness no muestra ningún cambio, aunque tenga carpeta `openspec/`; tampoco uno que solo tenga `.claude/koalarnes.json`, su nombre antiguo.

### Solo con OpenSpec activado
<!-- capability: change-progress; requirement: the-changes-are-known-only-while-openspec-is-on -->

Con «Mostrar OpenSpec» apagado en «Ajustes › OpenSpec», el servidor central no lee el `openspec/changes/` de ningún repositorio y el panel no conoce ningún cambio activo: no hay líneas de cambios en la lista ni en «Pendientes», ni botones de cambio en la cabecera de un agente o terminal, ni cambios en sus detalles, ni entradas «Propuesta de <cambio>» en su menú. Mientras está apagado, lo que se ejecuta en la máquina para saber el worktree y la rama de cada carpeta no lee nada de `openspec/`.

Al apagarlo, todo eso se va a la vez en todos los dispositivos, y la fila de cada agente o terminal sigue mostrando su worktree. También se va en los agentes y terminales de una máquina que en ese momento no responde, que siguen en la lista. Al volver a encenderlo, el panel lee otra vez las carpetas de los paneles en el momento, y una fila vuelve a mostrar la barra «7/23» sin esperar a la siguiente lectura de cada 15 segundos.

### Las tareas hechas sobre el total
<!-- capability: change-progress; requirement: a-change-s-task-progress-comes-from-its-tasks-file -->

El progreso de un cambio son las casillas marcadas de su `tasks.md` (`- [x]` o `- [X]`) sobre todas sus casillas, también las sangradas: con 7 marcadas y 16 sin marcar, el cambio va por 7 de 23. Donde el panel no dibuja una barra, como en la cabecera del agente, lo escribe con su porcentaje: «7/23 (30 %)». El porcentaje va redondeado hacia abajo, así que solo pone «100 %» cuando están todas marcadas: con una sola pendiente de 120, «119/120 (99 %)». Un cambio sin `tasks.md`, o cuyo `tasks.md` aún no tiene casillas, como uno que solo tiene la propuesta, no muestra progreso.

### El progreso, en una barra
<!-- capability: change-progress; requirement: the-progress-of-a-change-is-a-bar-in-the-list-and-on-the-cards -->

En la lista detallada, en «Pendientes», en las tarjetas del tablero «Agentes», en las filas de un equipo y en el detalle de una tarea, el progreso de un cambio es una barra llena hasta su porcentaje, con las tareas escritas encima: «7/23». El texto se lee bien sobre la parte llena y sobre la vacía, también con «0/5» y la barra vacía. Un lector de pantalla lee el progreso con su porcentaje, «7/23 (30 %)».

La barra solo está llena del todo cuando están marcadas todas las tareas: con 119 de 120, aún le falta un poco. En la lista, todas las barras miden lo mismo de ancho, así que se ve de un vistazo qué cambio va más adelantado.

### La PR, la ronda y los bloqueantes
<!-- capability: change-progress; requirement: a-change-s-review-state-comes-from-its-review-registry-version-1-only -->

Cuando un cambio tiene `review.json`, el registro de revisiones del harness, el panel saca de él tres datos:

- el número de la PR;
- la ronda de revisión sobre el límite, contada como la cuenta el harness: las rondas que cuentan desde el último reinicio, sobre las rondas del presupuesto más las ampliaciones concedidas desde entonces;
- los bloqueantes abiertos: los hallazgos CRITICAL o REQUIRED que siguen abiertos. Las sugerencias y los hallazgos ya corregidos no cuentan.

Solo se lee la versión 1 del registro. Uno de otra versión, que no se puede leer o que pasa de 64 KB no aporta nada, y el cambio sigue mostrando sus tareas. Una PR sin ninguna ronda todavía muestra solo su número.

### Cuándo se actualiza
<!-- capability: change-progress; requirement: the-changes-are-read-apart-from-the-poll-and-after-each-state-change -->

Mientras OpenSpec está activado, el panel lee los cambios junto con el worktree y la rama de cada carpeta, cada 15 segundos como mucho y, además, en cuanto un panel de la máquina cambia de estado. Así, cuando Claude marca una tarea y termina su turno, la barra de su agente pasa de «6/23» a «7/23» en un segundo, sin esperar a la siguiente lectura. Leer los cambios no ejecuta en la máquina más órdenes de git que las que ya averiguan el repositorio de cada carpeta.

### Una línea por cambio en la lista
<!-- capability: change-progress; requirement: the-list-row-shows-one-line-per-active-change -->

En la lista detallada, la fila de cada agente o terminal muestra, debajo de la línea de su worktree o su rama, una línea por cada cambio activo de la carpeta de su panel activo. La línea empieza por la barra de su progreso, si lo tiene, y al lado junta con « · » lo que se sepa de su revisión: la PR («PR #74»), la ronda si ya se contó alguna («ronda 2/3») y los bloqueantes si los hay («1 bloqueante», «2 bloqueantes»). Por ejemplo, la barra «7/23» y «PR #74 · ronda 2/3 · 1 bloqueante».

Un cambio sin progreso empieza por «☑» y, si tampoco tiene nada de su revisión, como uno con solo la propuesta, muestra su nombre: «☑ add-export». La lista compacta no muestra estas líneas.

### Las mismas líneas en Pendientes
<!-- capability: change-progress; requirement: a-pending-card-shows-the-same-lines -->

Cada tarjeta de «Pendientes» muestra, debajo de su línea de estado, las mismas líneas que la fila de la lista para los cambios de la carpeta del panel del que trata. Así, una tarjeta ✅ dice de un vistazo si el turno terminó el cambio o lo dejó a medias: «Terminado hace 2 min» y, debajo, la barra «7/23» con «PR #74 · ronda 2/3». En la lista compacta las tarjetas también las muestran, cada una en su propia fila.

### Las mismas líneas en el tablero
<!-- capability: change-progress; requirement: a-task-s-card-shows-the-same-lines -->

La tarjeta de una tarea en marcha en el tablero «Agentes», y su detalle, muestran las mismas líneas que la fila de la lista para los cambios activos de la carpeta del panel de la tarea: por ejemplo, la barra «7/23» y «PR #74». Si la tarjeta ya tiene el enlace «PR #74», su línea no repite la PR y se queda en la barra, mientras que el detalle la muestra completa. Si el cambio no tiene progreso y al quitar la PR no queda nada que decir de él, la línea de la tarjeta muestra su nombre. Una tarea sin agente, como las que están en cola, o cuyo agente no se encuentra, no muestra ninguna, aunque su carpeta tenga un cambio activo.

### El grafo, desde la cabecera del agente
<!-- capability: change-progress; requirement: the-open-window-s-header-opens-each-change-s-tasks -->

La cabecera de un agente o terminal abierto tiene un botón por cada cambio con progreso de la carpeta del panel en el que trabaja, tantos como quepan, con «☑» y sus tareas con el porcentaje, por ejemplo «☑ 7/23 (30 %)». Cuando la cabecera es estrecha, como en el móvil, el botón enseña solo el porcentaje: «☑ 30 %». Los lectores de pantalla lo anuncian siempre con el nombre del cambio y sus tareas completas. Al pulsarlo, se abre su pestaña «Cambios» con el [grafo de ese cambio](#grafo-de-un-cambio) desplegado, con sus grupos de tareas entre sus nodos. Un cambio sin `tasks.md` no tiene botón.

### La cabecera del agente cabe en la pantalla
<!-- capability: change-progress; requirement: the-open-window-s-header-fits-its-width -->

La cabecera de un agente o terminal abierto nunca es más ancha que el sitio que tiene, así que la página no se ensancha y las pestañas que se abren debajo, como «Ficheros cambiados», ocupan el ancho de la pantalla sin cortar ningún control. De lo que lleve la cabecera (en el ordenador no hay botón de volver), siempre se ven volver, parte del nombre, el recuento de líneas y «⋯». Los botones de cambio son los que ceden sitio: uno que no cabe entero corta su texto con «…», y uno sin sitio no se muestra. Por ejemplo, en un móvil de 360 px con dos cambios se ve el primero y el segundo queda fuera; su progreso sigue en la fila de la lista y en Pendientes.

### Las líneas cambiadas en dos filas
<!-- capability: change-progress; requirement: a-narrow-window-header-shows-the-changed-lines-on-two-lines -->

Cuando la cabecera de un agente o terminal es estrecha, el botón de las líneas cambiadas pone las añadidas encima de las quitadas, «+18,8k» sobre «−1,5k», y ocupa la mitad. En una cabecera ancha, como la del ordenador, siguen una al lado de la otra: «+18,8k −1,5k». Los lectores de pantalla lo anuncian igual en los dos casos.

### La propuesta, desde el menú del agente
<!-- capability: change-progress; requirement: the-window-menu-opens-each-change-s-proposal -->

El menú ··· de un agente o terminal tiene una entrada «Propuesta de <cambio>» por cada cambio activo con `proposal.md` de la carpeta del panel sobre el que actúa. Al elegirla, el visor de ficheros abre esa propuesta con el formato de Markdown.

## Grafo de un cambio

### Los cambios de un agente, en una pestaña
<!-- capability: change-graph; requirement: a-window-s-changes-open-in-one-tab -->

Cada agente o terminal tiene como mucho una pestaña «Cambios», con los cambios de OpenSpec del worktree del panel desde el que se abrió. Abrir el grafo de un cambio, con su botón «☑» de la cabecera, enseña esa pestaña (o la añade detrás de las que ya haya) con la fila de ese cambio desplegada y a la vista. Abrir después el grafo de otro cambio de la misma carpeta, como «fix-login», no añade otra pestaña: vuelve a «Cambios» y despliega también su fila. Abierta desde otro de sus paneles, que trabaja en otro worktree, la pestaña pasa a enseñar los cambios de ese worktree, sin nada del anterior. Con OpenSpec activado en Ajustes, el menú ··· del agente o terminal tiene «Cambios de OpenSpec» cuando su panel está en un repositorio de git; así se llega a los cambios de un worktree terminado, cuya cabecera ya no tiene ningún botón «☑».

### La pestaña, solo con OpenSpec activado
<!-- capability: change-graph; requirement: the-changes-tab-exists-only-while-openspec-is-on -->

Con «Mostrar OpenSpec» apagado en «Ajustes › OpenSpec», el menú ··· de un agente o terminal no ofrece «Cambios de OpenSpec», aunque su panel esté en un repositorio de git, y cada pestaña «Cambios» abierta se cierra igual que si se cerrara a mano: vuelve a verse el terminal, también cuando el interruptor se apaga desde otro dispositivo. Si aun así se le piden al servidor central los cambios del worktree de un panel para la pestaña, contesta que «OpenSpec está desactivado en Ajustes» y no ejecuta nada en la máquina.

### Los cambios activos y los archivados
<!-- capability: change-graph; requirement: the-tab-lists-the-worktree-s-active-and-archived-changes -->

La pestaña enseña una fila por cada cambio activo del worktree, en orden alfabético, y después los cambios que su rama ha archivado desde que salió de la rama de la que se creó, del más nuevo al más antiguo, con o sin commit. La fila de un cambio archivado dice «Archivado» y su fecha, por ejemplo «show-progress · Archivado · 2026-12-16», y su grafo se despliega igual que el de uno activo. El checkout principal sobre su rama base no tiene filas de archivados, aunque guarde el archivo de todos los cambios fusionados. Sin ninguna fila, la pestaña dice que el worktree no tiene cambios de OpenSpec.

### Desplegar y plegar un cambio
<!-- capability: change-graph; requirement: a-change-s-row-expands-and-collapses-its-graph -->

Cada fila enseña el nombre del cambio y, como texto, su progreso y cómo va su revisión: «7/23 (30 %) · PR #74 · ronda 2/3 · 1 bloqueante». Tocarla despliega su grafo debajo, y tocarla otra vez lo pliega. Al abrir la pestaña solo está desplegada la fila del cambio para el que se abrió, o la única que hay; las que se despliegan después se quedan así, de modo que se pueden ver dos grafos a la vez.

### Cuatro calles
<!-- capability: change-graph; requirement: the-graph-lays-a-change-out-in-four-lanes -->

El grafo reparte el cambio en cuatro calles, en este orden:

| Calle | Qué lleva |
| --- | --- |
| «Plan» | La propuesta, el diseño, las specs y las tareas. |
| «Implementación» | Los grupos de `tasks.md` del trabajo: la rama, los tests, los propios del cambio y sus arreglos, la comprobación final y la documentación. |
| «Revisión» | El grupo del bucle de revisión (paso 6), cada ronda de revisión, las marcas del presupuesto de rondas y todos los hallazgos. |
| «Cierre» | Los grupos del catálogo, las pruebas de punta a punta, la revisión humana y el archivo (pasos 7 a 10), y cualquier sección sin número con casillas, como «Workflow follow-up». |

Leer un `tasks.md` tarda lo que pide su longitud, tenga lo que tenga en sus líneas: un encabezado con 100 000 espacios se lee tan rápido como un `tasks.md` de la misma longitud con líneas cortas.

### El plan, hecho o pendiente
<!-- capability: change-graph; requirement: the-plan-lane-shows-each-artifact-present-or-missing -->

«Plan» tiene cuatro nodos, «Propuesta», «Diseño», «Specs» y «Tareas», y cada uno dice «Hecho» si su fichero está en la carpeta del cambio y «Pendiente» si no. «Specs» cuenta las capacidades que tienen su spec: con dos, «Hecho» y «2 capacidades». Un cambio que se salta las specs (`skip_specs: true`) enseña «Specs» como «No aplica».

### Cada grupo, con su estado y sus tareas
<!-- capability: change-graph; requirement: each-task-group-shows-its-state-and-its-progress -->

El nodo de un grupo de tareas lleva su número, su título y sus casillas marcadas sobre el total («3/5»), contadas como en la lista. Su estado va escrito, no solo en el color:

- «Hecho», con todas sus casillas marcadas;
- «En curso», el primer grupo de `tasks.md` con alguna casilla sin marcar;
- «Pendiente», los que vienen después de ese.

Un grupo sin casillas enseña «Sin tareas» y ningún estado. Una tarea que se quedó atrás manda: si al grupo 2 le falta una y los grupos 3 y 4 están completos, el 2 va «En curso» y el 3 y el 4, «Hecho».

### Las rondas, las marcas del presupuesto y los hallazgos
<!-- capability: change-graph; requirement: the-review-lane-shows-each-round-the-budget-s-marks-and-every-finding -->

Con un `review.json` de la versión 1 y de 64 KB como mucho, «Revisión» enseña un nodo por ronda, en su orden: «Antes del PR» para la revisión adversaria y «Ronda <n>» para las demás, con su origen cuando no es una revisión del PR y sus hallazgos por gravedad. Entre una ronda y la siguiente va un nodo por cada marca del presupuesto de rondas que se puso tras ella: «Presupuesto reiniciado» cuando el presupuesto volvió a empezar, por ejemplo porque cambió el alcance, y «Ronda extra» cuando se concedió una más. Cada hallazgo tiene su nodo, también los detalles (nitpicks), con su identificador, su gravedad, su título y su estado: «Abierto», «Corregido», «Retirado» o «Descartado». Un registro de otra versión no añade rondas, marcas ni hallazgos, y la calle se queda con el grupo del paso 6.

### Las flechas
<!-- capability: change-graph; requirement: edges-follow-the-order-of-the-work-and-of-the-review -->

Las flechas siguen el orden del trabajo: de un documento del plan al siguiente, de «Tareas» al primer grupo y de cada grupo al siguiente de `tasks.md`. En la revisión, van del grupo del paso 6 a la primera ronda, de cada ronda a la siguiente pasando por las marcas del presupuesto que haya entre ellas, de cada ronda a cada hallazgo que abrió, y de cada hallazgo corregido a la ronda en la que se dio por corregido. Así, «R1-01», abierto en la ronda 1 y corregido en la 2, tiene una flecha que llega de la ronda 1 y otra que sale hacia la 2. Una flecha sin nodo en su extremo no se dibuja: un hallazgo corregido en una ronda que el registro no tiene solo lleva la flecha de la ronda que lo abrió.

### Las tareas de un grupo
<!-- capability: change-graph; requirement: tapping-a-task-group-shows-only-its-tasks -->

Tocar un grupo enseña, en el panel de detalles de la pestaña, solo su parte de `tasks.md`: su número, su título y su estado, y cada tarea con sus notas, con las casillas marcadas o sin marcar y el formato de Markdown (el código como código, la negrita en negrita). Nunca abre el `tasks.md` entero ni enseña la marca del paso de su encabezado.

### Los detalles de un hallazgo, de una ronda y de una marca
<!-- capability: change-graph; requirement: tapping-a-finding-a-round-or-a-mark-shows-its-details -->

Tocar un hallazgo enseña su identificador, su gravedad, su estado, su título, su fichero y su línea, y el motivo con el que se cerró; su botón abre ese fichero del repositorio del cambio, en una pestaña del agente y en esa línea. La gravedad va en castellano, en el nodo y en los detalles: «Crítico», «Obligatorio», «Sugerencia», «Pregunta» o «Detalle».

Tocar una ronda enseña su origen, su modo, su commit y su fecha, y tres listas para saber qué pasó en ella: «Abiertos en esta ronda», «Corregidos en esta ronda» y «Seguían abiertos», los hallazgos de rondas anteriores que aún no estaban corregidos cuando se hizo. Cada hallazgo de las listas enseña los suyos al tocarlo. Tocar una marca del presupuesto enseña tras qué ronda se puso, su fecha y su motivo.

### El panel de detalles
<!-- capability: change-graph; requirement: the-details-panel-stays-inside-the-graph-s-tab -->

Los detalles salen al lado de los grafos en una pantalla ancha y sobre su parte de abajo en el móvil. Tocar otro nodo cambia lo que enseñan. Se cierran con su botón, con Esc (si no hay nada abierto encima de la pestaña: con «Ajustes» abiertos, Esc cierra «Ajustes» y los detalles siguen) y con el botón atrás del móvil, que los cierra antes que la pestaña y deja los grafos con el mismo desplazamiento y el mismo zoom. Mientras la pestaña está oculta, atrás hace lo mismo que sin ellos, y al volver a la pestaña siguen ahí.

Los detalles siguen cada nueva lectura de su cambio: si se marca una tarea del grupo que enseñan, pasan de «2/5» a «3/5» con su casilla nueva. Se cierran solos cuando su nodo o su cambio desaparecen, o al plegar la fila de su cambio.

### Los documentos del plan
<!-- capability: change-graph; requirement: tapping-an-artifact-opens-it -->

Tocar «Propuesta», «Diseño» o «Tareas» abre ese documento en una pestaña del agente, con el formato de Markdown; tocar «Specs» abre la carpeta `specs` del cambio en el explorador. Un documento que falta no abre nada.

### Con el teclado
<!-- capability: change-graph; requirement: every-node-works-with-the-keyboard -->

Cada nodo se alcanza con el tabulador y se pulsa con Enter o con la barra espaciadora, y los lectores de pantalla lo anuncian con su título y su estado. Un nodo que recibe el foco fuera de la parte visible del grafo se desplaza hasta verse.

### Desplazar, acercar y ajustar
<!-- capability: change-graph; requirement: the-graph-scrolls-and-zooms-with-buttons -->

Cada grafo se desplaza en las dos direcciones cuando no cabe, y el nombre de cada calle se ve entero, sin «…», a la izquierda de su calle mientras se desplaza de lado, también al 25 %. Sus botones lo alejan, lo acercan, lo devuelven al 100 % y, con «Ajustar», lo encajan al ancho de la pestaña, entre el 25 % y el 200 %, con el zoom a la vista en porcentaje. Van en una fila propia encima del grafo, así que no tapan ningún nodo: los últimos se ven enteros y se pueden tocar, y los botones siguen a la vista en el móvil con los detalles de un nodo abiertos. Un grafo que no cabe ni al 25 %, como uno de doce grupos en un móvil, se queda al 25 % enseñando su principio y el resto se alcanza desplazándolo. El zoom dura mientras la pestaña siga abierta.

### El zoom, dentro de un recuadro fijo
<!-- capability: change-graph; requirement: the-zoom-works-inside-a-box-of-fixed-size -->

El recuadro de un grafo desplegado mide lo que el grafo al 100 %, como mucho el alto que queda en la pestaña bajo la cabecera de su fila y los botones de zoom, y no cambia de tamaño con el zoom. Un grafo alto llega así hasta el final de la pestaña, con los botones de zoom a la vista encima, y uno bajo ocupa lo suyo. Acercar o alejar escala los nodos, las flechas y las calles dentro del recuadro, como en un mapa: al pulsar «Ajustar» las calles encogen y queda sitio libre debajo, y al 200 % se recorren desplazándolas. Los nombres de las calles conservan siempre su tamaño, a la izquierda de cada una.

### El fondo de cada nodo dice su estado
<!-- capability: change-graph; requirement: a-node-s-background-tells-its-state -->

El fondo de los nodos deja ver de un vistazo dónde va el trabajo. Lo que está en curso lleva un fondo teñido del color de su estado y lo pendiente, el fondo normal de un nodo. Lo hecho queda hundido, con el texto en gris. Todo el texto de un nodo, también su etiqueta de estado, se sigue leyendo bien en el tema claro y en el oscuro, con el ratón encima o sin él. Un documento del plan que aún no existe se ve como cualquier otro pendiente, y no cambia al pasar el ratón porque no hay nada que abrir. En la revisión, un hallazgo abierto que bloquea se tiñe de rojo, uno abierto que no bloquea, de amarillo, y uno corregido o retirado queda hundido como lo hecho. Las rondas y las marcas del presupuesto conservan el fondo normal, y cada nodo sigue diciendo su estado con palabras.

### El grafo se abre al final y no tapa el nodo pulsado
<!-- capability: change-graph; requirement: the-graph-opens-at-its-end-and-keeps-the-tapped-node-in-view -->

Al desplegar un cambio, su grafo se abre desplazado hasta el borde derecho, a la altura de su último nodo, que es donde está el trabajo más reciente: las últimas rondas de revisión y los grupos en curso. Al pulsar un nodo, el grafo y la lista se desplazan lo necesario para que siga a la vista con sus detalles abiertos: en una pantalla ancha, dentro del grafo que se estrecha para dejar sitio a la columna de detalles; en el móvil, por encima del panel que cubre la parte de abajo.

### Rueda, pellizco y arrastre
<!-- capability: change-graph; requirement: the-wheel-and-a-pinch-zoom-a-drag-pans -->

En el ordenador, la rueda del ratón, el desplazamiento con dos dedos en el trackpad y el pellizco acercan o alejan el grafo alrededor del puntero, sin mover la página ni tocar el zoom del navegador. Arrastrar el grafo con el botón del ratón pulsado lo desplaza, y un arrastre que empieza sobre un nodo no lo abre. En una pantalla táctil, pellizcar con dos dedos acerca o aleja el grafo con el punto entre los dedos quieto, sin que la página entera cambie de zoom, y un solo dedo lo desplaza. Todos usan los mismos límites que los botones.

### Siempre al día
<!-- capability: change-graph; requirement: the-tab-stays-current-while-it-shows -->

Mientras la pestaña «Cambios» se ve, el panel vuelve a leer los cambios cada 15 segundos y en cuanto cambia su progreso o el estado de su revisión: cuando Claude marca una tarea y la barra de la lista pasa de «7/23» a «8/23», el grupo pasa de «2/5» a «3/5» sin esperar a la siguiente lectura. Si una lectura falla, las filas anteriores se quedan y el panel avisa de que no se pudieron leer. Un cambio que se archiva en la rama se queda en su fila, ahora «Archivado», con su grafo desplegado; uno que se borra sin archivarlo deja la lista.

## Botón de dictado

### El contador de la grabación
<!-- capability: dictation-button; requirement: recording-clock -->

Mientras grabas un dictado, el botón 🎤 se pone rojo y muestra un punto y el tiempo que llevas hablando, en minutos y segundos («● 0:07»), que avanza cada segundo hasta que paras. Pasa igual con los dos modos del botón, mantener pulsado para hablar o tocar para empezar, y también cuando empiezas el dictado con su atajo de teclado. Así sabes que te está escuchando y cuánto llevas.

### Un anillo mientras se transcribe
<!-- capability: dictation-button; requirement: transcribing-indicator -->

Al soltar el botón, o al tocarlo para terminar, el 🎤 se cambia por un anillo que gira, sobre el fondo normal del botón, mientras el servidor central escribe la última frase y, con la limpieza activada, limpia el dictado. Mientras gira, el botón no responde a los toques. Cuando el servidor termina, o si el dictado falla y el panel lo avisa, el botón vuelve a mostrar 🎤. Si descartas la grabación (deslizando fuera del botón, con «✕» o con Escape), no aparece el anillo.

Si el servidor rechaza el dictado, o se corta la conexión, mientras el navegador aún está abriendo el micrófono, el panel avisa, cierra el micrófono en cuanto se abre y el botón vuelve a 🎤 sin llegar a mostrar el contador ni el anillo.

## Dictado

### Las frases aparecen mientras hablas
<!-- capability: dictation; requirement: phrases-are-typed-while-the-owner-talks -->

Mientras grabas, el servidor central escribe cada frase en el panel en cuanto haces una pausa de medio segundo, seguida de un espacio, sin esperar a que termines el dictado. Si hablas 20 segundos seguidos sin pausa, escribe ese trozo y sigue. Al terminar escribe la última frase, aunque no hayas hecho pausa. El silencio no escribe nada: si no dices nada, el panel avisa de que no se ha entendido nada.

### La limpieza sustituye lo dictado al terminar
<!-- capability: dictation; requirement: the-cleanup-replaces-the-typed-text-at-the-end -->

Con la limpieza activada y al menos cuatro palabras dictadas, al terminar el servidor central limpia todo el dictado de una vez con el modelo local: quita muletillas y se queda con lo último cuando te corriges. Si el panel tiene un agente, Claude Code, Antigravity o Copilot CLI, esperando, trabajando o terminado, fuera del modo copia de tmux y sin un permiso o una pregunta abiertos, vacía la caja de texto de ese agente con sus propias teclas, también lo que hubieras escrito antes, y escribe ahí el texto limpio, sin interrumpir al agente aunque esté trabajando.

En un shell, en un permiso o una pregunta, o en el modo copia, las frases se quedan tal y como se oyeron y el panel avisa de que el panel no es un agente listo para recibirlo. Lo mismo si la limpieza falla o tarda más que el tiempo máximo de Ajustes › Dictado. Un dictado corto, como «la tercera», o con «Sin limpieza», se queda tal cual sin preguntar al modelo.

### Una caja con un adjunto no se vacía
<!-- capability: dictation; requirement: an-input-box-with-an-attachment-is-not-emptied -->

Antes de vaciar la caja de texto del agente, el servidor central la lee en la pantalla. Si tiene un adjunto, una imagen o un texto pegado largo, no la toca: el adjunto y las frases se quedan como estaban y el panel avisa de que la caja tiene un adjunto. Claude Code muestra el adjunto dentro de su caja, como «[Image #1]» o «[Pasted text #1 +30 lines]»; Copilot CLI, también dentro de la suya, como «[image: red.png]» o «[Paste #1 - 40 lines]»; Antigravity, en una línea `📎 … media attached` justo encima de ella. Un adjunto de un mensaje anterior de la conversación no cuenta, tampoco la línea `📎 1 image(s)` de un mensaje que Antigravity ya envió.

### Si una frase no se puede escribir
<!-- capability: dictation; requirement: a-phrase-that-cannot-be-typed-ends-the-dictation -->

Si una frase no se puede transcribir o escribir, porque el panel se ha cerrado o la máquina ha dejado de responder, el dictado termina con un aviso de error y el servidor central sigue funcionando para los demás paneles y dispositivos. Las frases ya escritas se quedan, y no se escribe, limpia ni envía nada más.

### Descartar deja lo que ya se escribió
<!-- capability: dictation; requirement: discarding-keeps-what-was-typed -->

Descartar un dictado (con Escape, «✕», deslizando fuera del 🎤 o soltándolo demasiado pronto) para la grabación y tira la frase que aún no se había escrito. Las frases que ya estaban en el panel se quedan, y no se limpian ni se envían. Si se corta la conexión con el servidor central, pasa lo mismo, aunque ya estuviera limpiando: no se toca la caja ni se pulsa Enter, y el panel avisa de que se ha cortado el dictado.

### Mantener pulsado
<!-- capability: dictation; requirement: hold-mode -->

Con el modo de grabación «Mantener pulsado», el botón 🎤 y el atajo del dictado (Ctrl+Shift+Espacio por defecto) graban solo mientras los mantienes pulsados, y al soltarlos el dictado se envía al servidor central para transcribirlo. Una pulsación de menos de 300 ms se descarta y el panel te recuerda que mantengas pulsado mientras hablas; si el dictado todavía no está listo (el modelo de voz se está descargando o cargando), solo te dice eso.

Para descartar lo grabado, pulsa Escape, aunque sigas con Ctrl y Shift del atajo pulsados, o desliza el dedo fuera del botón antes de soltarlo. Si la ventana del navegador pierde el teclado mientras mantienes el atajo, la grabación se para y se envía como si lo hubieras soltado. Mientras mantienes el atajo, la tecla que se repite no escribe nada en el terminal.

### Tocar y volver a tocar
<!-- capability: dictation; requirement: tap-mode -->

Con el modo «Tocar y volver a tocar», un toque en el botón 🎤 o una pulsación del atajo empieza a grabar, y el siguiente toque o pulsación para y termina el dictado: el servidor central escribe lo que faltaba. Soltar el atajo no hace nada, aunque lo hayas mantenido un rato: la grabación sigue hasta la próxima pulsación. «✕» o Escape, con o sin Ctrl y Shift pulsados, descartan la grabación; si lo haces antes de la primera pausa, no se escribe nada en el panel.

### Enviar al terminar
<!-- capability: dictation; requirement: the-dictation-is-sent-when-it-ends -->

Ajustes › Dictado tiene el ajuste «Enviar al terminar». Lo guarda el servidor central para todas las máquinas y dispositivos, y viene apagado. Apagado, cada frase queda en el panel seguida de un espacio y sin Enter, para que lo revises y lo envíes tú. Encendido, al terminar el dictado el servidor central pulsa Enter justo después del último texto (el limpio, o la última frase escrita) y el mensaje se envía sin tocar nada más.

Solo lo envía cuando, al terminar, el panel tiene un agente, Claude Code, Antigravity o Copilot CLI, esperando (🤖) o terminado (✅) según su icono. En cualquier otro caso el texto se queda sin Enter:

- El agente está trabajando (🔨): podría estar mostrando un permiso que el icono aún no refleja, y el Enter lo aceptaría.
- El agente pide un permiso (💬) o hace una pregunta (🙋): el Enter elegiría la opción marcada.
- El panel es un shell, está en una máquina sin el kit o conserva el icono de un agente que ya se cerró: el Enter ejecutaría el texto como una orden.
- El panel está desplazado hacia atrás en el modo copia de tmux, que se quedaría el Enter.
- La máquina no responde justo antes de terminar, así que no se sabe cómo está el panel.

Si el dictado no entiende nada, no se escribe ni se envía nada, y el panel lo dice.

### El modo de grabación en Ajustes
<!-- capability: dictation; requirement: settings-name-the-mode-for-the-button-and-the-shortcut -->

Ajustes › Dictado ofrece el «Modo de grabación», con «Mantener pulsado» y «Tocar y volver a tocar», y ese modo vale a la vez para el botón 🎤 y para el atajo de teclado. Al cambiarlo, las descripciones del botón y del atajo cambian con él, para que leas cómo funcionan los dos en el modo elegido.

### Tenerlo activado no frena lo demás
<!-- capability: dictation; requirement: the-voice-model-does-not-weigh-on-the-rest-of-the-hub -->

El modelo de voz ocupa cerca de 1 GB de memoria, así que el servidor central lo tiene en un proceso aparte, junto con el detector de pausas. El proceso que consulta las máquinas y sirve el panel gasta más o menos la misma memoria y la misma CPU con el dictado activado que sin él.

Al desactivar el dictado en Ajustes › Dictado, el proceso de voz se cierra y su memoria queda libre, aunque el modelo aún se estuviera cargando. También se cierra siempre con el servidor central, tanto si lo paras como si el sistema lo mata.

### Si el modelo de voz se cierra, vuelve solo
<!-- capability: dictation; requirement: dictation-comes-back-when-its-voice-process-ends -->

Si el proceso de voz se cierra por sorpresa, por ejemplo porque el sistema lo mata al quedarse sin memoria, el servidor central sigue en marcha, instalado como servicio de systemd o con Docker, con los paneles y los terminales abiertos. Un dictado a medias termina con un aviso de error: las frases ya escritas se quedan, sin limpieza y sin Enter.

El modelo se vuelve a cargar solo, y en unos segundos puedes dictar otra vez. Si se cierra una y otra vez, cada espera es más larga que la anterior, hasta un minuto. Mientras tanto, el 🎤 y el atajo no graban nada, y el panel dice que el proceso de voz se ha cerrado y cuándo se vuelve a cargar, o que el modelo se está cargando. Si desactivas el dictado durante la espera, no vuelve a arrancar.

### Activarlo durante la descarga
<!-- capability: dictation; requirement: turned-on-during-a-download-dictation-shows-it -->

La primera vez que activas el dictado, el servidor central descarga los modelos de voz. Si lo desactivas y lo vuelves a activar a mitad de la descarga, el panel dice que el modelo de voz se está descargando y cuánto ha llegado ya, sin empezar otra descarga. El dictado queda listo cuando termina esa misma.

## Dictado del prompt

### El 🎤 en los formularios que lanzan un agente
<!-- capability: prompt-dictation; requirement: every-prompt-field-of-a-launch-form-has-the-dictation-button -->

Con el dictado activado, puedes dictar el prompt de un agente antes de lanzarlo. El botón 🎤 está junto al título del campo, sin tapar el texto, en «Nueva tarea», en el formulario de una tarjeta o de un issue, en las automatizaciones, en los mensajes programados, en «Nuevo worktree» y en el [diálogo para otros programas](#diálogo-para-otros-programas). Lo que dices entra en el campo y no se escribe en ningún terminal.

Mientras grabas, muestra el mismo contador que el botón de un agente y, mientras se transcribe, el mismo anillo (ver [Botón de dictado](#botón-de-dictado)). Con el dictado desactivado, el botón no sale. Si el modelo de voz aún se está descargando, al pulsarlo no se graba nada y el formulario lo dice.

### Con los ajustes del dictado que ya tienes
<!-- capability: prompt-dictation; requirement: the-dictation-settings-of-the-hub-apply-to-the-prompt -->

El dictado del prompt usa lo que ya está elegido en los ajustes del servidor central: el modo de grabación, el atajo, la limpieza, el glosario y el tiempo máximo. Vale igual en el panel y en el diálogo para otros programas: si cambias el atajo a Ctrl+Alt+D en Ajustes › Atajos, el diálogo también graba con Ctrl+Alt+D.

La excepción es «Enviar al terminar», que aquí no se aplica: terminar un dictado nunca lanza, añade ni guarda nada. El texto se queda en el prompt y el formulario, abierto, para que lo revises.

### Lo dictado entra donde está el cursor
<!-- capability: prompt-dictation; requirement: the-phrases-go-in-at-the-cursor -->

Cada frase entra en el campo en cuanto se oye, donde estaba el cursor al empezar a dictar, y cada una detrás de la anterior. Si aún no habías tocado el campo, entra al final, detrás del texto que ya traía. Donde falta un espacio con el texto de al lado, se añade: con el cursor detrás de «login.» en «Arregla el login. Haz un commit.», dictar «añade un test» deja «Arregla el login. añade un test Haz un commit.».

Lo que ya habías escrito se queda siempre, aunque lo tengas seleccionado, y puedes seguir escribiendo en otra parte del prompt mientras dictas. Ninguna frase entra en tu selección: si después tecleas algo, solo sustituye lo que habías seleccionado tú.

### La limpieza solo toca lo dictado
<!-- capability: prompt-dictation; requirement: the-cleaned-text-replaces-only-what-was-dictated -->

Con la limpieza activada y al menos cuatro palabras dictadas, al terminar el texto limpio sustituye las frases de ese dictado y nada más del campo. Con «Arregla el login.» ya escrito, dictar «eh pues añade, no, espera, quita el test» puede dejar «Arregla el login. Quita el test.».

Si mientras tanto has corregido a mano alguna de esas frases, o la limpieza falla o tarda más que su tiempo máximo, las frases se quedan como están, con tu corrección, y el formulario avisa de que el texto va tal y como se oyó.

### El atajo dicta en el formulario abierto
<!-- capability: prompt-dictation; requirement: with-a-form-open-the-shortcut-dictates-into-it -->

Con un formulario con 🎤 abierto, el atajo del dictado dicta en su prompt, tengas el foco en el campo que lo tengas, y nunca en el agente que queda detrás. Si hay dos de esos formularios, uno encima de otro, dicta en el de arriba. Al cerrar el formulario, el atajo vuelve a dictar en el agente.

### Si ya estabas dictando a un agente
<!-- capability: prompt-dictation; requirement: a-dictation-into-the-pane-stays-the-pane-s-under-a-form -->

Si un formulario con 🎤 se abre mientras dictas a un agente, ese dictado sigue siendo del agente. El 🎤 del formulario muestra su contador. Al pulsarlo, o con la siguiente pulsación del atajo, termina ese dictado; la pulsación siguiente ya empieza a grabar en el prompt del formulario. Escape lo descarta y deja el formulario abierto.

Cuando ese dictado termina, el foco se queda en el formulario: lo que escribes a continuación, también Enter, va al prompt y no al agente.

### Descartar no cierra el formulario
<!-- capability: prompt-dictation; requirement: discarding-a-dictation-leaves-the-form-open -->

Escape, «✕», deslizar fuera del 🎤 o soltarlo demasiado pronto paran la grabación y tiran la frase que aún no había entrado. Las que ya estaban en el prompt se quedan, sin limpiarlas. Ese Escape no cierra el formulario, y mientras el servidor central termina el dictado, Escape no hace nada: el formulario sigue abierto y el texto limpio entra.

Cerrar el formulario mientras grabas, por ejemplo con «Cancelar», también descarta el dictado y suelta el micrófono.

### El formulario espera a que termine el dictado
<!-- capability: prompt-dictation; requirement: a-form-waits-for-its-dictation-before-it-launches -->

Desde que empiezas a dictar en un formulario hasta que entran la última frase y la limpieza, no se puede lanzar, añadir ni guardar: sus botones, como «A la cola» y «Ejecutar ya», están desactivados y Ctrl+Enter no hace nada. Así, la tarea nunca sale con el prompt a medias. La espera empieza ya mientras el navegador pregunta si permites el micrófono; si lo rechazas, los botones vuelven a activarse.

### Dictar en el diálogo sin entrar en el panel
<!-- capability: prompt-dictation; requirement: the-shared-dialog-dictates-with-a-permission-of-its-own -->

En el diálogo para otros programas puedes dictar aunque nunca hayas entrado en el panel con ese navegador, sin que te pida ninguna contraseña. Con el dictado activado, el servidor central da al programa un permiso para dictar junto con las máquinas, si su token de acceso es de lectura y escritura.

Ese permiso solo sirve para dictar en el prompt del diálogo: no abre nada más del servidor central, no escribe en ningún terminal y no vale desde la página de otra web. Tampoco queda escrito en los registros ni en ningún fichero. No caduca y sigue valiendo si el servidor central se reinicia, así que un diálogo que lleva dos días abierto dicta sin volver a abrirlo. Solo termina al revocar el token en ⚙️ Ajustes › Tokens de acceso: entonces no se transcribe nada y el diálogo dice que el token ya no vale.

### Si el dictado falla, el prompt se queda
<!-- capability: prompt-dictation; requirement: a-failed-dictation-is-said-in-the-form-and-loses-nothing -->

Si el dictado no puede empezar o se corta, porque el micrófono está bloqueado, se pierde la conexión o falla el proceso de voz, el formulario dice por qué y qué hacer. Con el micrófono bloqueado, por ejemplo, dice que lo está para ese sitio y dónde permitirlo. El prompt conserva todo su texto, también las frases que ya habían entrado, y puedes volver a dictar.

## Lista de espacios

### Los espacios de todas las máquinas, juntos
<!-- capability: space-list; requirement: the-side-list-shows-every-machine-s-spaces-together -->

La lista lateral enseña los espacios de todas las máquinas en una sola lista, bajo el título «Espacios» y en el orden que tú les des, sin cabeceras ni grupos por máquina: «shop» de una máquina, «my-app» de otra y «api» de la primera salen seguidos. Así encuentras un espacio sin recordar en qué máquina está. Un agente al que ha abierto otro agente sale bajo la fila de quien lo abrió, y no en su propio espacio (ver [Los agentes de un orquestador, bajo su fila](#los-agentes-de-un-orquestador-bajo-su-fila)). Un espacio con varios agentes o terminales se sigue plegando y desplegando por su cuenta.

### La etiqueta con la máquina de cada espacio
<!-- capability: space-list; requirement: a-badge-names-the-machine-of-each-space -->

Cuando el panel tiene más de una máquina, cada espacio lleva en la esquina superior derecha de su fila una etiqueta con el nombre de la suya: en su única fila si tiene un solo agente o terminal, y si no, en su cabecera. Las filas de sus agentes y terminales no la llevan, salvo las que cuelgan de un agente de otra máquina (ver [Dónde está cada agente del equipo](#dónde-está-cada-agente-del-equipo)). Si el nombre del espacio es largo, se corta él con «…» y la etiqueta sigue en su esquina; un nombre de máquina que no cabe en la etiqueta también se corta, y sale entero al pasar el ratón. Con una sola máquina no hay etiquetas.

La etiqueta no quita ancho a las líneas que van bajo el nombre. En una pantalla táctil, donde los botones de la fila están siempre a la vista, va encima de ellos: el nombre, la carpeta y los cambios ocupan todo el ancho hasta los botones, que se pulsan igual que sin ella. En la cabecera de un espacio plegado, aunque la lista sea muy estrecha, el número de agentes y terminales y la marca de que hay un cliente de tmux conectado se ven enteros, sin que los tapen la etiqueta ni los botones; si falta sitio, se cortan antes los iconos de estado.

### Un número por espacio en toda la lista
<!-- capability: space-list; requirement: the-spaces-are-numbered-down-the-whole-list -->

Los espacios se numeran 1, 2, 3… de arriba abajo, sean de la máquina que sean. Los de una máquina que el panel no ve conservan su número, así que los demás no cambian mientras falta: si «my-app» era el 2 y su máquina pierde la conexión, la lista queda en «1 shop» y «3 api». También lo conserva un espacio que no tiene tarjeta porque todos sus agentes cuelgan de un orquestador: lo enseñan sus filas. Es el número de la lista del panel y no cambia el que el tmux de cada máquina da a sus espacios.

### El número completo de cada agente
<!-- capability: space-list; requirement: a-window-shows-its-whole-number -->

La fila de un agente o terminal lleva el número de su espacio y el suyo, unidos por un punto: los agentes 1, 2 y 3 del espacio 2 son «2.1», «2.2» y «2.3», tanto en la tarjeta de su espacio como bajo un orquestador. Un espacio con un solo agente o terminal, que la lista muestra en una fila, lleva solo el número del espacio, como «8».

El número sigue a la lista: si mueves el espacio 2 al tercer puesto, su agente «2.1» pasa a ser «3.1».

### Los agentes de un orquestador, bajo su fila
<!-- capability: space-list; requirement: the-agents-an-orchestrator-opened-hang-from-its-row -->

Bajo la fila de un agente que abrió otros salen todos ellos, estén en la máquina que estén, con sangría y unidos a la suya por líneas. Van en el orden de la lista y no salen en ningún otro sitio de ella. Si uno de esos agentes abrió a su vez otro, este sale debajo de él, un nivel más adentro. Así ves un equipo entero junto, aunque esté repartido entre varias máquinas.

Cuando se cierra un agente que abrió otros, estos cuelgan del más cercano por encima que siga en la lista y, si no queda ninguno, vuelven a su propio espacio. También vuelve a su espacio el que separas con «Separar», en el menú «⋯» de su fila (ver [Separar un agente de su familia](#separar-un-agente-de-su-familia)).

### Dónde está cada agente del equipo
<!-- capability: space-list; requirement: a-row-that-hangs-says-where-it-runs -->

La fila que cuelga de un orquestador lleva siempre su número completo y, de la máquina y el espacio de su agente, solo lo que cambia respecto a la fila de la que cuelga. Si está en otra máquina, lleva la etiqueta de la suya. Si está en otro espacio, la lista detallada pone el nombre del espacio delante de la rama o de la carpeta, salvo que ese nombre ya encabece la fila. Por ejemplo, con «plan» en el espacio «shop» de «linux-box», un agente suyo en «api», de la misma máquina, dice «api» y no lleva etiqueta; otro en «mac» lleva la etiqueta «mac» y el nombre de su espacio, aunque también se llame «shop».

Un agente en el mismo espacio que el de encima no dice ninguna de las dos cosas: su segunda línea es solo su rama o su carpeta. Sin etiqueta, el nombre del agente ocupa su sitio, también en una pantalla táctil, donde llega hasta los botones. Al pasar el ratón por la fila se ven siempre el espacio y, si hay varias máquinas, la suya. Cuenta la fila de la que cuelga cada una, no la que encabeza el equipo: si «plan», en «linux-box», abre «api» en «mac», y «api» abre «docs» en «linux-box», las filas de «api» y de «docs» llevan etiqueta. Con una sola máquina no hay etiquetas, y el nombre del espacio sale igual, solo si es otro.

Por lo demás es una fila como las otras: abre su agente, enseña sus estados y ofrece las mismas acciones. Si su espacio no tiene tarjeta propia, su menú «⋯» incluye también las opciones del espacio, como cambiarle el nombre o cerrarlo, menos las de moverlo.

### Lo que queda en la tarjeta de un espacio
<!-- capability: space-list; requirement: a-space-keeps-only-the-windows-that-do-not-hang -->

La tarjeta de un espacio enseña solo los agentes y terminales que no cuelgan de otro agente. Si algunos están en el equipo de un orquestador de otro espacio, acaba con una línea que dice cuántos y con quién, como «2 más con 2.3 plan»: el número y el nombre del agente que encabeza el equipo. Hay una línea por cada uno de esos orquestadores. Los agentes abiertos en el mismo espacio que su orquestador cuelgan de él ahí mismo y no se cuentan en ninguna línea.

Un espacio con todos sus agentes en equipos no tiene tarjeta, pero conserva su puesto y su número: con «1 plan», «2 shop» y «3 docs», si el único agente de «shop» cuelga de «plan», la lista enseña las tarjetas 1 y 3, y el «2» bajo «plan». La tarjeta vuelve a su sitio en cuanto el espacio tiene un agente o terminal que no cuelga, por ejemplo al abrir otro en él.

### Plegar un equipo
<!-- capability: space-list; requirement: a-line-folds-an-orchestrator-s-team -->

Bajo la fila del agente que encabeza un equipo, una línea dice cuántos de los que tiene por debajo, a cualquier nivel, están en cada estado: «1 te espera, 1 ha terminado, 1 trabajando». Un orquestador que cuelga de otro no lleva línea propia.

Al pulsarla, las filas del equipo se pliegan y la línea pasa a decir cuántos agentes son, como «3 agentes», con las mascotas de cada agente y estado a su derecha, así que se sigue viendo si alguno te pregunta algo. Un agente nuevo no lo despliega. Empieza desplegado y cada dispositivo recuerda cómo lo dejaste.

Si pliegas el espacio del orquestador, su equipo se pliega con él y la cabecera enseña también las mascotas de sus agentes.

### Los botones de la cabecera
<!-- capability: space-list; requirement: the-list-s-head-opens-a-space-and-schedules-a-message -->

Junto a «Espacios» hay un solo botón «Nuevo espacio» y un solo «Programar mensaje» para todas las máquinas. «Nuevo espacio» abre el diálogo con las carpetas de todas las conectadas, y está desactivado mientras no haya ninguna; «Programar mensaje» sigue activo también entonces.

### El aviso de una máquina sin conexión
<!-- capability: space-list; requirement: a-machine-out-of-reach-is-told-at-the-top-of-the-list -->

Mientras los espacios de una máquina sin conexión no salen en la lista, un aviso lo dice encima de los espacios, debajo de «Pendientes» si hay algo pendiente, esté el bloque «Máquinas» plegado o no y salvo que lo hayas cerrado: «mac sin conexión: sus 2 espacios no se ven», «mac sin conexión: su espacio no se ve» si tiene uno, o solo «mac sin conexión» si no se le conoce ninguno. Al pulsarlo, el bloque se despliega y deja a la vista la fila de esa máquina.

Cuando la máquina vuelve, el aviso se va y sus espacios salen en su sitio. Un corte tan breve que sus espacios no llegan a dejar la lista no muestra ningún aviso.

### Cerrar el aviso de una máquina sin conexión
<!-- capability: space-list; requirement: the-notice-of-a-machine-out-of-reach-can-be-closed -->

El aviso tiene un botón, «Cerrar aviso», que lo quita de todos tus dispositivos: si lo cierras en el móvil, también se va del ordenador. No vuelve al recargar el panel ni al reiniciarse el servidor central. Solo sale otra vez cuando la máquina conecta y se vuelve a perder, aunque entretanto no hubiera ningún panel abierto.

Cerrar el aviso de una máquina no toca los de las demás ni despliega el bloque «Máquinas», donde la fila de esa máquina sigue diciendo «sin conexión».

### La lista vacía
<!-- capability: space-list; requirement: an-empty-list-offers-a-new-space -->

Con alguna máquina conectada y ningún espacio que enseñar, la lista dice «No hay ningún espacio abierto.» y ofrece un botón «Nuevo espacio», que hace lo mismo que el de la cabecera. Sin ninguna máquina en el panel, dice «No hay máquinas configuradas.».

### El resto del panel sigue el mismo orden
<!-- capability: space-list; requirement: what-follows-the-list-follows-its-order -->

Donde el panel enseña agentes, terminales o paneles de varios espacios, van por el número de su espacio en la lista, no por máquinas:

- las tarjetas de «Pendientes» que tienen el mismo estado;
- los resultados de la búsqueda en «Abiertos»;
- la cuadrícula;
- el salto al siguiente panel de un estado desde la franja de límites de uso.

### Los espacios tienen su propio scroll
<!-- capability: space-list; requirement: the-spaces-scroll-on-their-own -->

La lista lateral tiene tres partes, y cada una se desplaza por su cuenta: «Pendientes» arriba, los espacios en medio y el bloque «Máquinas» abajo. Los espacios, con los avisos de máquinas sin conexión encima, tienen su propia barra de scroll: puedes bajar hasta el último sin perder de vista lo pendiente ni las máquinas.

Los espacios ocupan la altura que dejan las otras dos partes, así que al plegar «Máquinas» se ven más. Siempre conservan al menos la mitad de la altura de la lista lateral, o una cuarta parte mientras hay algo pendiente. Con «Espacios» plegado, esa parte solo necesita el sitio de lo que sigue enseñando, y se desplaza si la ventana es demasiado baja para verlo entero.

### La lista sigue al agente abierto
<!-- capability: space-list; requirement: the-list-of-spaces-follows-the-open-window -->

Al abrir un agente o un terminal desde cualquier sitio, los espacios se desplazan lo justo para que su fila se vea entera, sin mover «Pendientes» ni «Máquinas». Si ya se veía entera, la lista no se mueve. Pasa lo mismo al cargar el panel con un agente abierto y al desplegar la columna lateral.

Después, la lista se queda donde tú la dejes: no se mueve porque un agente cambie de estado ni porque pases a otro de sus paneles. Vuelve a buscar la fila cuando abres otra vez un agente, aunque sea el mismo, por ejemplo desde la cuadrícula. Si el sistema pide menos movimiento, se desplaza sin animación.

### La lista no despliega nada al seguir al agente
<!-- capability: space-list; requirement: following-the-open-window-unfolds-nothing -->

Si el agente que se abre está en un espacio plegado, la lista se desplaza hasta la cabecera de ese espacio, y si está en un equipo plegado, hasta la línea de ese equipo. Los dos siguen plegados: solo los despliega [un atajo de número](#un-atajo-de-número-despliega-lo-que-contiene-al-agente). Con «Espacios» plegado, la lista no se mueve.

### Un atajo de número despliega lo que contiene al agente
<!-- capability: space-list; requirement: a-number-shortcut-unfolds-what-holds-the-window -->

Al ir a un agente o un terminal con un [atajo de número](#los-atajos-de-número), sea el suyo, el de un espacio o el de una máquina, la lista despliega su espacio y los espacios y equipos en los que está su fila, para que se vea entera. Pasa también si ya estaba abierto y habías plegado su espacio a mano.

Lo que se despliega se queda desplegado, y los demás espacios y equipos siguen como estaban. Si «Espacios» entero está plegado, sigue plegado.

### «Pendientes», siempre a la vista
<!-- capability: space-list; requirement: the-pending-cards-scroll-on-their-own -->

Mientras hay algo pendiente, «Pendientes» sigue a la vista en lo alto de la lista lateral, estés donde estés en los espacios. Crece con sus tarjetas hasta un tercio de la altura de la lista, o hasta tres quintos si pliegas «Espacios»; si no caben, se desplazan bajo su título, con su propia barra de scroll. Con una sola tarjeta corta ocupa solo lo que mide, y cuando no queda nada pendiente desaparece y deja su sitio a los espacios.

Cuando un panel empieza a esperarte y su tarjeta queda fuera de la vista, «Pendientes» se desplaza hasta ella sin mover los espacios.

### Las tarjetas de «Pendientes» en una ventana baja
<!-- capability: space-list; requirement: a-pending-card-takes-one-line-in-a-short-window -->

En una ventana de hasta 400 px de alto, como la de un móvil tumbado, la tarjeta de un panel ocupa una sola línea, igual que en la lista compacta, aunque uses la detallada. Así se ve entera en el poco sitio que hay. Un título largo se corta con «…» y comparte la línea con el estado.

Si la carpeta del panel tiene cambios de OpenSpec, su estado va debajo de esa línea, y puede que tengas que desplazar las tarjetas para verlo. Los mensajes entre agentes y los lanzamientos de agentes conservan todas sus líneas.

### Plegar «Pendientes»
<!-- capability: space-list; requirement: the-pending-cards-fold -->

El título de «Pendientes» pliega sus tarjetas y las vuelve a desplegar. Plegado, solo queda el título, y los espacios aprovechan el sitio. A su derecha, plegado o no, sale el número de tarjetas: los paneles que te esperan y los mensajes y lanzamientos de agentes por decidir.

Una tarjeta nueva no lo despliega: si estaba plegado con 3, sigue plegado y dice 4. Empieza desplegado y cada dispositivo recuerda cómo lo dejaste, aunque entretanto no quede nada pendiente. Un lector de pantalla lee el título como un botón, dice si está plegado y lee el número.

### Plegar los espacios
<!-- capability: space-list; requirement: the-spaces-fold -->

El título «Espacios» pliega todos los espacios de la lista y los vuelve a desplegar. A su derecha, plegado o no, sale cuántos espacios hay en la lista; cuentan también los que no tienen tarjeta propia porque sus agentes cuelgan de un orquestador, y no los de una máquina sin conexión que ya no salen en ella. Empieza desplegado y cada dispositivo recuerda cómo lo dejaste: puede estar plegado en el móvil y desplegado en el ordenador.

Plegado, siguen a la vista «Nuevo espacio» y «Programar mensaje», los avisos de máquinas sin conexión y el texto de la lista vacía, y el bloque «Máquinas» no se mueve del pie. Al desplegarlo, cada espacio vuelve como estaba, también los que habías plegado uno a uno.

Con una sola máquina, su línea de carga va justo debajo del título: un toque en «Espacios» pliega la lista, y solo un toque en la línea abre el detalle de la carga.

## Orden de la lista

### Mover un espacio a cualquier sitio de la lista
<!-- capability: list-order; requirement: a-space-is-dragged-to-any-place-of-the-list -->

Un espacio se arrastra arriba o abajo por toda la lista y se suelta donde quieras, también entre los espacios de otra máquina. Todos los dispositivos ven el nuevo orden y los nuevos números. Un espacio con un solo agente o terminal, que la lista muestra en una fila, se arrastra por esa fila; los demás, por su cabecera. Las filas que cuelgan de un orquestador de ese espacio se mueven con él en la pantalla, pero los espacios de esos agentes conservan su puesto: si bajas «1 plan» por debajo de «3 docs», queda como «3 plan», y el espacio «shop» que cuelga de él pasa del 2 al 1.

Moverlo solo cambia su sitio en la lista: el espacio sigue en su máquina y en el tmux de las máquinas no cambia nada, tampoco los números que cada una da a sus espacios. Si se suelta en el mismo sitio, no se envía nada al servidor central.

### Un solo orden para los espacios de todas las máquinas
<!-- capability: list-order; requirement: the-hub-keeps-one-order-of-every-machine-s-spaces -->

El servidor central guarda el orden de los espacios de todas las máquinas como una sola lista, la misma en todos los dispositivos, y lo conserva al reiniciarse.

- Un espacio nuevo va al final, salvo que haya un sitio esperando a su nombre o que twb lo abra para un agente.
- Un espacio que se cierra deja la lista y los de detrás suben un puesto. Si era el único de su máquina, su sitio lo espera: al abrir otro con el mismo nombre, vuelve a donde estaba.
- Un espacio que cambia de nombre, desde el panel o en tmux, conserva su sitio, también si cambió con el servidor central parado.

Si el servidor central no puede escribir el orden en su disco, sigue funcionando con él y lo guarda en el primer cambio que pueda.

### El espacio que abre un agente, junto al suyo
<!-- capability: list-order; requirement: a-space-opened-for-an-agent-goes-next-to-that-agent-s -->

Un espacio que twb abre para el mensaje o el lanzamiento de un agente no va al final de la lista, sino justo debajo del espacio en el que está ese agente y de los que ya se abrieron para él ahí, aunque sea de otra máquina. Si un agente de «plan» abre «shop» en «mac» y después «api» en «linux-box», la lista queda «plan», «shop», «api» y detrás los demás. Si hay un sitio esperando al nombre del espacio nuevo, va a ese sitio.

Solo se coloca al abrirse: si después lo mueves, se queda donde lo dejes, también al reiniciarse el servidor central.

### Una máquina sin conexión no pierde sus sitios
<!-- capability: list-order; requirement: a-machine-out-of-reach-keeps-its-spaces-places -->

Mientras una máquina está sin conexión, sus espacios conservan su sitio en el orden, y los demás se pueden seguir moviendo. Con «shop», «my-app» y «api» en la lista, si se pierde la máquina de «my-app», al volver «my-app» sale otra vez entre los otros dos. Al quitar una máquina del panel, sus espacios salen del orden.

### Los sitios se conservan al reiniciar tmux
<!-- capability: list-order; requirement: the-spaces-keep-their-places-through-a-tmux-restart -->

Cuando el tmux de una máquina vuelve a arrancar y sus espacios se abren otra vez con el mismo nombre, por ejemplo al restaurarlos tmux-resurrect después de reiniciar la máquina, cada uno recupera el sitio que tenía en la lista, también entre los de otras máquinas. Que antes se abra otro espacio provisional no cambia nada. Un espacio que no ha vuelto cuando ese tmux se cierra o se reinicia otra vez pierde su sitio.

### Dónde entran los espacios de una máquina nueva
<!-- capability: list-order; requirement: a-machine-s-spaces-enter-the-order-at-the-machine-s-place -->

La primera vez que el servidor central ve los espacios de una máquina, los pone en el orden que tienen en ella, detrás de los de las máquinas que van antes en «Máquinas» y delante de los de las que van después. Da igual cuál conecte primero, y una máquina que conecta sin ningún espacio abierto cuenta como aún no vista. Así, la primera lista después de actualizar se lee como cuando iba por máquinas, y los espacios de una máquina recién añadida, que va la última, salen al final.

### Mover un agente arrastrándolo dentro de su espacio
<!-- capability: list-order; requirement: a-window-is-moved-by-dragging-it-within-its-space -->

Un agente o un terminal se arrastra arriba o abajo entre los demás de su espacio. Al soltarlo, los números que tienen en tmux cambian para seguir el nuevo orden, con los mismos números que ya tenía el espacio. Lo que movías no se reinicia ni se cierra: si estaba abierto en el panel, sigue abierto.

Si se mueve un agente o terminal dos veces seguidas antes de que termine el primer movimiento (por ejemplo, dos «Bajar» desde su menú), el espacio acaba en el orden que mostraba el panel después del segundo. Ninguno puede pasar a otro espacio: sobre las filas de otro espacio no aparece ningún sitio donde soltarlo.

Una fila que cuelga de un orquestador no se arrastra. Si entre los agentes y terminales de un espacio hay alguno que su tarjeta no enseña en su sitio porque cuelga de otro, el que sueltas queda justo delante del que tiene debajo.

### Mover un agente no cambia nada más en tmux
<!-- capability: list-order; requirement: moving-a-window-changes-nothing-else-in-tmux -->

Después de mover un agente o terminal, cada pantalla que mostraba uno de ese espacio sigue mostrando el mismo: el tmux de la propia máquina y los terminales del panel. Lo que escribes sigue llegando al que ves. Si la ventana de tmux de alguno está también en otra sesión de tmux, esa sesión conserva sus ventanas y sus números.

### El gesto de arrastrar
<!-- capability: list-order; requirement: the-drag-gesture -->

Con el ratón, el arrastre empieza al pulsar en una fila y moverla unos píxeles; un clic sin mover sigue siendo un clic. En una pantalla táctil, el arrastre empieza con una pulsación larga sobre la fila, de unos 400 ms y sin mover el dedo, que levanta la fila. Un toque sigue abriendo el agente y deslizar el dedo sin mantenerlo antes sigue desplazando la lista.

Mientras arrastras, la fila se ve levantada y una línea marca dónde caería. La lista no se desplaza bajo el dedo; para llegar a un sitio que no se ve, lleva la fila hasta el borde de arriba o de abajo, y la lista se desplaza sola hasta que la apartas o llega al final. Si levantas el dedo de una fila levantada sin moverla, no se mueve nada, no se abre el agente y no sale el menú del navegador.

### Las máquinas se arrastran igual
<!-- capability: list-order; requirement: machines-are-dragged-the-same-way -->

Cuando el panel tiene más de una máquina, cada una se arrastra por su fila del bloque «Máquinas», con el ratón o con el dedo, con el mismo gesto que los espacios y los agentes. El servidor central guarda el nuevo orden de las máquinas y todos los dispositivos lo ven. Los espacios de la lista no se mueven.

Si hay más máquinas de las que caben en el bloque, mantén la que arrastras cerca de su borde de abajo: las filas del bloque se desplazan hasta la última, y puedes soltarla al final.

### El arrastre no sale de su lista
<!-- capability: list-order; requirement: a-drag-stays-in-the-list-of-its-row -->

Al arrastrar una fila solo se desplaza la lista a la que pertenece, la de los espacios o la de las máquinas; el resto de la lista lateral se queda donde estaba. Se desplaza cuando el puntero está cerca de su borde de arriba o de abajo, o lo ha pasado, y solo si lo has movido hacia ese borde desde que pulsaste la fila. Por eso, mantener el dedo quieto sobre la última máquina visible no desplaza nada, y tampoco arrastrarla hacia arriba.

Una fila que sueltas fuera de la parte visible de su lista se queda en su sitio: por ejemplo, un espacio que sueltas sobre el bloque «Máquinas».

### Subir y bajar desde los menús
<!-- capability: list-order; requirement: the-menus-move-spaces-and-windows -->

El menú «⋯» de un espacio y el de un agente o terminal tienen «Subir», «Bajar» y «Poner arriba del todo»: mueven el espacio por toda la lista, sean de la máquina que sean los demás, o el agente o terminal entre los de su espacio, un puesto arriba, un puesto abajo o al primer puesto. Cada opción sale desactivada donde no movería nada; por ejemplo, en el primer espacio de la lista, «Subir» y «Poner arriba del todo» están desactivadas. En un espacio que la lista muestra en una sola fila, el menú mueve el espacio.

Los puestos que la lista no enseña no cuentan: si entre «plan» y «docs» hay un espacio sin tarjeta porque su único agente cuelga de «plan», un solo «Subir» pone «docs» por encima de «plan». Una fila que cuelga de un orquestador ofrece «Separar» en lugar de estas opciones.

### Cada máquina conserva el orden de sus espacios
<!-- capability: list-order; requirement: a-machine-keeps-the-order-of-its-spaces -->

En una máquina con el kit, su tmux numera siempre los espacios en su orden actual, no en el orden en que se crearon. Un espacio nuevo va al final, y al cerrar uno los de detrás suben un puesto sin cambiar su orden. Los atajos del kit para ir al espacio N y al siguiente o al anterior siguen este orden, que es el de la máquina: mover un espacio en la lista del panel no lo cambia. El siguiente y el anterior se cuentan desde el espacio en el que estás, también con tmux 3.2 y 3.3: con «api», «web» y «docs», desde «web» el siguiente es «docs».

### El orden sobrevive a una restauración de tmux
<!-- capability: list-order; requirement: the-order-survives-a-tmux-restore -->

Cuando tmux-resurrect guarda y restaura los espacios de una máquina con el kit, estos vuelven en el orden que tenían al guardarse, por ejemplo después de reiniciar la máquina.

### Una lista desfasada no se aplica
<!-- capability: list-order; requirement: a-stale-order-is-refused -->

Si mientras arrastras un espacio se cierra o cambia de nombre, él o el que iba a quedar detrás, o se abre o se cierra un agente o terminal del espacio dentro del que mueves otro, y el panel aún no lo sabe, lo que envía ya no coincide con lo que hay abierto. En ese caso el servidor central no mueve nada, el panel muestra un error que dice que la lista ha cambiado y vuelve a mostrar el orden real, para que lo intentes otra vez. Que entretanto se abra otro espacio no estorba: el movimiento se hace y el nuevo queda al final.

## Espacios con un solo agente

### Manda el nombre del agente, salvo si lo pone tmux
<!-- capability: one-window-spaces; requirement: a-one-window-space-leads-with-the-window-s-name-unless-tmux-named-it -->

Un espacio con un solo agente o terminal, que la lista muestra en una fila, lleva delante el nombre de este, que es el que dice qué se está haciendo (el título que pone Claude Code o el que le diste), y el del espacio pasa a segundo plano. Por ejemplo, el espacio «shop» con el agente «Login en el móvil» se ve como «Login en el móvil», con «shop» al lado.

Cuando es tmux quien pone ese nombre, manda el nombre del espacio: un shell que se llama «zsh» por su comando, «[tmux]» mientras subes por su historial o la marca de un panel muerto. Un nombre que pusiste a mano manda siempre, con el color de los nombres fijados, aunque coincida con el comando. Si el agente o terminal y el espacio se llaman igual, el nombre sale una sola vez.

### El otro nombre va donde un título largo no lo tapa
<!-- capability: one-window-spaces; requirement: the-row-of-a-one-window-space-shows-the-other-name-where-a-long-title-cannot-hide-it -->

La fila muestra en grande el nombre que manda. En la lista detallada, el otro nombre abre la segunda línea, delante de la rama, el worktree o la carpeta, así que un título largo cortado con «…» no lo esconde: «Login en el móvil» arriba y «shop · feature/12-login» debajo. En la lista compacta, que no tiene segunda línea, va en pequeño tras el nombre grande, delante del comando: «Login» y «shop · claude».

Cuando el otro nombre es el que puso tmux, la fila no lo repite, porque la línea pequeña ya enseña el comando: un shell del espacio «shop» se ve como «shop» con «zsh» al lado, una vez, y solo la carpeta debajo.

### El otro nombre y la rama se reparten la segunda línea
<!-- capability: one-window-spaces; requirement: the-other-name-and-the-branch-share-the-second-line -->

En la segunda línea, el otro nombre y la rama, el worktree o la carpeta salen enteros mientras quepan, uno tras otro desde el principio y con el hueco que sobre al final. Cuando no caben, cada uno se queda al menos con la mitad, el que necesita menos deja el resto al otro y lo que sigue sin caber se corta con «…».

- «blog-personal-de-recetas» con la rama `main`: `main` sale entera y el nombre del espacio ocupa el resto, cortado.
- «recetas-del-blog-personal» con una rama larga, en un móvil: cada uno ocupa la mitad, los dos cortados.
- «notes» con una carpeta larga: «notes» sale entero y la carpeta ocupa el resto, cortada por el principio.

### El agente abierto lleva el mismo nombre delante
<!-- capability: one-window-spaces; requirement: the-open-window-of-a-one-window-space-leads-with-the-same-name -->

Al abrir el único agente o terminal de un espacio, su cabecera lleva como título el nombre que manda y debajo el otro, seguido del nombre de la máquina cuando el panel enseña varias: «Login en el móvil» con «shop · linux-box» debajo. Si él y el espacio se llaman igual, debajo no sale ningún nombre más; un shell que nombra tmux lleva «shop» de título y «zsh» debajo. El tooltip de la pestaña «tmux» enseña el nombre del agente o terminal.

### El menú y la paleta lo nombran como la fila
<!-- capability: one-window-spaces; requirement: the-menu-and-the-palette-name-a-one-window-space-as-its-row-does -->

El menú «⋯» de ese agente o terminal, abierto desde la lista o desde la cabecera, lleva como título el nombre que manda y como subtítulo el otro, más la máquina cuando el panel enseña varias: «Login en el móvil», con «shop» debajo. En la paleta, la entrada se titula con el nombre que manda y su línea pequeña empieza por el otro nombre, salvo que sea el que puso tmux: «Login en el móvil», con «shop · claude · ~/work/shop» debajo.

## Persistencia de los espacios

### tmux sigue en marcha sin espacios
<!-- capability: space-persistence; requirement: the-tmux-server-outlives-its-last-space -->

En una máquina con el kit, cerrar el último espacio no apaga su servidor de tmux: el siguiente espacio se abre en ese mismo servidor y ninguno de los que cerraste vuelve a su lado. Por ejemplo, si cierras «shop», el único espacio de una máquina en la que tmux-continuum restaura los espacios al arrancar, y luego abres «my-app» desde el panel, «my-app» es el único espacio de la máquina. Mientras no hay ninguno, el panel enseña la máquina conectada y sin espacios, sin ningún error.

### Lo que cierras no vuelve al reiniciar
<!-- capability: space-persistence; requirement: closing-the-last-space-on-purpose-forgets-the-save -->

Si tmux-continuum restaura los espacios al arrancar y cierras un espacio, un agente, un terminal o un panel, desde el panel web o con los atajos del kit, y con ello la máquina se queda sin espacios, el kit olvida el último guardado de tmux-resurrect: lo que cerraste no vuelve al reiniciar la máquina. Da igual que el panel web aún tenga abierto un terminal de ese espacio. También lo olvida si en `@resurrect-dir`, la opción de tmux-resurrect que indica dónde se guarda, has puesto una carpeta distinta para cada máquina.

Olvidar el guardado no borra nada: los ficheros siguen en el disco.

El guardado se queda como estaba en dos casos:

- Quedan otros espacios abiertos en la máquina: con «shop» y «my-app», cerrar «shop» no lo cambia.
- La máquina tiene tmux-resurrect, pero no restaura al arrancar: puedes restaurar los espacios a mano cuando quieras.

### Lo que no has cerrado tú se conserva
<!-- capability: space-persistence; requirement: spaces-nobody-closed-keep-their-save -->

Cuando el último espacio termina sin que lo cierres desde el panel web o con los atajos del kit, el kit no toca el último guardado de tmux-resurrect. Si la máquina se apaga con «shop» y «my-app» en él, los dos vuelven al arrancar, aunque sus shells terminen antes que tmux. También se conserva el guardado si ejecutas `tmux kill-server` o si el sistema detiene el servidor de tmux.

### Cerrar funciona con cualquier versión del kit
<!-- capability: space-persistence; requirement: a-kit-or-a-hub-of-another-version-still-closes -->

Cerrar desde el panel web funciona también en una máquina sin kit o con uno anterior, que no sabe olvidar el guardado: el espacio se cierra y ni el panel ni tmux muestran ningún error.

### El tipo de terminal nunca queda vacío
<!-- capability: space-persistence; requirement: the-default-terminal-is-never-empty -->

Los programas de un panel necesitan saber en qué tipo de terminal corren. Si la configuración de tmux de la máquina lo deja vacío, como puede pasar cuando el panel web abre por SSH el primer espacio, el kit pone `tmux-256color`, o `screen-256color` si la máquina no conoce el primero. Si tu `tmux.conf` ya indica otro, como `xterm-256color`, el kit lo respeta.

### Al quitar el kit, vuelve tu ajuste para tmux sin espacios
<!-- capability: space-persistence; requirement: removing-the-kit-gives-the-server-s-setting-back -->

Al quitar una máquina del panel, el tmux que tiene en marcha se queda sin los atajos ni los hooks del kit. Cuando no quedan espacios, vuelve a hacer lo que diga tu `tmux.conf` o, si no dice nada, lo habitual en tmux, que es apagarse. Ocurre igual aunque nadie esté conectado a ese tmux.

| Al quitar la máquina | Qué pasa con su tmux |
|---|---|
| Tiene abierto «shop» | «shop» sigue abierto y, al cerrarlo después, tmux se apaga |
| No tiene espacios | tmux se apaga |
| No tiene espacios y tu `tmux.conf` pide que siga en marcha (`exit-empty off`) | tmux sigue en marcha |

## Terminal de cada espacio

### Cada espacio enseña sus propios agentes
<!-- capability: space-terminal; requirement: a-space-s-terminal-shows-the-windows-of-that-space -->

Al tocar un agente o un terminal en el panel web, se abre ese mismo, se llamen como se llamen, ahora o antes, los demás espacios de la máquina. Por ejemplo, si abres «shop» en el panel, lo renombras a «notes» y creas otro «shop», cada uno conserva su nombre y sus agentes, y abrir o cerrar uno en «notes» no cambia nada en «shop». Vale también para un nombre con espacios, comillas o signos como `$` y `;`, que se queda tal cual.

Puedes tener el mismo espacio abierto en varios dispositivos, cada uno en un agente distinto: el ordenador en el primero y el móvil en el segundo. Un agente que se abra después en ese espacio aparece en los dos.

Si tmux no consigue abrir el terminal, el espacio conserva su nombre.

### Un espacio mezclado con otro avisa en lugar de abrirse
<!-- capability: space-terminal; requirement: a-space-mixed-with-another-is-not-opened-on-the-other-s-window -->

Dos espacios de una máquina pueden haber quedado mezclados por un fallo de una versión anterior: tmux los trata como uno solo, y abrir o cerrar un agente o un terminal en cualquiera de los dos cierra los del otro. Si al abrir uno tmux fuese a enseñar los agentes y terminales del otro, el panel web no abre el terminal. En su lugar dice con qué espacio está mezclado, avisa de ese riesgo y da la orden que los separa, con lo que hace: a qué espacio nuevo pasan sus agentes y terminales, como «shop-2», y que la aplicación de terminal donde tengas abierto ese espacio se desconecta. El otro espacio se abre como siempre.

Si el servidor central acaba de arrancar y aún no ha leído la máquina, la lee antes de abrir el terminal. Si no puede leerla, no abre ninguno y lo dice.

Las sesiones que agrupas tú a propósito, por ejemplo con `tmux new-session -t shop`, enseñan las mismas ventanas y se abren como cualquier otro espacio.

### Separar dos espacios no cierra ningún agente
<!-- capability: space-terminal; requirement: the-command-that-separates-two-spaces-closes-no-window -->

La orden que da el aviso la ejecutas tú en la máquina de esos espacios. Pasa todos los agentes y terminales del espacio mezclado, en su orden y con lo que se ejecuta en ellos, a un espacio nuevo con un nombre que no tiene ningún otro. Desde entonces, abrir un agente o un terminal en uno de los dos no cierra los del otro, y los que abras en el nuevo tienen el mismo agente SSH que los de los demás espacios de la máquina. Funciona también si el nombre del espacio lleva dos puntos, comillas u otros signos.

Si has abierto o cerrado algún agente o terminal del espacio después de salir el aviso, la orden no cambia nada: dice que los agentes y terminales de ese espacio han cambiado, que no se ha tocado nada y que vuelvas al panel y pulses «Reconectar».

### Un terminal que no se abre dice por qué
<!-- capability: space-terminal; requirement: a-terminal-that-is-not-opened-says-why -->

Cuando el servidor central no puede abrir un terminal y sabe el motivo, el panel web lo enseña en el sitio del terminal. Si hay una orden que lo resuelve, sale entera debajo, con el botón «Copiar». En el móvil, el motivo y la orden se leen sin salir de esa pantalla.

«Reconectar» lo intenta otra vez: si el problema ya está resuelto, por ejemplo porque has separado los dos espacios, el terminal se abre y el aviso se va. Un terminal abierto que termina sin dar un motivo sigue mostrando «Terminal desconectado», también con «Reconectar».

## Entorno de tmux

### Tildes y eñes llegan bien a los paneles
<!-- capability: tmux-environment; requirement: panes-read-text-as-utf-8 -->

Lo que el panel web escribe en una máquina llega al agente con sus tildes, eñes y signos de apertura: una tarea con el prompt «estás aquí» llega como «estás aquí», sin ningún «?» en su lugar. Para eso, los programas de los paneles tienen que leer el texto en UTF-8, y una sesión SSH puede arrancar tmux sin esa codificación.

Al abrir un espacio, o la primera vez que lee un tmux en marcha, el servidor central comprueba la codificación que ese tmux da a sus paneles. Si no es UTF-8, o es la de un idioma que no está instalado en la máquina, pone en `LC_CTYPE` una UTF-8 que sí lo esté. No cambia el idioma de los programas (`LANG`).

No toca nada en tres casos:

- La codificación ya es UTF-8.
- Has puesto `LC_ALL`, que manda sobre las demás.
- No encuentra ninguna codificación UTF-8 en la máquina.

### Los paneles encuentran el agente SSH de macOS
<!-- capability: tmux-environment; requirement: panes-reach-macos-s-ssh-agent -->

En un Mac, el agente SSH del sistema guarda las claves protegidas por contraseña, y `git fetch` y `git push` lo necesitan para usarlas. Cuando es el panel web el que arranca tmux, o cuando el agente que tenía tmux era de una sesión que ya terminó, el servidor central busca el de macOS y se lo da a tmux en `SSH_AUTH_SOCK`. Lo tiene ya el primer panel del espacio.

Lo hace al abrir un espacio y la primera vez que lee un tmux en marcha, y busca el agente donde lo dejan tanto las versiones recientes de macOS como las anteriores. Vale también un agente que responde pero aún no tiene claves. Si no responde ninguno, como en un Linux sin agente, el espacio se abre igual y `SSH_AUTH_SOCK` se queda como estaba.

### Tu agente SSH no se cambia
<!-- capability: tmux-environment; requirement: only-a-login-session-s-dead-agent-is-replaced -->

Si tmux ya tiene un agente SSH, el servidor central solo lo cambia cuando lo creó una sesión (la de macOS, un `ssh-agent` o un agente reenviado por SSH) y ya no existe. Cualquier otro se queda como está, también el que has elegido tú y todavía no ha arrancado, como el de un gestor de contraseñas que abres más tarde.

### Manda tu `tmux.conf`
<!-- capability: tmux-environment; requirement: the-owner-s-tmux-conf-wins -->

Cuando abrir un espacio arranca el tmux de la máquina, lo que diga tu `tmux.conf` gana a lo que pondría el servidor central. Si fija en `LC_CTYPE` una codificación UTF-8 instalada en la máquina, o en `SSH_AUTH_SOCK` otro agente SSH tuyo, el primer panel del espacio ya sale con tu valor.

### Un tmux en marcha se arregla una vez
<!-- capability: tmux-environment; requirement: the-hub-s-readings-repair-a-running-server-once -->

Un tmux que ya estaba en marcha, por ejemplo arrancado por una versión anterior del servidor central, se arregla solo cuando el servidor central lo lee por primera vez. El arreglo llega a los agentes y terminales que abras desde entonces, también en los espacios que ya tenías; los que estaban abiertos siguen como estaban.

Después, el servidor central no lo vuelve a comprobar en cada lectura: si quitas `LC_CTYPE` a mano, no lo repone. Solo lo comprueba otra vez en estos casos:

- Abres un espacio en la máquina.
- Otro tmux sustituye al que había.
- La comprobación falló porque no se pudo conectar con la máquina.

### El espacio se abre aunque falle la comprobación
<!-- capability: tmux-environment; requirement: the-environment-never-prevents-opening-a-space -->

Si la comprobación de la codificación y del agente SSH falla o tarda demasiado, el espacio se abre como lo has pedido, con el entorno que tuviera la máquina, y el panel web no muestra ningún error.

### La lista de ramas usa el agente de macOS
<!-- capability: tmux-environment; requirement: the-hub-s-own-fetch-finds-macos-s-agent -->

Cuando el servidor central trae las ramas de un repositorio, por ejemplo al abrir la lista de ramas de uno al que se llega por SSH, necesita un agente SSH con claves. Si no lo hay ni en su sesión ni en el tmux de la máquina, usa el de macOS, siempre que tenga claves. Lo encuentra tanto en las versiones recientes de macOS como en las anteriores.

## Kit de las máquinas

### El kit se busca en el tmux de cada máquina
<!-- capability: machine-kit; requirement: the-kit-is-looked-up-in-the-machine-s-own-tmux-server -->

Para saber dónde está el kit de una máquina y qué versión tiene, el servidor central pregunta al mismo tmux que usa para sus espacios. Si la configuración de la máquina indica un «Socket de tmux» propio, pregunta solo al tmux de ese socket y a ningún otro del mismo usuario. Así, la versión que sale en Ajustes › Máquinas y la carpeta que da el botón «Probar» son las del kit de ese tmux, también cuando la máquina no tiene ningún espacio abierto.

Por ejemplo, si el tmux de ese socket dice que el kit está en `~/tools/twb` y el tmux por defecto dice que está en `~/old/twb`, el panel da la carpeta y la versión de `~/tools/twb`.

El servidor central busca el kit en `~/tmux-web-bridge`, la carpeta en la que lo instala el panel, en dos casos:

- No hay ningún tmux en marcha en ese socket, aunque el tmux por defecto indique otra carpeta.
- El tmux está en marcha, pero no dice dónde está el kit.

## Botones sobre el terminal

### 📎 y 🎤 flotan sobre el terminal
<!-- capability: terminal-buttons; requirement: the-attach-and-dictation-buttons-float-over-the-terminal -->

El botón 📎, para adjuntar ficheros a Claude Code, y el 🎤, para dictar, flotan sobre el terminal del agente, en su esquina inferior derecha: el 🎤 en la esquina y el 📎 encima. Están en el mismo sitio en el móvil y en el ordenador, cerca de donde le escribes a Claude Code. En el móvil quedan justo por encima de la barra de teclas, nunca encima de ella, y en el ordenador ya no hay una barra con el 🎤 encima del terminal.

En reposo son semitransparentes, para que se vea el texto que tapan. Se ven opacos al pasar el ratón por encima, al pulsarlos y mientras el 🎤 graba o transcribe. Con el modo «Tocar y volver a tocar», al empezar a grabar el 🎤 se cambia por el contador y la «✕» que descarta, en la misma esquina.

### En qué paneles sale cada botón
<!-- capability: terminal-buttons; requirement: which-panes-show-each-button -->

El 📎 solo sale cuando el panel seleccionado tiene Claude Code abierto. El 🎤 sale en cualquier panel, sea Claude Code, un shell u otro programa, siempre que el dictado esté activado en Ajustes. Al cambiar de panel dentro del mismo agente, los botones siguen al panel nuevo: si pasas de Claude Code a un shell, el 📎 se va y el 🎤 se queda.

Cuando lees hacia atrás, en el modo copia de tmux o desplazando el terminal con el dedo, los botones de página ocupan esa esquina y el 📎 y el 🎤 se apartan. Vuelven al llegar otra vez al final.

### El 🎤 se queda mientras dictas
<!-- capability: terminal-buttons; requirement: the-stays-while-it-dictates -->

Si lees hacia atrás mientras grabas un dictado de ese panel, o mientras se transcribe, el 🎤 no se va: se queda a la izquierda de los botones de página, con su contador y su «✕» o con el anillo. Así puedes parar o descartar el dictado sin volver antes al final, lo hayas empezado con el botón o con el atajo.

### Un toque en los botones es solo suyo
<!-- capability: terminal-buttons; requirement: a-touch-on-the-floating-buttons-stays-theirs -->

En el móvil, los botones están cerca del borde derecho, desde donde se abren los scratchpads. Un gesto que empieza en el 📎 o en el 🎤 es del botón: por ejemplo, al deslizar el dedo fuera del 🎤 para descartar un dictado en modo «Mantener pulsado», el dictado se descarta y los scratchpads no se abren. Deslizar desde el borde fuera de los botones los sigue abriendo.

### Ya no están en la barra de teclas
<!-- capability: terminal-buttons; requirement: the-key-bar-no-longer-holds-attach-and-dictation -->

El 📎 y el 🎤 dejaron de ser botones de la barra de teclas del móvil. La barra por defecto ya no los trae, Ajustes › Teclas no los ofrece al añadir un botón, y una barra guardada que los tuviera se lee sin ellos, con el resto de sus botones en el mismo orden. Por ejemplo, una barra con 📎, 🎤, ↑ y Enter pasa a mostrar ↑ y Enter, y el 📎 y el 🎤 flotan sobre el terminal. El nombre que les hubieras puesto en la barra se pierde.

### Los botones de página no se van antes de tiempo
<!-- capability: terminal-buttons; requirement: the-page-buttons-stay-until-a-full-screen-program-may-be-back-at-its-end -->

Un programa a pantalla completa, como Claude Code o un editor, no avisa de si está desplazado hacia atrás, así que el panel lleva su propia cuenta de lo que has subido con el dedo y con «Página anterior». «Página anterior», «Página siguiente» e «Ir al final» se quedan mientras el programa pueda seguir desplazado, mezcles como mezcles el arrastre y los botones: por ejemplo, si subes diez líneas con el dedo y tocas «Página siguiente», siguen ahí. «Página siguiente» deshace lo que subió una «Página anterior», nunca lo arrastrado con el dedo, de modo que bajar con el dedo lo mismo que subiste los quita. «Ir al final» los quita siempre y devuelve el 📎 y el 🎤. A veces se quedan un poco después de volver al final; un toque en «Ir al final» lo resuelve.

## Carga de las máquinas

### Lectura al intervalo elegido
<!-- capability: machine-stats; requirement: the-hub-reads-each-connected-machine-s-load-at-the-chosen-interval -->

Mientras se muestre al menos un valor de la carga y una máquina esté conectada, el servidor central lee su carga cada cierto tiempo, 5 segundos si no se ha elegido otro, y la manda a todos los paneles abiertos. Con 30 segundos, por ejemplo, no vuelve a leerla a los 5. Al conectarse, la lee una vez y otra un segundo después, para que el uso de CPU salga sin esperar un intervalo entero. Por eso la CPU aparece un momento después que la memoria.

Una máquina sin conexión no se lee: en cuanto el servidor central la pierde, deja de leerla y los paneles dejan de mostrar su carga.

### Qué valores se ven
<!-- capability: machine-stats; requirement: the-owner-chooses-which-of-the-load-s-values-show -->

En Ajustes › Apariencia, «Carga de las máquinas» tiene una casilla por valor: «CPU», «Memoria», «Temperatura» y «Disco». Vienen las cuatro marcadas y valen igual para todos los dispositivos; no hay otro interruptor para la carga. Al desmarcar «Temperatura», todos los paneles abiertos pasan de «⧉ 3 · CPU 23 % · Mem 61 % · 54 °C · Disco 72 %» a «⧉ 3 · CPU 23 % · Mem 61 % · Disco 72 %», donde ⧉ es el icono de los espacios.

Un servidor central de antes de estos ajustes enseña los cuatro, cada 5 segundos; uno que tenía la carga apagada arranca con las cuatro casillas desmarcadas y no lee ninguna máquina. Un panel que se abre con las cuatro desmarcadas no muestra valores de carga.

### Lo que no se ve no se lee
<!-- capability: machine-stats; requirement: a-hidden-value-is-not-read -->

El servidor central no lee en la máquina lo que solo necesita un valor oculto: con «Disco» desmarcado no ejecuta `df`, con «Temperatura» desmarcada no mira los sensores ni ejecuta `macmon`, sin «Memoria» no lee la memoria, sin «CPU» no lee la CPU ni los núcleos, y sin «CPU» ni «Memoria» no lista los procesos. Una lectura nunca trae un valor oculto: en un Mac con «CPU» desmarcada y «Memoria» marcada llegan la memoria y los procesos por memoria, sin uso de CPU, sin procesos por CPU y sin núcleos.

### Sin ningún valor, la carga se apaga
<!-- capability: machine-stats; requirement: with-every-value-hidden-the-load-is-off -->

Con las cuatro casillas desmarcadas, el servidor central no lee ninguna máquina, así que no les cuesta nada, y todos los paneles abiertos dejan de mostrar los valores de carga y su detalle: bajo el nombre de cada máquina queda solo su estado. Una máquina que se conecta entonces tampoco se lee.

### Un valor que vuelve se lee al momento
<!-- capability: machine-stats; requirement: a-value-shown-again-is-read-at-once -->

Al marcar un valor que estaba oculto, el servidor central lee al momento cada máquina conectada, sin esperar al intervalo, y mientras tanto sigue enseñando lo que ya se veía. Con lecturas cada 30 segundos, marcar «Disco» trae «Disco n %» a la línea enseguida. Si la CPU ya se veía, esa lectura la sigue trayendo y no desaparece de la línea. Si lo que vuelve es la propia CPU, o no se veía nada, hace falta otra lectura un segundo después para calcularla, como al conectarse una máquina.

### Cada cuánto se lee
<!-- capability: machine-stats; requirement: the-owner-chooses-how-often-the-load-is-read -->

Mientras se muestre al menos un valor de la carga, Ajustes › Apariencia ofrece «Cada cuánto se lee»: 2, 5, 10, 30 o 60 segundos, 5 por defecto. Vale igual para todos los dispositivos. Leer más a menudo tiene la carga más al día, pero es un comando más en cada máquina cada vez.

Cualquier otro valor se ignora y el intervalo se queda como estaba. Con las cuatro casillas desmarcadas, la elección no sale.

### Un intervalo nuevo vale desde ya
<!-- capability: machine-stats; requirement: a-new-interval-applies-to-the-reading-already-waiting -->

Un intervalo nuevo no espera a que acabe el anterior: la próxima lectura pasa a tocar ese intervalo después del final de la última, o al momento si ese tiempo ya ha pasado. Si una máquina se leía cada 60 segundos y su última lectura acabó hace 10, al elegir 2 segundos se lee enseguida y luego cada 2. Si se leía cada 5 y la última acabó hace 1, al elegir 30 la próxima llega 29 segundos después, no 4.

La segunda lectura, un segundo después de conectarse la máquina, se mantiene, porque es la que da el uso de CPU; el intervalo nuevo cuenta desde ella. Y si se cambia mientras una lectura está en marcha, la siguiente ya llega al intervalo nuevo.

### Uso de CPU desde la lectura anterior
<!-- capability: machine-stats; requirement: the-cpu-use-is-the-whole-machine-s-since-the-previous-reading -->

El uso de CPU de una máquina es la parte del tiempo de todos sus núcleos que ha estado trabajando entre la lectura anterior y la actual, de 0 % a 100 %. No es una media desde que arrancó: refleja los últimos segundos. El de cada proceso se mide igual, como parte de la máquina entera, así que los procesos nunca suman más que la máquina. Por ejemplo, en una máquina de 8 núcleos donde solo `node` ocupa un núcleo entero, la máquina y `node` salen en torno al 13 %.

En la primera lectura tras conectarse aún no hay con qué comparar, así que ni la máquina ni sus procesos tienen uso de CPU hasta la siguiente.

### Uso de memoria
<!-- capability: machine-stats; requirement: the-memory-use-counts-what-the-system-cannot-hand-out -->

El uso de memoria cuenta lo que el sistema no puede dar a un programa nuevo sin recurrir al intercambio: la memoria total menos la disponible. En Linux, la disponible es la que el propio sistema da como tal; en un Mac, las páginas libres, inactivas y especulativas. Una máquina de 16 GB con 6 GB disponibles sale al 63 %, con «10,0 GB usados de 16,0 GB» en su detalle.

### Temperatura de la CPU
<!-- capability: machine-stats; requirement: the-temperature-is-the-hottest-cpu-sensor-the-machine-exposes -->

La temperatura es la de la CPU, nunca la de otras piezas: los sensores del disco, la tarjeta gráfica o la de red no cuentan. En Linux es el sensor de CPU más caliente que la máquina ofrece (los de Intel, AMD y las placas tipo Raspberry Pi); un sensor del disco a 61 °C junto a uno de CPU a 54 °C da 54 °C.

En un Mac, la temperatura sale de `macmon`, la media de la CPU que da, redondeada (47,6 °C se ve como 48 °C). Un Mac sin `macmon` instalado no muestra temperatura, pero sí todo lo demás.

### Uso del disco
<!-- capability: machine-stats; requirement: the-disk-use-is-the-main-disk-s-with-every-local-disk-listed -->

Cada lectura trae los discos locales de la máquina con su punto de montaje, su tamaño, lo usado y lo libre. El disco principal es `/` en Linux y el volumen de datos (`/System/Volumes/Data`) en un Mac, o `/` si no lo tiene. El uso se cuenta como lo cuenta `df`, sobre lo usado más lo libre, así que el espacio reservado no cuenta: un disco de 100 GB con 60 GB usados y 35 GB libres está al 63 %.

En Linux salen el principal y cada sistema de ficheros de un dispositivo, una vez por dispositivo y sin los de tipo loop (los de los snaps): con `/` en un disco, `/mnt/data` en otro, `/run` en memoria y un snap, salen `/` y `/mnt/data`. Un contenedor cuyo `/` es un dataset de ZFS también tiene `/` como principal. En un Mac salen el volumen de datos y los de `/Volumes`, como un disco USB, sin los volúmenes internos del sistema. Las unidades de red no se leen ni se consultan.

### Lo que falta se omite solo
<!-- capability: machine-stats; requirement: a-value-the-machine-cannot-give-is-left-out-alone -->

Si una máquina no puede dar un valor (la CPU, la memoria, la temperatura, los núcleos, los procesos o los discos), ese valor no sale y los demás sí. Un contenedor sin sensores de CPU, por ejemplo, muestra su CPU, su memoria, sus núcleos, sus procesos y sus discos, sin temperatura; una máquina cuyo `df` no da nada lo muestra todo menos los discos.

Si una lectura falla entera o tarda más de la cuenta, se sigue viendo la anterior y la máquina sigue funcionando en el panel como siempre. Si pasan 30 segundos sin ninguna lectura buena, o dos intervalos si eso es más, la carga deja de verse hasta que vuelva a leerse. Con lecturas cada 60 segundos, un fallo suelto no la oculta: deja de verse si también falla la lectura de dos minutos después de la última buena.

### La línea bajo cada máquina
<!-- capability: machine-stats; requirement: the-list-shows-a-machine-s-load-under-its-name -->

En el bloque «Máquinas», la línea pequeña bajo el nombre de cada máquina conectada con lectura enseña los valores que se conocen y que se han elegido mostrar, en este orden y redondeados: «CPU 23 % · Mem 61 % · 54 °C · Disco 72 %», donde «Disco» es el uso del disco principal. Si falta alguno, la línea sale sin él, como «CPU 12 % · Mem 70 % · Disco 40 %» en un Mac sin `macmon`; con «CPU» desmarcada, «Mem 61 % · 54 °C · Disco 72 %».

Cuando la lista enseña una sola máquina, sin su nombre, los valores salen bajo el título «Espacios». Una máquina «sin conexión», o que aún no tiene lectura, no muestra valores de carga: su línea se queda con el estado.

### Valores altos resaltados
<!-- capability: machine-stats; requirement: high-values-are-set-apart -->

Un uso de CPU, de memoria o de disco por encima del 90 % y una temperatura por encima de 80 °C salen en el color de aviso y en negrita, en la línea y en su detalle. La negrita hace que el aviso no dependa solo del color. Una máquina al 95 % de CPU, 40 % de memoria y 85 °C resalta «CPU 95 %» y «85 °C», y deja «Mem 40 %» como siempre. Con el disco principal al 95 % y `/mnt/data` al 50 %, se resaltan «Disco 95 %» y la fila del disco principal en el detalle, y la de `/mnt/data` sale como siempre. Justo en el umbral (90 % de memoria o de disco, 80 °C) no se resalta nada.

### El detalle de la carga
<!-- capability: machine-stats; requirement: the-load-line-s-detail -->

Si dejas el ratón 0,2 segundos sobre la línea de carga de una máquina, al lado sale su detalle:

- Los 5 procesos que más CPU usan, cada uno con su nombre y su porcentaje.
- Los 5 procesos que más memoria usan, cada uno con su nombre y su tamaño en GB, con un decimal («postgres 1,3 GB»).
- La memoria usada sobre la total, como «9,8 GB usados de 16,0 GB» en una máquina de 16 GB con 6,2 GB disponibles. Se cuenta igual que el «Mem %» de la línea, así que las dos cifras cuadran.
- El número de núcleos, como «8 núcleos».
- Cada disco, el principal primero y luego por punto de montaje, con lo usado sobre el total y su uso: «/ 45,0 GB usados de 78,2 GB · 61 %», «/mnt/data 120,0 GB usados de 931,5 GB · 14 %».

Justo después de conectarse la máquina aún no se conoce la CPU de sus procesos, así que el detalle sale sin esa lista y con todo lo demás. Lo que la máquina no da tampoco sale: si su lectura no trae la memoria disponible, el detalle muestra los núcleos sin la frase de la memoria. Lo que se ha ocultado en Ajustes tampoco: sin «CPU» se van su lista y los núcleos, y sin «Memoria», su lista y su frase.

### El detalle se mantiene al día
<!-- capability: machine-stats; requirement: the-load-line-s-detail-stays-current -->

Mientras el detalle está abierto, se actualiza con cada lectura nueva sin que muevas el ratón: si `node` pasa del 13 % al 40 %, el detalle lo enseña. Si la máquina se queda «sin conexión», o su carga deja de verse, el detalle se cierra.

### Con un toque en el móvil
<!-- capability: machine-stats; requirement: a-tap-on-the-load-line-shows-its-detail-on-a-touch-screen -->

En una pantalla táctil, un toque en la línea de carga de una máquina abre el mismo detalle a su lado, sin abrir nada más. El siguiente toque, en cualquier sitio, lo cierra.

## Bloque «Máquinas»

### Las máquinas, al pie de la lista
<!-- capability: machine-head; requirement: the-machines-sit-in-a-block-at-the-foot-of-the-list -->

Al pie de la lista lateral, debajo de los espacios, está el bloque «Máquinas», con una fila por máquina, en su orden. Sigue ahí a la vista tanto si los espacios no caben y se desplazan como si son pocos y sobra sitio; debajo solo va, como mucho, la versión del servidor central.

Su título lo pliega y lo despliega; empieza desplegado y cada dispositivo recuerda cómo lo dejaste. Plegado, dice cuántas máquinas están conectadas: «3 conectadas», o «2 de 3 conectadas» si falta alguna. Con una sola máquina, el bloque sale únicamente mientras no está conectada.

### Cinco máquinas a la vista como mucho
<!-- capability: machine-head; requirement: the-block-shows-five-machines-at-most -->

Desplegado, el bloque «Máquinas» crece hacia arriba para enseñar sus máquinas, hasta cinco a la vez. Si hay más, sus filas se desplazan dentro del bloque, bajo el título, sin mover la lista de espacios.

Cuando la lista lateral es demasiado baja para las cinco, como en un móvil tumbado, el bloque enseña menos, siempre al menos una entera, y se desplaza hasta las demás, para que los espacios conserven su sitio. En una ventana de hasta 400 px de alto tampoco sale la versión del servidor central.

### La fila de cada máquina
<!-- capability: machine-head; requirement: a-machine-s-row-holds-its-name-its-line-and-its-menu -->

Cada máquina ocupa una fila del bloque «Máquinas»: el punto de su estado, su nombre, su línea debajo y un solo botón, «⋯», que abre su menú. La fila no dice cuántos espacios tiene la máquina. Un nombre que no cabe se corta con «…».

El menú «⋯» sigue teniendo «Nuevo espacio», que abre el diálogo solo con las carpetas de esa máquina.

### La línea con el estado de la máquina
<!-- capability: machine-head; requirement: the-line-under-the-name-tells-the-machine-s-state -->

Bajo el nombre de cada máquina del bloque sale, en pequeño, cómo está:

| Estado | Línea |
|---|---|
| Conectada, con lectura de carga | Los valores, como «CPU 23 % · Mem 61 %» |
| Conectada, sin lectura o con todos los valores ocultos | «conectada» |
| Conectándose | «conectando…» |
| Sin conexión | «sin conexión» y, desde el primer minuto, cuánto hace: «sin conexión hace 3 min» |

La línea no lleva el número de espacios.

### El error de una máquina sin conexión
<!-- capability: machine-head; requirement: an-offline-machine-s-error-shows-from-its-line -->

Cuando una máquina «sin conexión» tiene un error, la palabra sale subrayada con puntos. Con el ratón encima enseña el error, como «ssh: connect timed out»; en el móvil, un toque lo muestra en un aviso con el nombre de la máquina delante.

### Una sola máquina
<!-- capability: machine-head; requirement: the-single-machine-view-keeps-its-title -->

Con una sola máquina, y conectada, la lista no lleva el bloque «Máquinas». Su «⋯» va en la fila del título «Espacios», después de los otros dos botones, y la línea de debajo del título lleva solo los valores de carga, como «CPU 23 %», o nada si no hay lectura.

### El botón «⋯» conserva sus toques
<!-- capability: machine-head; requirement: the-line-of-a-machine-s-row-takes-no-tap-from-its-menu-button -->

La línea que va bajo el nombre de una máquina no le quita ningún toque al «⋯» de su fila, en todo el botón: un toque en su borde de abajo abre el menú de la máquina, no el detalle de la carga.

## Diálogo de «Nuevo espacio»

### Las otras formas de abrir, bajo el buscador
<!-- capability: new-space-dialog; requirement: the-other-ways-to-open-sit-in-one-row-under-the-search -->

Tras el selector del agente y «Saltarse los permisos», la primera pantalla de «Nuevo espacio» y de «Nuevo agente» tiene el buscador y, debajo, una fila con tres botones para abrir sin elegir una carpeta de la lista. «Otra carpeta» recorre una máquina para abrir una carpeta que no está en la lista o crear una nueva; «Temporal» abre en una carpeta para usar y tirar, que se borra al cerrar el espacio o el agente; «Vacío» abre un espacio sin carpeta. En «Nuevo agente», en lugar de «Vacío» está «Terminal», que abre un terminal con solo un shell. Debajo, la lista solo tiene carpetas. Un lector de pantalla lee los botones con su nombre completo: «Otra carpeta», «Carpeta temporal» y «Espacio vacío» o «Terminal». En un móvil estrecho, los tres caben en una línea.

### Las carpetas se gestionan desde la cabecera
<!-- capability: new-space-dialog; requirement: the-folder-settings-open-from-the-dialog-s-header -->

Un engranaje en la cabecera del diálogo, «Gestionar carpetas», lo cierra y abre Ajustes › Carpetas en la misma máquina, para añadir carpetas, cambiarles el nombre o elegir si ofrecen sus subcarpetas. Cuando el diálogo ofrece varias máquinas, abre los ajustes en la del agente o terminal abierto o, sin ninguno abierto, en la primera conectada, y allí se puede elegir otra.

### El agente y los permisos, lo primero
<!-- capability: new-space-dialog; requirement: the-launch-choices-come-before-what-launches-with-one-tap -->

En la primera pantalla de «Nuevo espacio» y de «Nuevo agente», y en el paso que pregunta dónde arranca el agente en un repo, casi todo se abre con un toque. Por eso el selector del agente y «Saltarse los permisos» van lo primero, justo debajo del título, y se eligen antes de tocar nada que lance. El agente elegido en la primera pantalla sigue elegido en el paso del repo. En una máquina cuyo «Comando al abrir» no arranca ningún agente, como `nvim`, en ese sitio solo está «Saltarse los permisos».

La primera pantalla no tiene pie: termina con la lista de carpetas. El del paso del repo solo tiene «Atrás». Los pasos que lanzan con un botón, como «Otra carpeta» con «Abrir esta», llevan el selector y «Saltarse los permisos» en su pie, antes de ese botón.

### Las carpetas de todas las máquinas
<!-- capability: new-space-dialog; requirement: nuevo-espacio-offers-the-folders-of-every-connected-machine -->

«Nuevo espacio», abierto desde la cabecera de la lista, desde la lista vacía o desde «Acciones», ofrece las carpetas añadidas de todas las máquinas conectadas, con un solo buscador para todas. Una carpeta que está con el mismo nombre en varias máquinas sale una sola vez, aunque cada una la guarde en un sitio distinto: si «shop» está dentro de «projects» en una y añadida suelta en otra, hay un solo «shop», bajo «projects». Dos carpetas con el mismo nombre en la misma máquina sí tienen cada una su fila.

Con varias máquinas, cada carpeta, también la que tiene subcarpetas, lleva una etiqueta con el nombre de la suya o, si está en varias, con cuántas son: «2 máquinas». Solo cuentan las que aún la tienen en su disco: si «shop» está añadida en «linux-box» y en «mac», pero ya no está en el disco de «mac», su etiqueta dice «linux-box», que es donde se abre.

Las carpetas de una máquina sin conexión no salen. «Nuevo agente» ofrece solo las de la máquina de su espacio, sin etiqueta.

### Una carpeta que está en varias máquinas
<!-- capability: new-space-dialog; requirement: a-folder-of-several-machines-asks-in-which -->

Una carpeta que está en una sola máquina se abre en ella sin preguntar. Si está en varias, al elegirla sale el paso «¿En qué máquina?», solo con las que la tienen y con la ruta de la carpeta en cada una. Al elegir una, la carpeta se abre allí o, si es un repositorio de git, sale el paso que pregunta dónde arranca el agente. Una máquina en cuyo disco ya no está la carpeta no se ofrece para abrirla; si solo queda otra, se abre en esa sin preguntar.

El «＋» y el «⋯» de una carpeta que comparten varias máquinas preguntan igual. Así, al quitar «dotfiles» de la lista en una de sus dos máquinas, sigue saliendo con la etiqueta de la otra. Al volver atrás desde el paso, la lista sale con lo que hubieras escrito en el buscador.

### El paso «¿En qué máquina?»
<!-- capability: new-space-dialog; requirement: the-machine-is-asked-when-no-folder-gives-it -->

Con varias máquinas en el diálogo, «Otra carpeta», «Temporal» y «Vacío» no dicen en cuál abrir, así que primero sale un paso, «¿En qué máquina?», con la lista de ellas. Al elegir una, todo sigue como si fuera la única: «Temporal», por ejemplo, abre el espacio en una carpeta temporal de esa máquina con el agente elegido en el diálogo.

«Atrás», Escape, tocar fuera o el botón atrás del móvil vuelven a la lista de carpetas con lo que hubieras escrito en el buscador. Con una sola máquina conectada, el paso no sale.

### Enter en el buscador no elige máquina por ti
<!-- capability: new-space-dialog; requirement: the-search-never-picks-a-machine-by-itself -->

Enter en el buscador hace lo mismo que elegir la carpeta que se llama como lo escrito, o la única que queda en la lista. Si esa carpeta está en varias máquinas, no se abre todavía: sale el paso «¿En qué máquina?» para que elijas.

Mientras faltan por llegar las carpetas de alguna máquina, Enter tampoco abre nada, porque esa máquina podría tener otra con el mismo nombre, y si iba a abrir una lo avisa: «Faltan carpetas por cargar: elige una de la lista o espera». Tocar la fila de una carpeta la abre sin esperar.

### Una máquina que no contesta no bloquea el diálogo
<!-- capability: new-space-dialog; requirement: a-machine-that-does-not-answer-does-not-hold-the-dialog -->

Con varias máquinas, las carpetas de cada una salen en cuanto llegan: se puede elegir una de las que ya están mientras una línea dice que se están cargando más. Si las de una máquina no se pueden leer, el diálogo sigue abierto con las demás y lo dice: «No se han podido leer las carpetas de mac.».

### Sin ninguna carpeta
<!-- capability: new-space-dialog; requirement: a-dialog-with-no-folder-says-so -->

Si no has escrito nada en el buscador y ninguna máquina del diálogo tiene carpetas, la primera pantalla sigue ahí, con la fila de «Otra carpeta», «Temporal» y «Vacío». Cuando ofrece varias máquinas, dice «Ninguna máquina conectada tiene carpetas.».

### Un solo selector de agente para varias máquinas
<!-- capability: new-space-dialog; requirement: one-agent-selector-serves-several-machines -->

En un diálogo con varias máquinas, el selector del agente sale si el «Comando al abrir» de alguna de ellas arranca un agente. El agente elegido se lanza en esas máquinas; las demás ejecutan su comando tal cual. Con `claude` en una y `nvim` en otra, elegir Antigravity lanza Antigravity en la primera y `nvim` en la segunda.

Mientras no elijas uno, propone el agente de la máquina de lo que tengas abierto o, si no, el de la primera que arranca uno.

### Quitar una carpeta de la lista desde el diálogo
<!-- capability: new-space-dialog; requirement: an-added-folder-can-be-taken-out-of-the-list-from-the-dialog -->

Cada carpeta añadida lleva un botón «⋯»: una carpeta con subcarpetas, en su cabecera, junto al ＋; una carpeta suelta, en su fila, también si ya no está en el disco. El «⋯» abre un paso con «Quitar de la lista», que la quita de las carpetas de esa máquina en todos los dispositivos, igual que en Ajustes › Carpetas, sin borrar nada del disco. Las subcarpetas de un grupo no tienen «⋯», porque no son carpetas añadidas.

#### Cómo se vuelve

Al quitarla, el diálogo vuelve a la lista sin esa carpeta y con lo que hubieras escrito en el buscador. «Atrás», Escape, tocar fuera, arrastrar el paso hacia abajo o el botón atrás del móvil también vuelven a la lista sin quitar nada; una segunda pulsación del botón atrás ya cierra el diálogo. Si quitas la última carpeta, el diálogo sigue abierto, con la fila de botones y el aviso de que la máquina no tiene carpetas.

#### Sin conexión

Si el panel no tiene conexión con el servidor central, «Quitar de la lista» avisa con un error y la carpeta se queda en la lista y en los ajustes.

### Abrir una carpeta que no está en la lista
<!-- capability: new-space-dialog; requirement: abrir-esta-adds-the-folder-shown-and-opens-it -->

«Otra carpeta» enseña el explorador de la máquina, empezando en la carpeta personal, y su botón «Abrir esta» usa la carpeta que se está viendo tal como está en el disco. Si no estaba entre las carpetas de la máquina, pasa a estarlo con su propio nombre, en todos los dispositivos, igual que si se hubiera añadido en Ajustes › Carpetas; una carpeta oculta entra sin el punto del principio, así que `~/.claude` se llama «claude». Después se abre como si se hubiera elegido de la lista: en un espacio nuevo, en un agente nuevo del espacio si se llegó desde «Nuevo agente», y, si es un repo de git, preguntando antes dónde arranca Claude.

Una ruta escrita a mano y todavía sin abrir se abre primero, y con un fichero elegido en la vista previa se usa su carpeta, no el fichero.

### Las carpetas que ya están se abren sin tocar la lista
<!-- capability: new-space-dialog; requirement: a-folder-already-of-the-machine-opens-without-changing-the-list -->

«Abrir esta» sobre una carpeta que ya es una de las sueltas de la máquina, o que está dentro de una carpeta con subcarpetas (y la lista la ofrece, es decir, no es oculta), la abre como lo haría la lista y deja las carpetas de la máquina como estaban. Sobre la carpeta de un grupo, como `~/proyectos` cuando «proyectos» se añadió con sus subcarpetas, no abre nada: el diálogo vuelve a la lista, que enseña ese grupo para elegir una de sus carpetas.

### Añadir una carpeta con sus subcarpetas
<!-- capability: new-space-dialog; requirement: abrir-esta-with-subfolders-only-adds-the-folder -->

Con «Incluir todas sus subcarpetas» marcado, «Abrir esta» añade la carpeta que se está viendo como carpeta con subcarpetas y no abre ningún espacio ni agente: el diálogo vuelve a la lista, donde aparece como grupo con las carpetas que tiene dentro, por ejemplo «clients» con «acme» y «globex». Si ya estaba añadida así, solo vuelve a la lista. La casilla no sale en una carpeta que está dentro de otra con subcarpetas, porque ya es una de ellas.

### Cuándo no se puede añadir
<!-- capability: new-space-dialog; requirement: a-folder-that-cannot-be-added-is-refused-with-a-reason -->

«Abrir esta» no añade ni abre nada, y un aviso dice por qué, cuando el nombre de la carpeta ya lo tiene otra carpeta de la máquina (por ejemplo, otra «shop» en otra ruta), cuando el nombre pasa de 100 caracteres, cuando la máquina ya tiene el máximo de carpetas, cuando la carpeta ya no está en el disco o cuando es la raíz `/`. El diálogo se queda en «Otra carpeta», en la misma carpeta. Para añadir una carpeta con un nombre que ya está cogido, Ajustes › Carpetas deja elegir otro.

### Crear una carpeta nueva desde el explorador
<!-- capability: new-space-dialog; requirement: nueva-aqui-makes-a-new-folder-inside-the-one-shown -->

«Nueva aquí…», en «Otra carpeta», pide el nombre de una carpeta nueva dentro de la que se está viendo; «Crear y abrir» la crea, abre un espacio en ella y la deja entre las carpetas de la máquina, como hacía antes «Nueva carpeta». «Atrás» en ese paso vuelve a «Otra carpeta» en la misma carpeta, no a la lista.

### Una carpeta con su espacio abierto se abre en un agente nuevo
<!-- capability: new-space-dialog; requirement: a-folder-whose-space-is-open-opens-in-a-new-window-of-that-space -->

Cada carpeta tiene un único espacio, que se llama como ella. Si al abrir una carpeta desde «Nuevo espacio» la máquina ya tiene abierto un espacio con ese nombre, no se crea otro: se abre un agente nuevo en ese espacio, en la carpeta y con el comando de la máquina (Claude), y el panel muestra ese agente. Así, elegir «shop» con el espacio «shop» abierto deja ese espacio con un agente más, otro Claude. Pasa igual al elegir la carpeta de la lista (en un repo de git, cuando Claude arranca en la propia carpeta), con «Abrir esta» y con «Nueva aquí…» sobre un nombre cuyo espacio ya está abierto. Si no hay ningún espacio con ese nombre, se crea como siempre.

### Abrir una carpeta con cualquier nombre
<!-- capability: new-space-dialog; requirement: opening-a-space-never-runs-the-folder-s-name -->

Un espacio abierto en una carpeta, desde «Nuevo espacio» o con los atajos del kit en tmux, arranca en esa carpeta y toma su nombre como texto: ninguna parte de la ruta se ejecuta. Al abrir una carpeta llamada `x#(touch marca)y` se abre un espacio con ese nombre, y no se crea ningún fichero `marca`. Lo mismo vale para los nombres con comillas, con `$` o acabados en `;`.

- Una carpeta cuyo nombre acaba en espacios no se confunde con la que se llama igual sin ellos: con el espacio de `end` abierto, elegir la que acaba en espacios abre un espacio nuevo en ella y deja el otro como estaba. El atajo del kit distingue igual una que acaba en un salto de línea.
- Una subcarpeta con un tabulador en el nombre se abre en su propia carpeta, y el nombre del espacio lleva un guion en su lugar: `a-b`.
- Un atajo propio de tu `tmux.conf` que pasa la carpeta al kit, como hacían los kits anteriores, sigue funcionando.

## Carpetas temporales

### Dónde viven las carpetas temporales
<!-- capability: temp-folders; requirement: a-temporary-folder-lives-in-twb-s-own-folder-of-the-machine-s-temp-dir -->

Cada carpeta para usar y tirar, la de «Temporal» en «Nuevo espacio» o la de una tarea en una carpeta temporal, es una carpeta nueva dentro de una carpeta propia de twb en la carpeta temporal de la máquina (`$TMPDIR`, o `/tmp` si no está definida), en la que solo puede entrar el usuario de la máquina. Por ejemplo, «Temporal» en una máquina con `/tmp` abre un espacio `tmp-xxxx` en una carpeta nueva `/tmp/twb-tmp/xxxx`.

Si esa carpeta propia de twb es un enlace simbólico o pertenece a otro usuario, el servidor central no crea la carpeta temporal ni abre ningún espacio, y el panel dice que no ha podido crearla y por qué.

### Cuándo se borra una carpeta temporal
<!-- capability: temp-folders; requirement: a-temporary-folder-is-removed-once-nothing-uses-it -->

El servidor central borra una carpeta temporal en cuanto no queda abierto ningún agente ni terminal marcado con ella ni ningún panel dentro de ella: al cerrar el agente de una tarea en `/tmp/twb-tmp/k3f9`, esa carpeta desaparece. Al volver a conectarse con una máquina, borra también las carpetas temporales que no usa ningún agente ni terminal y tienen más de 2 minutos. Nunca borra una carpeta que no haya creado él como temporal.

Las carpetas temporales de versiones anteriores, creadas directamente en la carpeta temporal de la máquina como `twb-tmp-xxxx`, se borran igual: al cerrar un agente abierto antes de actualizar en `/tmp/twb-tmp-k3f9`, esa carpeta también se borra.

### Claude Code no pregunta si te fías de una carpeta temporal
<!-- capability: temp-folders; requirement: claude-code-does-not-ask-to-trust-a-temporary-folder -->

Claude Code arranca en una carpeta temporal, desde una tarea o desde «Temporal», sin preguntar si te fías de la carpeta, y empieza directamente con el prompt de la tarea. Para eso, el servidor central marca como de confianza la carpeta de twb que guarda las carpetas temporales en el fichero de la cuenta de Claude Code de la máquina, el de la carpeta de Claude Code que usa su servidor de tmux. Ninguna otra carpeta pasa a ser de confianza: en una carpeta añadida, como «shop», donde Claude Code no ha corrido nunca, sigue preguntando como siempre.

#### Sin pisar el fichero de la cuenta

El servidor central conserva todo lo demás que guarda ese fichero, también lo que escribe en ese momento otro Claude Code en marcha: si no puede conservarlo, deja el fichero como estaba y marca la confianza en un lanzamiento posterior. Si a la vez se está cambiando la cuenta de Claude Code de la máquina desde el panel, la confianza se marca después de que el cambio escriba el fichero, que se queda con la cuenta nueva y con la confianza.

### Antigravity no pregunta si te fías de una carpeta temporal
<!-- capability: temp-folders; requirement: antigravity-does-not-ask-to-trust-a-temporary-folder -->

Antigravity también arranca en una carpeta temporal, desde una tarea o desde «Temporal» con Antigravity elegido, sin preguntar si te fías de la carpeta, y empieza con el prompt de la tarea. La confianza vale solo para esa sesión de `agy`: el servidor central no escribe la carpeta en el fichero de ajustes de Antigravity, que se queda como estaba.

### Copilot CLI no pregunta si te fías de una carpeta temporal
<!-- capability: temp-folders; requirement: copilot-cli-does-not-ask-to-trust-a-temporary-folder -->

Copilot CLI también arranca en una carpeta temporal, desde una tarea o desde «Temporal», sin preguntar si te fías de la carpeta, y empieza con el prompt de la tarea. Ninguna otra carpeta pasa a ser de confianza: en una carpeta añadida, como «shop», donde Copilot CLI no ha corrido nunca, sigue preguntando si no te saltas los permisos.

### Los ajustes de Copilot CLI se conservan
<!-- capability: temp-folders; requirement: the-hub-changes-nothing-else-of-copilot-cli-s-settings -->

Para que Copilot CLI se fíe de las carpetas temporales, el servidor central añade la carpeta de twb que las guarda a las carpetas de confianza de los ajustes de Copilot CLI en la máquina. Todo lo demás del fichero se queda como estaba: sus comentarios, las carpetas en las que ya confiabas y los otros ajustes. Si no puede leerlo o cambiarlo, por ejemplo porque quedó mal escrito al editarlo a mano, no lo toca, deja el motivo en su log y lanza igualmente: Copilot CLI arranca y pregunta.

## Carpeta del panel

### Un panel con Claude Code toma la carpeta de Claude
<!-- capability: pane-folder; requirement: a-pane-running-claude-code-takes-claude-s-folder -->

Mientras Claude Code trabaja en un panel, el panel toma como carpeta de ese panel la carpeta en la que trabaja Claude, no la que informa tmux. Así, cuando Claude entra en un worktree, el agente muestra en pocos segundos el nombre del worktree en vez de la rama de la carpeta principal (por ejemplo, «main»), y sus detalles, sus cambios de OpenSpec activos y las rutas relativas que abres desde el terminal siguen a esa carpeta. Funciona igual si Claude se lanzó desde un shell sin control de trabajos, como `zsh -c 'claude; exec zsh'`, que es como lo suelen arrancar los scripts y otros agentes: ahí tmux solo ve la carpeta del shell, que nunca se mueve. Los subagentes de Claude no cuentan: aunque uno trabaje en un worktree propio, el agente sigue mostrando la carpeta de la sesión principal. Necesita el kit de la máquina al día, que llega con «Actualizar».

### La carpeta de Claude dura hasta que termina su sesión
<!-- capability: pane-folder; requirement: claude-s-folder-holds-until-claude-s-session-ends -->

Cuando la sesión de Claude Code termina y el shell recupera el panel, la carpeta vuelve a ser la que informa tmux, con su rama y sus cambios. Si Claude se cierra sin terminar su sesión (porque se mató el proceso o se cayó), se conserva su última carpeta hasta que recargas el agente con «Recargar agente»: la recarga la olvida, y desde entonces se muestra la carpeta del Claude Code que reanuda, o la del shell mientras no haya ninguno.

### Un panel sin la carpeta de Claude conserva la de tmux
<!-- capability: pane-folder; requirement: a-pane-without-claude-s-folder-keeps-tmux-s -->

Un panel sin Claude Code, como un shell normal, sigue mostrando la carpeta que informa tmux, igual que antes. Lo mismo pasa en una máquina cuyo kit todavía no publica la carpeta de Claude: hasta que se actualice, el panel usa la carpeta de tmux también para los paneles con Claude Code.

## Columnas laterales

### Arrastrar el borde cambia el ancho de la columna
<!-- capability: side-columns; requirement: dragging-a-side-column-s-inner-edge-changes-its-width -->

En una pantalla ancha, la lista de la izquierda tiene un borde arrastrable a su derecha, y los scratchpads de la derecha, a su izquierda. Al arrastrarlo con el ratón, la columna cambia de ancho mientras se mueve el puntero, de 240 a 600 px, y la zona del centro gana o pierde lo mismo. Sin tocar nada, la lista mide 340 px y los scratchpads 320 px. En el móvil y en pantallas estrechas no hay borde: los cajones mantienen su ancho.

### La zona del centro conserva un ancho mínimo
<!-- capability: side-columns; requirement: the-window-in-the-middle-keeps-a-minimum-width -->

La zona del centro, donde está el agente o terminal abierto, nunca baja de 240 px por culpa de las columnas laterales. Un arrastre se detiene donde la estrecharía más; por ejemplo, en una pantalla de 1000 px con los scratchpads a 320, la lista llega como mucho a 440. Si la ventana del navegador se hace más pequeña, las columnas ceden ancho antes que el centro, y recuperan el suyo cuando vuelve a crecer.

### Arrastrar casi hasta el final pliega la columna
<!-- capability: side-columns; requirement: dragging-below-half-the-minimum-folds-the-column -->

Si el borde se arrastra tanto que la columna se quedaría por debajo de 120 px, la columna se pliega en su tira estrecha, igual que con ⌘B (la lista) o ⌘. (los scratchpads). Entre 120 y 240 px se queda en 240, sin plegarse. Al revés, arrastrar hacia fuera el borde de la tira más allá de 120 px despliega la columna, al ancho al que llegue el puntero y nunca por debajo de 240.

### Cada dispositivo guarda sus anchos
<!-- capability: side-columns; requirement: the-width-is-kept-on-each-device -->

El ancho de cada columna se guarda en el dispositivo en el que se cambió y sigue igual al recargar el panel; otro ordenador conserva los suyos, o los de siempre si nunca se tocaron. Plegar y desplegar una columna, con su botón o con el atajo, no pierde su ancho: al desplegarla vuelve con el que tenía.

### Doble clic en el borde vuelve al ancho de siempre
<!-- capability: side-columns; requirement: a-double-click-on-the-edge-restores-the-default-width -->

Un doble clic en el borde de una columna la devuelve a su ancho de siempre (340 px la lista, 320 px los scratchpads) sin tocar la otra. Si la columna estaba plegada, el doble clic en el borde de su tira la despliega a ese ancho.

### El borde se maneja con el teclado
<!-- capability: side-columns; requirement: the-edge-works-with-the-keyboard -->

Cada borde se alcanza con Tab y un lector de pantalla lo anuncia como separador, «Ancho de la lista» o «Ancho de los scratchpads», con su ancho, su mínimo y su máximo; con la columna plegada, la anuncia como plegada y dice el ancho al que se desplegará. Con el borde enfocado, las flechas ensanchan o estrechan la columna de 16 en 16 px hacia donde apuntan (la flecha derecha ensancha la lista; la izquierda, los scratchpads), sin bajar de 240 ni pasar de 600 y sin plegarla. Con la columna plegada, las flechas no hacen nada.

### El terminal se ajusta al soltar
<!-- capability: side-columns; requirement: the-terminal-fits-itself-once-the-drag-ends -->

Mientras se arrastra el borde de una columna, el terminal del agente abierto conserva su tamaño y se ajusta al espacio nuevo una sola vez, al soltar. Así la sesión de tmux cambia de tamaño una vez por arrastre, aunque el arrastre sea lento y con pausas.

## Barras de scroll

### Las barras de scroll siguen el tema en el ordenador
<!-- capability: panel-scrollbars; requirement: scrollbars-follow-the-theme-on-a-computer -->

En un dispositivo con ratón, las zonas del panel que se desplazan (la lista, los scratchpads, los ajustes…) muestran una barra de scroll fina, con el pulgar en los colores del tema claro u oscuro sobre un fondo transparente, en Chrome, Firefox y Safari. El pulgar se marca más con el puntero sobre la zona, y aún más con el puntero sobre el propio pulgar en Chrome y Safari. Al cambiar de tema en los ajustes, las barras cambian de color al momento.

### Lo que conserva su barra
<!-- capability: panel-scrollbars; requirement: areas-outside-the-themed-scrollbars-keep-theirs -->

En el móvil y las pantallas táctiles, el panel deja la barra del propio sistema, que se oculta sola al dejar de desplazarse. Las tiras que se desplazan de lado sin barra visible, como la franja de límites en el móvil, siguen sin mostrarla, y el terminal mantiene la barra que dibuja él mismo.

## Pintado del terminal

### El terminal se pinta con la tarjeta gráfica
<!-- capability: terminal-renderer; requirement: the-terminal-paints-with-webgl-when-the-browser-allows-it -->

Al abrir un agente o un terminal, la pantalla del terminal se pinta con WebGL, es decir, con la tarjeta gráfica, siempre que el navegador lo permita (WebGL2), en el ordenador y en el móvil. Así una salida larga, como una conversación de Claude Code, un historial de commits o una compilación, se desplaza y se escribe con fluidez. Si el navegador no tiene WebGL2, porque está desactivado o el equipo no lo admite, el terminal funciona igual con el pintado de siempre del navegador, sin ningún aviso de error.

### Si el navegador quita la tarjeta gráfica, el terminal sigue
<!-- capability: terminal-renderer; requirement: a-lost-webgl-context-falls-back-to-the-dom-and-recovers -->

A veces el navegador le quita al terminal la tarjeta gráfica y no se la devuelve, por ejemplo en el móvil cuando la pestaña pasa a segundo plano. El terminal sigue entonces con el pintado de siempre, con la misma pantalla y recibiendo lo que escribes, y vuelve a probar la tarjeta gráfica en cuanto la página está delante: enseguida si ya lo estaba, o al volver a ella. Si al reintentarlo no puede, se queda con el pintado de siempre, sin avisos.

Solo tres pérdidas seguidas, con menos de un minuto de tarjeta gráfica entre una y otra, dejan el terminal con el pintado de siempre hasta que recargas la página. Un minuto pintando sin perderla vuelve a empezar la cuenta, así que cambiar de app en el móvil las veces que quieras no lo deja ahí.

### Cambiar de espacio no agota la tarjeta gráfica
<!-- capability: terminal-renderer; requirement: changing-spaces-does-not-pile-up-webgl-contexts -->

Al abrir un agente de otro espacio, el terminal que se cierra suelta en ese momento su parte de la tarjeta gráfica. El navegador limita cuántas puede tener a la vez (16 en Chrome), y así puedes pasar de un espacio a otro tantas veces como quieras: el terminal sigue pintándose con la tarjeta gráfica y la consola del navegador no avisa de que hay demasiadas.

### Seleccionar, tocar, el tamaño de letra y el tema siguen igual
<!-- capability: terminal-renderer; requirement: the-terminal-behaves-the-same-under-either-renderer -->

Con la tarjeta gráfica o sin ella, el terminal se usa igual. La selección con el ratón y, en el móvil, la pulsación larga con sus asas y su lupa caen en las celdas que tocas, y lo que se copia es lo seleccionado. Los enlaces y los toques hacen lo mismo que siempre (ver [Terminal](#terminal) y [Toques en el terminal](#toques-en-el-terminal)). Al cambiar el tamaño de letra o el tema, el terminal se vuelve a pintar entero con el tamaño nuevo o los colores del tema, sin restos del dibujo anterior.

Una letra que termina de cargarse cuando el terminal ya ha pintado el texto, como los símbolos que dibuja Claude Code (⏺, ⎿) o la letra del terminal en una red lenta, se ve en cuanto llega, en lugar de quedarse como un símbolo de reserva o una caja.

## Desplegables del panel

### Con ratón, el desplegable abre la lista del panel
<!-- capability: panel-dropdowns; requirement: with-a-mouse-a-drop-down-opens-the-panel-s-own-list -->

En un ordenador con ratón, cada desplegable del panel abre al hacer clic una lista propia, con el mismo estilo que los menús «⋯», en vez de la lista del sistema. La lista marca la opción elegida; elegir otra la cierra y la fija, y un clic fuera la cierra sin cambiar nada. Si el valor del desplegable no está entre sus opciones, el desplegable no muestra ninguna y la lista no marca ninguna.

La máquina de algo ya guardado sí está siempre entre las opciones, aunque se haya quitado del panel: al editar una automatización de una máquina «viejo» que ya no existe, el desplegable enseña «viejo (sin conexión)», la lista la marca y la automatización la conserva hasta que eliges otra.

### Qué desplegables son
<!-- capability: panel-dropdowns; requirement: every-drop-down-of-the-panel-follows-this-capability -->

Funcionan así todos los desplegables del panel: la máquina y la carpeta del formulario de una tarea y de los demás formularios que lanzan en una carpeta, «Rama base», la máquina de Ajustes › Carpetas, la dirección de Ajustes › Máquinas, la tecla de un botón de la barra de teclas, las horas de las automatizaciones, la rama con la que se comparan los cambios y el selector del agente. Un desplegable nuevo funciona igual.

### En pantalla táctil, el desplegable abre una hoja
<!-- capability: panel-dropdowns; requirement: on-a-touch-screen-a-drop-down-opens-a-sheet -->

En un móvil o una tableta, cada desplegable abre una hoja del panel con el nombre del campo como título: sube desde el borde inferior en el móvil y queda centrada en una pantalla ancha. Nunca se abre el selector del sistema. La hoja ofrece las mismas opciones que la lista del ordenador, cada una de al menos 44 px de alto para el dedo y con su dibujo si lo tiene, como la mascota de cada agente. La elegida sale marcada y a la vista, aunque esté en mitad de una lista larga, y un toque en una opción la elige y cierra la hoja.

Al tocar la carpeta en el formulario de una tarea, por ejemplo, sube la hoja «Carpeta» con las carpetas de todas las máquinas conectadas. Con pocas opciones, como dos máquinas, la hoja ocupa solo lo que miden su título y sus opciones.

La hoja es opaca desde que empieza a abrirse: los campos del formulario que tiene detrás no se ven a través de ella en ningún momento, ni mientras sube ni al detenerse, y lo que queda a su alrededor se oscurece. Si el sistema pide reducir el movimiento, aparece directamente en su sitio.

### Las opciones de la hoja se leen de un vistazo
<!-- capability: panel-dropdowns; requirement: the-sheet-s-options-are-easy-to-scan -->

En la hoja, lo que una opción dice además de su nombre, como las máquinas que tienen una carpeta o las tareas en curso de una máquina, sale aparte, a la derecha y en letra más pequeña. Un nombre que no cabe sigue en otra línea, alineada con el principio del nombre, y nunca se corta. Al desplazar una lista con grupos, el nombre del grupo que estás leyendo se queda a la vista encima de sus opciones.

Una máquina sin sitio para más tareas enseña su recuento en el color de aviso, por ejemplo «12/10 en curso», y se puede elegir igual.

### Lo que acompaña al nombre de una opción, a la derecha
<!-- capability: panel-dropdowns; requirement: what-an-option-adds-to-its-name-stands-at-the-right -->

Con ratón, el nombre de cada opción de la lista sale a la izquierda y lo que dice además, como las máquinas que tienen una carpeta o las tareas en curso de una máquina, a la derecha, alineado con el de las demás opciones. En el formulario de una tarea, «shop» y «blog» quedan a la izquierda, y «2 máquinas» y «linux-box» terminan en el mismo punto a la derecha, antes del sitio de la marca de la elegida. Si los dos textos no caben en una fila, ninguno se corta: cada uno sigue en más líneas por su lado. Una opción que solo tiene nombre, como las del selector del agente, no enseña nada a la derecha salvo la marca de la elegida.

El desplegable cerrado los reparte igual, con ratón y en pantalla táctil: «shop» a la izquierda y «2 máquinas» a la derecha, junto a la flecha. Ahí ocupan siempre una sola línea, y un texto largo termina en «…» por su lado, sin tapar el otro ni la flecha.

Una máquina sin sitio para más tareas enseña su recuento, como «12/10 en curso», en el color de aviso, en la lista y en el desplegable cerrado.

### Cerrar la hoja sin elegir
<!-- capability: panel-dropdowns; requirement: the-sheet-closes-without-choosing -->

La hoja se cierra sin cambiar el valor del desplegable con un toque fuera, con el botón atrás del móvil, con Escape o, cuando sube desde abajo, arrastrándola hacia abajo por su parte de arriba. No hace nada más, y lo que hay detrás se queda como estaba: un toque fuera, encima de una carpeta de «Nuevo espacio», no la abre, y el formulario de una tarea conserva su carpeta y su texto. El botón atrás cierra solo la hoja; una segunda pulsación cierra el diálogo.

### Manejar la lista con el teclado
<!-- capability: panel-dropdowns; requirement: the-list-is-operated-with-the-keyboard -->

Un desplegable con el foco abre su lista con Enter, Espacio, Alt+↓ o ↓. Con la lista abierta:

- ↑ y ↓ van a la opción anterior o siguiente que se puede elegir, e Inicio y Fin a la primera y a la última;
- una letra va a la siguiente opción que empieza por ella;
- Enter elige la opción resaltada;
- Escape y Tab cierran la lista sin elegir.

Escape cierra solo la lista, no el diálogo ni la pantalla en la que está: dentro del formulario de una tarea, o junto a la vista previa de un fichero en Ajustes › Carpetas, el formulario y la vista previa siguen abiertos.

### El foco vuelve al desplegable
<!-- capability: panel-dropdowns; requirement: the-focus-goes-back-to-the-drop-down -->

Cuando la lista se cierra, al elegir, con Escape o con un clic fuera, el foco vuelve a su desplegable. Tab cierra la lista sin elegir y pasa el foco al campo siguiente: desde la lista de carpetas del formulario de una tarea, con una carpeta ya elegida, a la máquina.

### Un buscador en las listas largas
<!-- capability: panel-dropdowns; requirement: a-long-list-has-a-search-field -->

La lista de un desplegable con más de 10 opciones empieza con un buscador. Con ratón, el buscador tiene el foco al abrirla; en una pantalla táctil lo recibe al tocarlo, así que la hoja se abre sin que salga el teclado. Lo que escribes deja solo las opciones que lo contienen, sin distinguir acentos ni mayúsculas, y resalta la primera: «camion» encuentra «Camión» y no «camino». En el móvil, las opciones encontradas quedan a la vista encima del teclado. ↑, ↓ y Enter funcionan desde el buscador. Si no queda ninguna opción, la lista lo dice y Enter no elige nada. Una lista de 10 opciones o menos no tiene buscador.

### Los grupos se conservan
<!-- capability: panel-dropdowns; requirement: grouped-options-keep-their-groups -->

En un desplegable con opciones agrupadas, como las carpetas de los formularios de lanzamiento, que salen bajo cada carpeta con subcarpetas, la lista enseña el nombre de cada grupo encima de sus opciones, y ese nombre no se puede elegir. Al buscar, se queda el nombre de cada grupo que aún tiene alguna opción en la lista y desaparecen los demás: con «shop» y «blog» en «proyectos» y «acme» en «clientes», buscar «shop» deja «proyectos» con «shop» debajo y nada de «clientes».

### Opciones que no se pueden elegir
<!-- capability: panel-dropdowns; requirement: options-that-cannot-be-chosen -->

Una opción que no se puede elegir, como el aviso «Elige una carpeta…», sale atenuada en la lista: las flechas y las letras se la saltan, y un clic en ella no hace nada. Con la primera carpeta resaltada, por ejemplo, ↑ no sube al aviso que tiene encima. Un desplegable que no se puede usar mientras carga no se abre.

### La lista no se sale de la pantalla
<!-- capability: panel-dropdowns; requirement: the-list-stays-on-screen -->

Con ratón, la lista se abre debajo de su desplegable, por lo menos igual de ancha, y encima cuando abajo no cabe. Si es más larga que el sitio que tiene, se desplaza dentro de sí misma y mantiene a la vista la opción resaltada. Desplazar la página que tiene debajo o cambiar el tamaño de la ventana la cierra sin elegir. Sale por encima del diálogo o la hoja en la que está su desplegable, sin que sus bordes la corten.

### En el móvil, la lista aguanta el teclado
<!-- capability: panel-dropdowns; requirement: on-a-touch-screen-the-panel-s-list-survives-the-keyboard -->

En una pantalla táctil, la hoja de un desplegable sigue abierta y entera en la pantalla cuando cambia el tamaño de la ventana: al aparecer o esconderse el teclado del móvil y al girarlo, sin que se elija nada. Así, en «Nuevo worktree», con el teclado abierto para escribir el nombre, un toque en el selector del agente esconde el teclado y deja la hoja abierta, lista para elegir.

### La lista sigue a su desplegable
<!-- capability: panel-dropdowns; requirement: the-open-list-stays-beside-its-drop-down -->

Con ratón, si el desplegable cambia de sitio con la lista abierta, sin que nadie desplace nada ni cambie el tamaño de la ventana, la lista se mueve con él y sigue abierta. Pasa, por ejemplo, al abrir el selector del agente en «Nuevo espacio» mientras se cargan las carpetas: cuando llegan y el diálogo crece, la lista sigue pegada al selector. En el móvil, la hoja sigue abierta.

### Cerrar la lista cuesta una sola pulsación
<!-- capability: panel-dropdowns; requirement: closing-the-list-costs-one-press -->

La pulsación fuera que cierra la lista no hace nada más, y la siguiente funciona como cualquier otra, sea cual sea el botón del ratón que la cerró y el tiempo que haya pasado. Tras cerrar la lista con un clic derecho y quitar el menú del navegador, un solo clic en una carpeta la abre, y también llegar a ella con Tab y pulsar Enter una vez.

### La lista forma parte de su diálogo
<!-- capability: panel-dropdowns; requirement: the-list-belongs-to-its-dialog -->

Con ratón, la lista de un desplegable que está en un diálogo forma parte de ese diálogo para un lector de pantalla. Al recorrer «Nuevo espacio» con la lista del selector del agente abierta, la encuentra con los tres agentes por su nombre y el elegido marcado.

En una pantalla táctil, la hoja es un diálogo propio, encima del otro y con el nombre del campo: el lector de pantalla lo anuncia y recorre sus opciones, con la elegida marcada, sin pasar por lo que hay detrás.

## Versión del servidor central

### La rama que ejecuta el servidor central
<!-- capability: hub-version; requirement: the-sidebar-names-the-branch-the-hub-runs -->

Al pie de la lista lateral, bajo la versión y la fecha de su release, el panel dice qué rama ejecuta el servidor central cuando se desplegó desde una rama y no desde una release, como al probar una pull request antes de fusionarla: «rama feature/42-dark-mode». Un servidor central desplegado desde una release, o instalado y actualizado a mano como explica el README, no muestra esa línea. Un nombre que no cabe se corta con «…», y al pasar el ratón por encima se ve entero. En una ventana de hasta 400 px de alto, como la de un móvil tumbado, el pie de la lista no sale; la versión y la rama se siguen viendo en Ajustes.

### El commit que ejecuta el servidor central
<!-- capability: hub-version; requirement: the-hub-tells-which-commit-it-runs -->

La ruta `GET /api/health` responde con el hash completo del commit desde el que se desplegó el servidor central, en `commit`. Así, quien lo despliega, por ejemplo un script, comprueba que ya contesta la versión nueva. Con acceso por contraseña, el commit sale también sin iniciar sesión, pero sin nada sobre las máquinas; con la sesión iniciada, la respuesta trae además el estado de cada una.

En un servidor central instalado o actualizado a mano, como explica el README, `commit` es `null`. También lo es si el registro del despliegue está cortado o no trae ningún commit: el servidor central arranca y funciona como siempre.

## Versión del panel

### El navegador no guarda la página del panel
<!-- capability: panel-build; requirement: browsers-never-keep-the-panel-s-shell -->

El servidor central sirve la página del panel, su service worker y su manifiesto con la orden de no guardarlos nunca, así que ningún navegador puede volver a enseñar una copia vieja al restaurar la pestaña o la app instalada. Lo mismo vale para la página del [diálogo que enseñan otros programas](#diálogo-para-otros-programas). Los ficheros del panel cuyo nombre cambia con su contenido se guardan un año, porque una versión nueva siempre trae nombres nuevos, y el resto (fuentes, iconos) se vuelve a comprobar con el servidor cada vez.

### El panel comprueba que es la versión del servidor
<!-- capability: panel-build; requirement: the-panel-checks-that-it-runs-the-hub-s-build -->

Cada vez que el panel se conecta al servidor central, al abrirse y tras cada reconexión (un reinicio del servidor, por ejemplo después de actualizarlo), pide la página del panel sin pasar por ninguna caché y la compara con la suya. Si el servidor sirve otra versión, el panel se recarga con ella. Si la página no se puede leer, o no dice de qué versión es, como en el servidor de desarrollo, el panel se queda como está.

### La recarga no interrumpe
<!-- capability: panel-build; requirement: the-panel-replaces-another-build-without-interrupting-the-owner -->

Si la versión distinta aparece justo al abrir el panel, se recarga en el acto: aún no has hecho nada en él. Si aparece más tarde, con el panel delante, sigue enseñando lo que estás haciendo y se recarga la próxima vez que pasa a segundo plano, al cambiar de ventana o de pestaña o al salir de la app en el móvil; si ya estaba en segundo plano, se recarga al momento. Si el servidor vuelve a la versión del panel antes de que llegue la recarga, por ejemplo al deshacer un despliegue, la recarga pendiente se descarta.

### La recarga espera a lo que perderías
<!-- capability: panel-build; requirement: the-panel-does-not-reload-over-what-the-owner-would-lose -->

El panel no se recarga mientras tengas algo que una recarga haría perder, y lo hace en cuanto ya no queda nada, con las mismas condiciones de antes:

- un fichero con cambios sin guardar;
- un diálogo o un panel abierto, como «Programar mensaje», Ajustes o el explorador de tareas;
- el cursor en un campo de texto, como una nota de los scratchpads;
- una respuesta o un texto para el agente de una tarea, o una tarea de «Nueva tarea», escritos y sin enviar, aunque hayas cerrado su formulario o estés viendo otro agente;
- un dictado que se está grabando o transcribiendo;
- ficheros subiéndose a un panel, o el selector del 📎 abierto, que en el móvil manda el panel a segundo plano.

El terminal no retiene la recarga: lo que tecleas en él ya ha llegado a la máquina, así que lo que tenías escrito en la caja de Claude Code sigue ahí después de recargar.

### Sin bucles de recargas
<!-- capability: panel-build; requirement: the-panel-never-reloads-in-a-loop -->

El panel no se vuelve a recargar por la misma versión por la que ya se recargó en esa pestaña: si tras recargar el navegador le sigue dando la copia vieja, se queda como está en lugar de recargar sin fin. Una versión distinta sí tiene su propia recarga, tanto una más nueva como una anterior, como cuando el servidor vuelve a la release que tenía después de probar una rama.

## Título de los agentes

### Claude se pone un título con el primer prompt
<!-- capability: window-title; requirement: the-first-prompt-of-a-new-session-asks-claude-to-title-its-window -->

En una máquina con el kit, el primer mensaje de una sesión de Claude Code que empieza dentro de tmux, al arrancar o tras `/clear`, le llega a Claude con una instrucción: antes de nada, ponerse como nombre un resumen de lo que le pides, y después hacer lo que pide el mensaje. El título tiene de 2 a 6 palabras, en el idioma del mensaje, 30 caracteres como mucho y se corta en una palabra entera. Así la lista dice qué hace cada agente sin abrirlo. Solo el primer mensaje lleva la instrucción, y una sesión fuera de tmux no la recibe.

### Una sesión retomada o compactada no cambia de título
<!-- capability: window-title; requirement: a-resumed-or-compacted-session-gets-no-new-title -->

Una sesión retomada con `claude --resume`, o compactada después de su primer mensaje, conserva el título que tenía. Si se compacta antes de recibir ningún mensaje, su primer mensaje la titula igualmente. Un comando suelto como `/model` no cuenta como primer mensaje: la instrucción va con el siguiente que no lo sea. Un comando con texto detrás, como `/review revisa el parser`, sí cuenta.

### Los nombres tuyos y los de las tareas no se tocan
<!-- capability: window-title; requirement: a-name-the-owner-or-a-task-gave-is-never-replaced -->

La instrucción solo se da en un agente sin nombre fijado o con un título que ya era generado. Un nombre que le pusiste tú, a mano o al crearlo, se queda tal cual, igual que el nombre con el que se lanza la tarea de una tarjeta de Trello o de un issue de GitHub, que renombra su propio agente.

### Los agentes que abre el panel también se titulan
<!-- capability: window-title; requirement: a-window-the-panel-names-when-it-opens-it-is-titled-too -->

Los agentes que el panel abre con un nombre elegido por él se titulan con su primer mensaje como cualquier otro: el de una automatización, el de un mensaje programado, el de un worktree, nuevo o que ya existía, y el de una «Carpeta temporal» abierta en un espacio. Por ejemplo, una automatización llamada «Revisión diaria» abre su agente con ese nombre, y Claude lo renombra con un resumen del prompt que lanza. El nombre que escribes en «Nuevo agente» no cambia.

### Renombrar a mano hace tuyo el título
<!-- capability: window-title; requirement: renaming-by-hand-makes-a-generated-title-the-owner-s -->

Si renombras un agente con «Renombrar agente» del panel o con el comando `rename` del kit, el nombre pasa a ser tuyo: una sesión nueva en él ya no lo cambia. Si vacías el nombre, el agente vuelve a su nombre automático y la siguiente sesión nueva le pone título. Un título generado que no has tocado se renueva con cada `/clear`, y sigue siendo generado aunque tmux se guarde y se restaure con tmux-resurrect. Un `tmux rename-window` a pelo no lo hace tuyo.

### Si Claude no renombra, no se insiste
<!-- capability: window-title; requirement: a-missed-rename-is-not-asked-again -->

Si Claude no se cambia el nombre tras la instrucción, conserva el que tenía y esa sesión no vuelve a recibir la instrucción. Un renombrado que falla no impide que Claude haga lo que le pediste.

### Los nombres se conservan tal como se escriben
<!-- capability: window-title; requirement: a-window-s-or-a-space-s-name-is-kept-as-given -->

El nombre que el panel o el kit pone a un agente, a un terminal o a un espacio es exactamente el texto que diste tú, un agente o la carpeta, también con `#`, comillas o un `;` al final: tmux no lo interpreta ni ejecuta nada de él. Si renombras un agente desde el panel como `issue #{42} #(date)`, se llama así. Vale igual para el nombre que el kit toma de la carpeta y para el título que Antigravity da a su conversación.

En tmux pasa lo mismo con los atajos del kit para crear un espacio, para renombrarlo y para renombrar un agente o terminal:

- Aceptar con Intro el nombre que proponen los de renombrar lo deja como estaba, sin ejecutar nada.
- `prefix + ,`, el atajo de tmux para renombrar una ventana, pasa por el kit: el nombre que escribes es tuyo, y una sesión nueva no lo cambia. Al desinstalar el kit, vuelve a ser el de tmux.
- En un tmux anterior a 3.5, un `$` delante de una letra se guarda como `\$`, porque lo escribe así el propio tmux.

### El interruptor de Ajustes › Claude Code
<!-- capability: window-title; requirement: the-panel-can-turn-the-titles-off-for-every-machine -->

Ajustes › Claude Code tiene el interruptor «Título de los agentes a partir del primer prompt», encendido de serie, que apaga los títulos en todas las máquinas del panel. Una máquina cuyo tmux se reinicia vuelve a tenerlos apagados en cuanto el panel la lee de nuevo, sin que hagas nada. Una máquina sin panel los tiene encendidos, y una con un kit anterior a esta función no titula ningún agente hasta que se actualice.

### El panel no muestra un título generado como un nombre fijado
<!-- capability: window-title; requirement: the-panel-does-not-show-a-generated-title-as-a-pinned-name -->

La lista, la cabecera del agente y la cuadrícula muestran un título generado como un nombre que eligió el kit, sin el color de un nombre fijado a mano. «Renombrar agente» se abre con el campo vacío y el título actual de ejemplo, como con un nombre automático.

### Claude renombra sin pedir permiso
<!-- capability: window-title; requirement: the-kit-allows-claude-to-rename-its-window-without-asking -->

El kit deja que Claude ejecute sin pedir permiso solo la orden de renombrar que da la instrucción, `tmux rename-window -t "$TMUX_PANE" '<título>'`, con un título entre comillas simples sin comillas, `;`, barras inversas ni `#`. Cualquier otra orden, también un renombrado seguido de otra orden, pasa por los permisos de Claude Code, salvo que otra regla del kit la permita o la rechace. El kit no añade ninguna regla a los ajustes de Claude Code al instalarse, actualizarse ni desinstalarse.

### Antigravity se pone un título con el primer mensaje
<!-- capability: window-title; requirement: the-first-message-of-a-new-agy-conversation-asks-agy-to-title-its-window -->

En una máquina con el kit, el primer mensaje de una conversación nueva de `agy` dentro de tmux le llega con la misma instrucción que recibe Claude Code, como mensaje del sistema, y en las mismas condiciones: un agente sin un nombre tuyo ni de una tarea, y los títulos encendidos en el panel. El título es un resumen de 2 a 6 palabras y 30 caracteres como mucho, y queda marcado como generado. Una conversación retomada con `agy --conversation <id>` no recibe la instrucción, y un agente que renombraste, como «api», conserva su nombre.

### Si Antigravity no renombra, vale su propio título
<!-- capability: window-title; requirement: agy-s-own-title-stands-in-when-agy-does-not-rename-its-window -->

Si el primer turno de una conversación nueva de `agy` termina y el agente sigue esperando su título, el kit le pone el título que `agy` dio a la conversación, cortado en una palabra entera a 30 caracteres, y lo marca como generado: por ejemplo, «Fix mobile login session». Si `agy` ya se cambió el nombre durante ese turno, se queda con el que se puso.

### Antigravity renombra sin pedir permiso
<!-- capability: window-title; requirement: the-kit-allows-agy-to-rename-its-window-without-asking -->

Dentro de tmux, el kit deja que `agy` ejecute sin pedirte confirmación exactamente la misma orden de renombrar que permite a Claude Code. Cualquier otra orden, también un renombrado seguido de otra orden de tmux, y cualquier otra herramienta pasan por los permisos de `agy`, sea cual sea la versión de `jq` de la máquina, salvo que el kit permita o rechace la orden por otro motivo. El kit no escribe ninguna regla de permisos en los ajustes de `agy`.

### Copilot CLI se pone un título con el primer mensaje
<!-- capability: window-title; requirement: the-first-message-of-a-new-copilot-cli-session-asks-it-to-title-its-window -->

En una máquina con el kit, el primer mensaje de una sesión nueva de Copilot CLI dentro de tmux le llega con la misma instrucción que recibe Claude Code, y en las mismas condiciones: un agente sin un nombre tuyo ni de una tarea, y los títulos encendidos en el panel. El título es un resumen de 2 a 6 palabras y 30 caracteres como mucho. Una sesión retomada con `copilot --resume=<id>` no recibe la instrucción, y un agente que renombraste, como «api», conserva su nombre.

### Copilot CLI renombra sin pedir permiso
<!-- capability: window-title; requirement: the-kit-allows-copilot-cli-to-rename-its-window-without-asking -->

Dentro de tmux, el kit deja que `copilot` ejecute sin pedirte confirmación exactamente la misma orden de renombrar que permite a Claude Code. Cualquier otra orden, también un renombrado seguido de otra orden de tmux, pasa por los permisos de `copilot`, salvo que el kit la permita o la rechace por otro motivo: un renombrado seguido de `tmux new-window claude` se rechaza, porque abre un agente por fuera de twb. El kit no escribe ninguna regla de permisos en los ajustes de Copilot CLI.
## Ajustes

### Pantalla completa en el móvil
<!-- capability: settings-screen; requirement: the-settings-fill-the-phone-s-screen -->

En el móvil, «Ajustes», en el menú «Más» de la barra de la lista, se abre a pantalla completa, sin asa ni gesto de arrastrar hacia abajo para cerrarlo: arrastrar su parte de arriba no lo cierra. La lista lleva arriba a la izquierda un botón redondo para cerrar y el título grande «Ajustes». Al desplazar la lista hasta que el título grande sale de la pantalla, «Ajustes» pasa en pequeño a la barra de arriba, y el botón de cerrar sigue en su sitio.

### Secciones por temas
<!-- capability: settings-screen; requirement: the-sections-come-in-blocks-by-topic -->

Las secciones van en cuatro bloques, en este orden:

1. «Apariencia», «Notificaciones», «Atajos», «Teclas».
2. «Máquinas», «Carpetas», «Claude Code», «Antigravity», «OpenSpec», «Dictado», «Automatizaciones», «Mensajes entre agentes».
3. «Conectores», el único bloque con título: «Trello», «GitHub», «Extensión», «Tokens de acceso».
4. «Acerca de twb», «Cuenta». «Cuenta» sale solo cuando se entra con contraseña; a un panel abierto desde la red privada, sin contraseña, el último bloque le muestra solo «Acerca de twb».

«Antigravity» va justo después de «Claude Code»; «OpenSpec», entre «Antigravity» y «Dictado», y «Mensajes entre agentes», justo después de «Automatizaciones». «Tokens de acceso» cierra el bloque «Conectores», y ya no hay ninguna sección «Ruta de estado».

### Cada ajuste en la sección de su tema
<!-- capability: settings-screen; requirement: each-section-s-settings-are-in-that-section -->

«Máquinas» tiene solo las máquinas y «Conexión con las máquinas». El resto de ajustes que había allí está en la sección de su tema:

- «Claude Code»: «Cuentas de Claude», «Máquinas con Claude Code», «Cambio automático de cuenta», «Límites en la status line» y «Título de los agentes a partir del primer prompt».
- «Antigravity»: «Cuentas de Gemini», con «Añadir una cuenta de Gemini», «Máquinas con agy» y «Aviso de límites», con los umbrales del límite de 5 horas y del semanal de Gemini.
- «Apariencia»: el tema, la vista de la lista, los espacios de un agente en una fila y la carga de las máquinas.
- «Notificaciones»: las notificaciones de este dispositivo, con «Enviar prueba» y «Silenciar mientras lo uso», y el horario de descanso.
- «Acerca de twb»: la versión del servidor central, con el enlace a sus notas cuando la release las tiene, y el interruptor «Buscar actualizaciones».

### Claude Code y Antigravity, con las mismas tarjetas
<!-- capability: settings-screen; requirement: the-agent-sections-share-one-structure -->

Las secciones «Claude Code» y «Antigravity» enseñan las mismas tarjetas en el mismo orden:

| Tarjeta | Claude Code | Antigravity |
|---|---|---|
| Las cuentas del agente | «Cuentas de Claude» | «Cuentas de Gemini» |
| Sus máquinas, cada una con su cuenta o «Sin sesión» | «Máquinas con Claude Code» | «Máquinas con agy» |
| Los umbrales de sus límites, «Límite de 5 h» y «Límite semanal» | «Cambio automático de cuenta» | «Aviso de límites» |

Al final va lo que solo tiene ese agente. El interruptor del cambio automático de cada máquina está en su fila de «Máquinas con Claude Code», junto a su cuenta, y «Cambio automático de cuenta» tiene solo sus dos umbrales.

### Las cuentas, iguales en los dos agentes
<!-- capability: settings-screen; requirement: both-agents-accounts-show-the-same-details-and-actions -->

Cada cuenta de «Cuentas de Claude» y de «Cuentas de Gemini» enseña lo mismo: su alias, su plan, su email cuando no coincide con el alias, «Necesita iniciar sesión» si hace falta, por qué no se ha podido leer su uso, y «En uso en» con sus máquinas o «Sin usar en ninguna máquina». También ofrece las mismas acciones: «Usar aquí», «Usar en una máquina…», «Renombrar», su botón de iniciar sesión y «Quitar del hub». Cada tarjeta termina con el botón de añadir de su agente, «Añadir una cuenta de Claude» o «Añadir una cuenta de Gemini».

Lo propio de cada agente sigue en su cuenta: una de Claude enseña sus sesiones libres (`·2`) y «Añadir una sesión de esta cuenta», y una de Gemini, el cambio pendiente de una máquina con «Reiniciar agy».

### La sección OpenSpec
<!-- capability: settings-screen; requirement: the-openspec-section-turns-openspec-on-and-off -->

«OpenSpec» tiene un solo interruptor, «Mostrar OpenSpec», bajo «En todos los dispositivos». Está encendido hasta que lo apagas, también en un servidor central que se actualiza desde una versión sin este ajuste. Su explicación dice qué muestra (las líneas y los botones «☑» de cada cambio, su propuesta y la pestaña «Cambios» con su grafo) y que las líneas y los botones solo salen en los repositorios con `.claude/ka.json`. El cambio llega a todos los dispositivos: apagado en el ordenador, el móvil lo muestra apagado en «Ajustes › OpenSpec» y su fila dice «Desactivado». Lo que se deja de ver está en [Cambios de OpenSpec](#solo-con-openspec-activado) y en [Grafo de un cambio](#la-pestaña-solo-con-openspec-activado).

### Este dispositivo y todos los dispositivos
<!-- capability: settings-screen; requirement: a-page-splits-this-device-s-settings-from-every-device-s -->

Una sección que mezcla ajustes de este dispositivo y de todos los separa con dos rótulos: primero «En este dispositivo» y después «En todos los dispositivos». En «Apariencia», el tema y la vista de la lista van bajo el primero, y los espacios de un agente en una fila y la carga de las máquinas bajo el segundo. Las secciones de interruptores y elecciones que valen para todos («Teclas», «Claude Code», «OpenSpec», «Dictado», «Acerca de twb») lo dicen una vez arriba, con «En todos los dispositivos». Las que listan lo que guarda el servidor central (las máquinas, las carpetas, las automatizaciones, los conectores, la cuenta) no llevan rótulo.

### Un cambio en una pestaña conserva los de las demás
<!-- capability: settings-screen; requirement: a-change-in-one-tab-keeps-those-made-in-the-others -->

Con twb abierto en varias pestañas del mismo navegador, cambiar un ajuste de este dispositivo en una no deshace los que hayas cambiado en las otras. Si eliges el tema claro en una y luego pliegas «Máquinas» en otra que ya estaba abierta, la siguiente pestaña que abras sale con el tema claro y con «Máquinas» plegada. Si cambias el mismo ajuste en dos pestañas, se guarda el último cambio.

Si el navegador no puede guardar un cambio, por ejemplo porque no le queda espacio, ese cambio sigue valiendo en la pestaña donde lo hiciste y se guarda con el siguiente que hagas en ella. Cambiar mientras tanto otro ajuste en otra pestaña no lo deshace: si habías desactivado «Silenciar mientras lo uso», ahí sigue desactivado.

### Cada ajuste, una tarjeta
<!-- capability: settings-screen; requirement: each-setting-is-a-card -->

Dentro de una sección, en el móvil y en el ordenador, cada ajuste es una tarjeta redondeada que se distingue del fondo de la página. El nombre y su interruptor, si lo tiene, van en la misma fila, y la explicación debajo del nombre, como en «Límites en la status line».

### El icono y el valor de cada fila
<!-- capability: settings-screen; requirement: each-row-shows-its-icon-and-a-short-value -->

Cada fila de la lista lleva el icono y el nombre de su sección. Algunas resumen además su valor a la derecha:

| Sección | Valor |
|---|---|
| Apariencia | El tema de este dispositivo: «Oscuro», «Claro» o «Sistema» |
| Máquinas | Cuántas máquinas tiene el servidor central, por ejemplo «3» |
| OpenSpec | «Activado» o «Desactivado» |
| Dictado | «Activado» o «Desactivado» |
| Mensajes entre agentes | Cuántos permisos tiene su página, entre reglas de espacios y permisos de equipo, o «Ninguna» |
| Acerca de twb | La versión del servidor central, por ejemplo «1.42.2», o «Nueva: 1.43.0» si «Buscar actualizaciones» está encendido y ha encontrado una release más nueva |

Las demás filas no muestran valor. Con «Buscar actualizaciones» apagado, «Acerca de twb» enseña la versión aunque la última comprobación hubiera encontrado una más nueva.

### Cada sección, una página en el móvil
<!-- capability: settings-screen; requirement: a-section-opens-as-a-page-of-its-own-on-the-phone -->

En el móvil, tocar una fila abre su sección en una página a pantalla completa que entra desde la derecha, con un botón redondo para volver arriba a la izquierda y el nombre de la sección como título grande. Al volver, la página sale hacia la derecha y la lista aparece donde estaba: si se había bajado hasta «Dictado», sigue ahí. Si el sistema pide reducir el movimiento, la página aparece y se va sin deslizarse.

### Atrás sale primero de la sección
<!-- capability: settings-screen; requirement: back-leaves-a-section-before-it-closes-the-settings -->

En el móvil, el botón atrás del teléfono y Escape llevan de la página de una sección a la lista, y «Ajustes» sigue abierto. Solo desde la lista cierran «Ajustes» y dejan ver lo que había debajo. El botón de cerrar de la lista cierra «Ajustes» directamente.

### Los accesos a una sección abren su página
<!-- capability: settings-screen; requirement: a-way-into-a-section-opens-its-page -->

Los botones de otras partes del panel que llevan a una sección abren su página: el engranaje de «Nuevo espacio» abre «Carpetas», y «Cambiarlo en Atajos», en «Dictado», abre «Atajos». En el móvil, volver desde esa página enseña la lista de secciones.

### Ajustes en el ordenador
<!-- capability: settings-screen; requirement: the-settings-on-a-computer-keep-the-sections-at-the-side -->

En el ordenador, «Ajustes» sigue siendo una tarjeta ancha: a la izquierda, la columna de secciones con los mismos bloques, el mismo orden y los mismos iconos que la lista del móvil; a la derecha, la sección elegida. Al abrirlo se ve «Apariencia».

### Cerrar sesión pregunta antes
<!-- capability: settings-screen; requirement: logging-out-from-the-settings-asks-first -->

Cuando se entra con contraseña, «Ajustes» termina con una fila roja «Cerrar sesión»: al final de la lista en el móvil y al pie de la columna en el ordenador. Tocarla pregunta «¿Cerrar sesión en este dispositivo?». Al confirmar, el dispositivo cierra la sesión y muestra la pantalla de entrada; al cancelar, sigue dentro y con «Ajustes» abierto. Sin contraseña, desde la red privada, la fila no sale.

## Plugin de Stream Deck

### Cinco teclas en la categoría «twb»
<!-- capability: stream-deck-plugin; requirement: the-plugin-s-actions-are-in-the-twb-category -->

El plugin añade a la app de Stream Deck (Mac y Windows) la categoría «twb» con cinco teclas: «Agente esperando», «Agentes», «Límites de las cuentas», «Máquina» y «Atajo». Cada una se puede poner en tantas teclas como se quiera, y cada tecla guarda sus propios ajustes: dos teclas «Máquina» pueden seguir a dos máquinas distintas.

Las teclas puestas con un nombre anterior siguen funcionando después de actualizar el plugin, con sus ajustes:

- Una que se puso cuando la primera se llamaba «Claude esperando» pasa a ser «Agente esperando»: si seguía solo el espacio «shop», sigue solo a «shop».
- Una que se puso cuando la de límites se llamaba «Límites de Claude» pasa a ser «Límites de las cuentas»: si enseñaba «work», sigue enseñando «work».

### El hub y el token, una vez para todas
<!-- capability: stream-deck-plugin; requirement: the-hub-s-address-and-token-are-set-once-for-every-key -->

La dirección del servidor central y un token de ⚙️ Ajustes › Tokens de acceso (basta uno de solo lectura) se ponen una vez, desde los ajustes de cualquier tecla del plugin, y valen para todas. El campo del token oculta lo que lleva, y la nota de debajo dice que el token se crea en el panel, en ⚙️ Ajustes › Tokens de acceso, y que basta uno de solo lectura. Puestos en una tecla «Agentes», una tecla «Máquina» ya enseña lo que responde el servidor central y sus ajustes muestran la misma dirección.

### El hub y el token sobreviven a una reinstalación
<!-- capability: stream-deck-plugin; requirement: the-hub-s-settings-survive-a-reinstall-of-the-plugin -->

La dirección del servidor central, el token y «Abrir en» se guardan, cada vez que cambian, en un fichero de la carpeta de usuario que solo puede leer el propio usuario (`~/Library/Application Support/twb/stream-deck.json` en Mac, `%APPDATA%\twb\stream-deck.json` en Windows). Si el plugin se desinstala y se vuelve a instalar, arranca sin ajustes, los recupera de ese fichero y los vuelve a poner en los ajustes de todas sus teclas: no hay que escribirlos otra vez. Una tecla «Agentes» puesta después de reinstalarlo ya enseña lo que responde el servidor central, y sus ajustes muestran la misma dirección y el mismo «Abrir en».

- Si se cambia la dirección del hub antes de reinstalar, se recupera la nueva.
- Si se vacían la dirección y el token, el plugin olvida el servidor central también después de reinstalarlo.

### Una consulta por segundo, solo con teclas a la vista
<!-- capability: stream-deck-plugin; requirement: one-request-a-second-feeds-every-key-while-one-is-on-screen -->

El plugin pregunta a la ruta de estado como mucho una vez por segundo, tenga las teclas que tenga: con seis teclas en pantalla, en diez segundos el servidor central recibe como mucho diez consultas. Cuando el Stream Deck pasa a una página sin teclas del plugin, deja de preguntar.

### Las teclas dicen por qué no hay estado
<!-- capability: stream-deck-plugin; requirement: the-keys-say-when-the-hub-cannot-be-read -->

Cuando no puede leer el servidor central, cada tecla lo dice en lugar de parecer en reposo, y vuelve al estado con la siguiente respuesta buena:

- «Configura el hub»: falta la dirección o el token, como en un plugin recién instalado.
- «Token no válido»: el servidor central rechaza el token, por ejemplo porque se ha revocado en ⚙️ Ajustes › Tokens de acceso.
- «Sin conexión»: el servidor central lleva 5 segundos sin responder. Una sola consulta perdida no cambia las teclas.

### La tecla de los agentes
<!-- capability: stream-deck-plugin; requirement: the-agent-key-shows-the-panes-that-wait-for-the-owner -->

La tecla «Agente esperando» enseña la mascota de un agente, dibujada y en las mismas posturas que en el panel (Clawd para Claude Code, la de Antigravity para `agy`), animada mientras la tecla está en pantalla, al mismo ritmo que su postura en el panel, y según lo que hacen sus paneles:

| Paneles | La tecla |
|---|---|
| Alguno pregunta, pide atención o ha terminado | La mascota del agente del más urgente, en la postura de su estado y sobre el color de ese estado, con su bocadillo en el color de la tinta de la tecla, cuántos esperan en un círculo arriba a la izquierda, libre del bocadillo, y debajo el nombre del agente más urgente |
| Ninguno espera y alguno trabaja | Sobre el fondo en reposo, la mascota del agente del primero que trabaja, con su martillo y la mitad de las chispas en el color de «trabajando», sin número ni nombre |
| Ninguno hace nada | La mascota por defecto de la tecla, dormida, con su «z» en el color de «en espera», sin número ni nombre |

Con una pregunta de Claude Code en el agente «api» y dos paneles terminados, la tecla enseña el color de la pregunta, a Clawd con su «?» en un bocadillo del color de la tinta, un 3 arriba a la izquierda y «api»; con un `agy` que pide atención en «web» y un Claude Code terminado, el color de la atención, la mascota de Antigravity con su «!», un 2 y «web». Los paneles que trabajan no cuentan como pendientes. Como en el panel, una tecla que llama se mueve más deprisa que una que duerme: la de un panel que pide atención recorre sus cuatro fotogramas en cerca de medio segundo, y la de una mascota dormida, en unos cuatro segundos. La animación no hace consultas propias: usa la misma consulta por segundo que las demás teclas.

### Cada fotograma de la mascota dura lo que en el panel
<!-- capability: stream-deck-plugin; requirement: every-frame-of-the-agent-key-lasts-as-on-the-panel -->

La mascota de la tecla «Agente esperando» se mueve con la misma soltura que en el panel, sin saltos: cada uno de sus cuatro fotogramas dura la cuarta parte del ritmo de su postura, por igual y en orden, sin saltarse ninguno ni repetirlo. La mascota de Antigravity trabajando, cuya postura dura 640 ms, enseña cada fotograma durante unos 160 ms. Con dos teclas en posturas distintas, por ejemplo una con un panel que pregunta (720 ms) y otra con uno que trabaja (640 ms), cada una lleva su propio paso, y la app de Stream Deck solo recibe una tecla cuando su imagen cambia. Al quitar del Stream Deck la última tecla «Agente esperando», el plugin deja de dibujarla y no sigue contando el tiempo de su animación.

### La mascota por defecto de la tecla
<!-- capability: stream-deck-plugin; requirement: the-agent-key-s-default-mascot-is-chosen-in-its-settings -->

Los ajustes de una tecla «Agente esperando» ofrecen «Mascota por defecto»: Clawd, la de Claude Code, que es la que viene, la de Antigravity o la de Copilot CLI. Es la que duerme en la tecla, con su «z» y sin número, mientras ninguno de los paneles que sigue espera ni trabaja; cuando hay paneles, la tecla enseña la mascota de su agente. Una tecla guardada antes de que existiera este ajuste duerme con Clawd.

### La mascota de la tecla, con la paleta de su espacio
<!-- capability: stream-deck-plugin; requirement: the-agent-key-draws-a-pane-s-mascot-in-its-space-s-palette -->

La tecla «Agente esperando» dibuja la mascota del panel que enseña, tanto si espera como si trabaja, con la paleta de colores que el servidor central da para ese panel, la de su espacio, igual que en el panel. Así, un Claude Code que pregunta en un espacio con la paleta 12 sale como Clawd preguntando en «Atardecer», sobre el color de la pregunta, y un `agy` que trabaja en uno con la 3, como la mascota de Antigravity trabajando en «Océano». La mascota por defecto dormida va siempre con la paleta 1, y con un servidor central anterior, cuyos paneles no traen paleta, cada mascota sale también con la 1.

### Una tecla de agentes por máquina o por espacio
<!-- capability: stream-deck-plugin; requirement: the-agent-key-may-follow-one-machine-or-one-space -->

En sus ajustes, una tecla «Agente esperando» puede seguir solo una máquina, solo los espacios con un nombre (en todas las máquinas) o un espacio de una máquina, y entonces cuenta, abre y sigue solo esos paneles: una tecla del espacio «shop» ignora lo que espera en «blog», y enseña su mascota por defecto dormida aunque en «blog» haya un agente trabajando. Si la máquina elegida ya no existe, la tecla no tiene nada pendiente.

### Pulsación corta: el más urgente
<!-- capability: stream-deck-plugin; requirement: a-short-press-opens-the-most-urgent-pane -->

Una pulsación corta en la tecla «Agente esperando» abre el panel más urgente de los que cuenta, en la app instalada del panel si la hay (por ejemplo `https://<hub>/#/h/dev-box/w/3/p/12`). Con nada esperando no abre nada y la tecla muestra la marca de aviso del Stream Deck.

### Pulsación larga: el siguiente en turno
<!-- capability: stream-deck-plugin; requirement: a-long-press-opens-the-next-pane-in-turn -->

Mantener pulsada la tecla «Agente esperando» medio segundo o más abre el panel siguiente al último que abrió esa tecla, en orden de urgencia, y vuelve al primero después del último: con los paneles A, B y C, una pulsación corta y tres largas abren A, B, C y otra vez A. Si el último que abrió ya no espera, la pulsación larga abre el más urgente, y una pulsación corta siempre empieza el turno desde él.

### La tecla «Agentes»
<!-- capability: stream-deck-plugin; requirement: the-tasks-key-counts-the-board-s-open-tasks -->

La tecla «Agentes» enseña cuántas tareas del tablero «Agentes» esperan a lanzarse y cuántas están en marcha, cada número con sus palabras («En cola 3», «En marcha 2»). Al pulsarla, el panel abre el tablero.

### La tecla de límites
<!-- capability: stream-deck-plugin; requirement: the-limits-key-shows-one-account-s-use -->

La tecla «Límites de las cuentas» enseña el alias de la cuenta elegida en sus ajustes (salvo que la tapa el título propio de la tecla) y su uso de 5 h y semanal, cada uno en verde por debajo del 60 %, en ámbar desde el 60 % y en rojo desde el 80 %, como la franja de límites del panel: con 83 % y 41 %, «5 h 83 %» sale en rojo y la semana en verde. Vale para una cuenta de Claude Code o de Gemini; en una de Gemini, los dos usos son los de sus límites de Gemini, así que «personal» con Gemini 5 h al 91 % y Gemini semanal al 40 % sale con «5 h 91 %» en rojo y la semana en verde. Un uso que el servidor central no sabe sale como «—», y una cuenta que ya no está, como «Sin cuenta». Al pulsarla se abre el panel.

### Todas las cuentas por turno
<!-- capability: stream-deck-plugin; requirement: the-limits-key-can-show-every-account-in-turn -->

La lista de cuentas de la tecla «Límites de las cuentas» empieza por «Todas», y marca las cuentas de Gemini con «(Gemini)» detrás del alias: con «work», de Claude Code, y «personal», de Gemini, ofrece «Todas», «work» y «personal (Gemini)». Con «Todas», la tecla enseña las cuentas del servidor central una a una, en su orden, cada una con su alias y sus dos usos, y pasa a la siguiente cada 5 segundos; después de la última vuelve a la primera. Con «work» y «personal», en 12 segundos enseña «work», «personal» y otra vez «work». Al pulsarla pasa en el momento a la siguiente cuenta, que se queda sus 5 segundos, sin abrir el panel. Una cuenta que se añade entra en el turno; sin ninguna cuenta, la tecla dice «Sin cuentas» y una pulsación muestra la marca de aviso. Aquí el título propio de la tecla no quita el alias, que es lo que distingue una cuenta de otra.

### La tecla de una máquina
<!-- capability: stream-deck-plugin; requirement: the-machine-key-shows-one-machine-s-state-and-load -->

La tecla «Máquina» enseña el nombre de la máquina elegida en sus ajustes (salvo que la tapa el título propio de la tecla) y, mientras está conectada, uno o dos valores entre CPU, memoria, temperatura y disco, uno encima del otro; si no se elige, CPU y memoria. Un valor por encima del umbral del panel sale destacado.

- Una máquina desconectada pone la tecla en rojo con su nombre y «Sin conexión».
- Un valor que la ruta de estado no da (porque el panel lo oculta) sale como «—».

### Pulsar una máquina abre su primer agente o terminal
<!-- capability: stream-deck-plugin; requirement: a-press-on-the-machine-key-opens-its-first-window -->

Al pulsar la tecla «Máquina» se abre el primer agente o terminal del primer espacio de esa máquina, en el orden del panel, como `https://<hub>/#/h/dev-box/w/1`. Si la máquina no está conectada, o el servidor central es anterior y no dice cuál es, se abre el panel.

### Atajo a una carpeta
<!-- capability: stream-deck-plugin; requirement: the-shortcut-key-opens-a-folder-s-space -->

La tecla «Atajo» lleva a una carpeta de «Nuevo espacio» de una máquina. En sus ajustes se elige la máquina y una de sus carpetas, de la lista que da el servidor central (una carpeta añadida sola y con subcarpetas sale dos veces, y cada tecla se queda con la que se eligió); en una carpeta con subcarpetas se escribe además el nombre de la subcarpeta. La tecla enseña el nombre de la carpeta (o de la subcarpeta) y, debajo, el de la máquina.

Al pulsarla, el panel abre el espacio de esa carpeta con el comando de la máquina o, si ya está abierto, va a él, igual que «Nuevo espacio». El plugin no crea nada: abre un enlace del panel, y es el panel, con la sesión del dueño, el que abre el espacio.

| La tecla dice | Cuándo | Al pulsar |
|---|---|---|
| «Sin conexión», en rojo | La máquina no está conectada | Marca de alerta |
| «Conectando…» | El servidor central aún conecta con ella | Marca de alerta |
| «Sin máquina» | El servidor central ya no tiene esa máquina | Marca de alerta |
| «Sin carpeta» | La carpeta ya no está en la lista de la máquina | Marca de alerta |
| «Escribe la subcarpeta» | La carpeta tiene subcarpetas y no se ha escrito ninguna | Marca de alerta |
| «Subcarpeta no válida» | El nombre lleva «/» o empieza por punto, y el panel no lo aceptaría | Marca de alerta |

### El título de cada tecla
<!-- capability: stream-deck-plugin; requirement: a-key-leaves-its-label-to-the-owner-s-title -->

El título que se escribe en el campo «Título» de la app de Stream Deck lo dibuja la propia app, con la letra, el tamaño, el color y la posición (arriba, en medio o abajo) que se elijan en su menú «T»; el plugin no lo dibuja. Mientras el título no está vacío y «Mostrar título» está activado, la tecla quita su propio rótulo para dejarle el sitio y conserva sus valores:

- «Máquina» quita el nombre de la máquina, también desconectada, en rojo con «Sin conexión».
- «Agentes» quita «Agentes» y deja «En cola 3» y «En marcha 2».
- «Límites de las cuentas» con una cuenta elegida quita su alias; con «Todas» lo conserva.
- «Atajo» quita el nombre de la carpeta y deja el de la máquina.

Con el campo vacío o «Mostrar título» desactivado, la tecla vuelve a su rótulo. Al cambiar de página y volver, la tecla sigue sin rótulo.

### Con un servidor central anterior
<!-- capability: stream-deck-plugin; requirement: the-keys-keep-working-with-an-older-hub -->

Si el servidor central es de una versión anterior al plugin y su respuesta no trae las cuentas ni la carga de las máquinas, las teclas siguen funcionando: la de límites enseña «—» en los dos usos, la de una máquina «—» en sus valores, y todas siguen al día con cada respuesta. Si sus paneles no dicen qué agente los corre, cuentan como de Claude Code: un panel que pregunta sale en la tecla «Agente esperando» como Clawd preguntando. Lo mismo con sus cuentas: si no dicen de qué agente son, cuentan como de Claude Code, y la lista de cuentas de la tecla «Límites de las cuentas» las ofrece sin la marca «(Gemini)». Una tecla que falla al dibujarse no deja a las demás sin actualizar.

### Los ajustes ofrecen lo que tiene el servidor central
<!-- capability: stream-deck-plugin; requirement: a-key-s-settings-offer-what-the-hub-has -->

Los ajustes de una tecla ofrecen elegir su máquina, su espacio o su cuenta entre los de la última respuesta del servidor central: si lista `dev-box` y `mac`, la lista de máquinas de una tecla «Máquina» ofrece esas dos. Una elección guardada que el servidor central ya no tiene sigue a la vista, marcada «(no está)».

### Abrir en el navegador o en la app
<!-- capability: stream-deck-plugin; requirement: the-keys-can-open-the-panel-through-the-web-twb-protocol -->

El ajuste «Abrir en», que vale para todas las teclas, decide dónde se abre el panel al pulsar:

- «Navegador», el valor por defecto y el de unos ajustes guardados antes de que existiera: abre la dirección del panel con el navegador por defecto, como `https://<hub>/#/tasks` al pulsar una tecla «Agentes».
- «App instalada»: pide al sistema que abra el enlace `web+twb://panel/#/…` del sitio, que llega a la app instalada del panel sea cual sea el navegador por defecto. Si en el Mac ninguna app recibe esos enlaces, la tecla muestra la marca de aviso.

### Se publica con cada versión
<!-- capability: stream-deck-plugin; requirement: the-plugin-is-released-with-the-hub -->

Cada release de GitHub del servidor central trae el plugin como `twb-stream-deck-vX.Y.Z.streamDeckPlugin`, con la versión de esa release: la `v1.44.0` trae `twb-stream-deck-v1.44.0.streamDeckPlugin`, que instala el plugin 1.44.0. Se instala abriendo el fichero con la app de Stream Deck.

## Abrir la app desde fuera

### Un enlace de fuera va a la ventana abierta
<!-- capability: app-launch; requirement: a-link-opened-from-outside-reuses-the-installed-app-s-window -->

Con el panel instalado como app y un navegador que le pasa los enlaces (Chrome con «Abrir enlaces compatibles»), un enlace al panel que se abre desde fuera, desde una tecla del Stream Deck u otro programa, trae al frente la ventana de la app que ya está abierta y la lleva a ese sitio (un agente, un terminal, un panel, el tablero «Agentes») sin recargarla ni abrir otra. Si ya estaba en ese sitio, solo viene al frente. Con la app cerrada, se abre directamente en el sitio del enlace, como el tablero «Agentes» para `#/tasks`.

### Los enlaces web+twb van a la app
<!-- capability: app-launch; requirement: the-installed-app-takes-web-twb-links -->

La app del panel se registra para los enlaces `web+twb:`, así que un navegador que registra los protocolos de sus apps (como Chrome, Edge o Brave) le pasa esos enlaces aunque no sea el navegador por defecto ni capture los enlaces normales. Un enlace como `web+twb://panel/#/h/dev-box/w/3/p/12` trae al frente la ventana abierta y la lleva a ese panel sin recargarla ni abrir otra. Con la app cerrada, se abre en el sitio del enlace, como el tablero «Agentes» para `web+twb://panel/#/tasks`, y su dirección queda como la del panel, sin rastro del protocolo. Un enlace que no nombra un sitio solo trae la ventana al frente.

### Un enlace que abre el espacio de una carpeta
<!-- capability: app-launch; requirement: a-panel-link-opens-a-folder-s-space -->

Un enlace del panel como `#/h/dev-box/open?folder=~%2Fshop` (con `&sub=api` para una subcarpeta) abre el espacio de esa carpeta de «Nuevo espacio» en esa máquina, con su comando, o va a él si ya está abierto, como «Nuevo espacio». Si el panel acaba de abrirse, espera a conectar con el servidor central y con la máquina. Funciona en el navegador y como enlace `web+twb:` de la app instalada.

- Atrás vuelve a la lista, y no abre el espacio otra vez.
- Una carpeta que no es de la máquina no abre nada: el panel avisa de que no está entre las suyas y se queda en la lista.
- Si la máquina no responde en 20 segundos, el panel avisa de que no se pudo abrir.

### El icono de la app no la mueve
<!-- capability: app-launch; requirement: opening-the-app-from-its-icon-keeps-its-place -->

Abrir la app desde su icono, sin un sitio concreto del panel, solo trae al frente la ventana abierta: sigue en el panel que enseñaba y su botón de atrás va donde iba, sin entradas nuevas en el historial.

## Mensajes entre agentes

### Ver a quién se puede escribir
<!-- capability: agent-messaging; requirement: an-agent-lists-the-agents-it-can-message -->

Un agente de una máquina con el kit al día ejecuta `twb-agent.sh list` y ve los demás agentes, Claude Code, Antigravity o Copilot CLI, de las máquinas conectadas al servidor central: de cada uno, su número en la lista lateral, como «4.3», su dirección (la máquina y el panel, como `dev-box:%7`), el nombre de la máquina, el espacio, su nombre, cuál de los tres es y su estado. Su propio panel no sale entre ellos, pero la orden le dice qué número tiene. Tampoco salen los paneles de una máquina desconectada, salvo los de los agentes que abrió él, que salen como `unreachable` (ver [Familias de agentes](#familias-de-agentes)).

### Ver los espacios abiertos de cada máquina
<!-- capability: agent-messaging; requirement: the-list-names-each-machine-s-open-spaces -->

Después de los agentes, `twb-agent.sh list` enseña cada máquina conectada, con el identificador que se usa para escribirle, su nombre y los nombres de sus espacios abiertos, cada uno con su número en la lista lateral. Salen también los que no tienen ningún agente, como uno con solo un terminal. Así un agente sabe a qué espacios puede escribir, por su nombre o por su número. Con un kit anterior, la orden enseña los agentes y los espacios como antes, sin números.

### La máquina que escribe la dice su token
<!-- capability: agent-messaging; requirement: the-sending-machine-comes-from-its-agent-token -->

Las peticiones de los agentes al servidor central solo se aceptan con el token de mensajes de una máquina, y el servidor central saca de ese token qué máquina escribe, diga lo que diga la petición: un agente de `dev-box` no puede hacerse pasar por uno del Mac. Sin token, con uno desconocido o revocado, o con otro token del panel (el compartido de los avisos, el de la extensión o el de la ruta de estado), la respuesta es 401.

### Un token propio para cada máquina
<!-- capability: agent-messaging; requirement: the-hub-gives-each-machine-its-own-agent-token -->

El servidor central crea un token de mensajes nuevo para la máquina cada vez que instala o actualiza su kit, se lo escribe en su configuración, legible solo por su usuario, y guarda solo su huella: el token anterior deja de valer al momento. Quitar la máquina del panel, o desinstalar su kit, revoca su token.

### De un agente a otro
<!-- capability: agent-messaging; requirement: a-message-goes-from-one-agent-to-another -->

Un mensaje sale de un panel con un agente (Claude Code, Antigravity o Copilot CLI) de la máquina del token y va a otro agente, de esa misma máquina o de otra conectada, nombrado por su dirección o por su máquina, su espacio y su nombre. Los tres se escriben entre sí, por ejemplo un Claude Code a un Antigravity o a un Copilot CLI: el mensaje espera tu decisión igual que entre dos Claude Code, y al entregarse dice qué agente lo manda, con su nombre, su espacio, su máquina y su dirección. El servidor central lo rechaza, y no guarda nada, cuando el panel que envía no existe o no ejecuta ningún agente, cuando el texto está vacío o cuando el mensaje es para el mismo panel (400); cuando no encuentra el destino (404), y cuando el destino está abierto y no ejecuta ningún agente, por ejemplo un shell (409).

### Escribir a un agente por su nombre
<!-- capability: agent-messaging; requirement: a-message-can-name-its-receiver-by-space-and-agent -->

Además de por su dirección, un agente puede escribir a otro por su nombre y el de su espacio: `twb-agent.sh send <máquina> '<espacio>' '<agente>'` le manda el texto igual que si se usara su dirección. Si lo que está abierto con ese nombre es un terminal, sin ningún agente, el servidor central lo rechaza (409) y dice que es un terminal, no guarda nada y no escribe nada en él. Si hay más de un agente con ese nombre, por ejemplo en dos paneles, también lo rechaza, y responde con la dirección de cada uno para elegir. Si había dos agentes con ese nombre y uno se ha cerrado, el mensaje va al que sigue abierto.

### Escribir a un agente por su número
<!-- capability: agent-messaging; requirement: a-message-can-name-its-receiver-by-its-number -->

Los números de la lista lateral también sirven para escribir: si le dices a un agente «Mándale un mensaje al agente 4.3», ejecuta `twb-agent.sh send 4.3` y el texto va al agente 3 del espacio 4, con las reglas de cualquier otro mensaje. Si es lo único abierto en su espacio, basta el número del espacio, como `send 8`.

El número se convierte en su agente en cuanto llega el mensaje. Si después mueves los espacios, el mensaje llega al agente que tenía ese número al enviarlo.

#### Cuándo se rechaza

- Ningún espacio abierto, agente ni terminal tiene ese número, por ejemplo porque su máquina no está conectada (404).
- El número es el de un espacio con varios agentes o terminales y no dice cuál: la respuesta (409) los enumera, con su número y su nombre.
- El número es el de un terminal, sin ningún agente, o hay varios agentes en sus paneles (409).

### Escribir a un agente que no está abierto
<!-- capability: agent-messaging; requirement: a-message-to-a-window-that-is-not-open-is-taken-when-it-can-be-opened -->

Un agente puede escribir a otro que todavía no está abierto, siempre que twb sepa dónde abrirlo: en el espacio de ese nombre, si está abierto en la máquina, o en la carpeta añadida que se llame así, si no lo está. El mensaje espera tu decisión como cualquier otro, sin abrir nada mientras tanto, y la orden, la tarjeta y la notificación dicen que el agente es nuevo.

#### Cuándo se rechaza

- No hay ni un espacio abierto ni una carpeta con ese nombre: la respuesta (404) enumera los espacios abiertos y las carpetas de la máquina.
- El espacio no está abierto y varias carpetas distintas se llaman así, o las carpetas no se pueden leer (409). Una misma carpeta añadida de dos formas, suelta y dentro de una carpeta con subcarpetas, cuenta como una.
- El nombre del agente está vacío, pasa de 100 caracteres o lleva caracteres de control (400).

### Límites de un mensaje
<!-- capability: agent-messaging; requirement: messages-are-bounded -->

Un mensaje lleva como mucho 8000 caracteres, con saltos de línea y tabuladores pero sin otros caracteres de control; si no, el servidor central lo rechaza (400). Tampoco acepta un mensaje nuevo mientras haya 50 sin entregar, ya esperen tu decisión o a poder entregarse (409): un agente que entra en bucle no llena nada.

### El mensaje espera a que decidas
<!-- capability: agent-messaging; requirement: a-message-waits-for-the-owner-s-decision -->

Un mensaje que no deja pasar ninguna regla entre espacios ni ningún permiso de equipo espera tu decisión: sale arriba de «Pendientes», en todos los dispositivos, en una tarjeta con el nombre, el espacio y la máquina del agente que lo envía y del que lo recibe, y con su texto: entero si es corto, o cortado a unas líneas, con «Ver todo» para leerlo completo. La pestaña lo cuenta con 📨. A la vez se envía una notificación push con los dos extremos, el texto y los botones «Aceptar» y «Rechazar», con las mismas reglas que las demás (ver [Notificaciones](#notificaciones)): si no estás trabajando en ningún dispositivo, llega a todos los que tienen activadas las notificaciones. El agente que lo envió recibe el número del mensaje y que espera tu decisión.

Si el texto es largo, la notificación enseña hasta sus primeros 1000 caracteres, o menos si lleva muchos emojis u otros caracteres que ocupan más, y dice cuántos faltan. Los dos botones siguen ahí: un toque en la notificación abre el panel, donde la tarjeta del mensaje en «Pendientes» lo enseña entero con «Ver todo», y si pulsas «Aceptar» sin abrirlo, el agente de destino lo recibe completo.

### Un mensaje con «Pendientes» plegado
<!-- capability: agent-messaging; requirement: a-waiting-message-while-the-pending-cards-are-folded -->

En un dispositivo con «Pendientes» plegado, un mensaje que espera tu decisión suma uno al número del título, pero no lo despliega. Un toque en su notificación abre el panel con «Pendientes» como lo dejaste; al desplegarlo sale la tarjeta del mensaje, con su texto y sus botones para decidir.

### De qué agente a qué agente
<!-- capability: agent-messaging; requirement: the-owner-sees-the-machine-space-and-window-of-both-ends -->

Allí donde sale un mensaje (su tarjeta en «Pendientes», la notificación push y «Actividad») se ven siempre la máquina, el espacio y el nombre del agente que lo envía y del que lo recibe, aunque solo tengas una máquina en el panel. La excepción es el tablero «Agentes»: allí cada mensaje está en la tarjeta de su agente y solo nombra al otro, como «Quiere escribir a tests».

Si aceptar el mensaje va a abrir un agente, también lo dice, en el tablero igual que en los demás sitios, y si es nuevo o uno que se cerró. La tarjeta se mantiene al día mientras el mensaje espera: si el agente de destino se cierra, avisa de que al aceptar se volverá a abrir, y si abres tú un agente con ese nombre, el aviso desaparece.

#### Con otro agente del mismo nombre

Si el agente de destino se cierra y sigue abierto otro que se llama igual, la tarjeta no lo da por destinatario: dice que al aceptar se volverá a abrir el que se cerró. Tras un reinicio de tmux, si vuelve más tarde un agente con ese nombre y no se sabe si es el de destino, deja de decir que se abrirá uno y no ofrece «Permitir a su equipo». Lo dice otra vez cuando ya no queda ninguno con ese nombre.

### Los mensajes que esperan, bajo el terminal
<!-- capability: agent-messaging; requirement: a-waiting-message-shows-under-the-terminal -->

En el móvil, con un agente o un terminal abierto, la tira de abajo que enseña los demás paneles que te esperan muestra también, y antes que ellos, cada mensaje pendiente de tu decisión: 📨 y los nombres de los dos extremos, como «📨 checkout → tests». Salen todos, también los que envía o recibe el agente que tienes abierto. Los lanzamientos de agentes que esperan tu decisión salen igual, con 🤖, el nombre del agente que lo pide y el título del lanzamiento.

Al tocar uno se abre su tarjeta encima del terminal, con el texto entero y los tres botones para decidir. Una vez decidido, aquí o en otro dispositivo, la tarjeta se cierra, el mensaje o el lanzamiento sale de la tira y sigues donde estabas.

### Aceptar o rechazar
<!-- capability: agent-messaging; requirement: the-owner-accepts-or-rejects-a-message -->

Un mensaje se acepta o se rechaza desde su tarjeta en «Pendientes», desde la tarjeta de quien lo envía en el [tablero «Agentes»](#mensajes-en-el-tablero) o desde los botones de su notificación. Una vez decidido, sale de «Pendientes», y sus botones, del tablero, en todos los dispositivos. Decidir sobre un mensaje que ya no espera, porque lo rechazaste en otro dispositivo o porque caducó, no cambia nada.

Las decisiones van en una sola fila, también en un móvil estrecho, cada una con su icono sobre el nombre y su propio color: «Aceptar» en verde, «Rechazar» en rojo y la tercera en azul. Esa tercera es «Permitir siempre» o, si el mensaje abre un agente, «Permitir a su equipo».

### La notificación de un mensaje decidido se cierra
<!-- capability: agent-messaging; requirement: a-message-s-notice-closes-once-the-message-is-decided -->

Cuando un mensaje deja de esperar tu decisión, porque lo aceptas, lo rechazas o caduca, su notificación se cierra en todos los dispositivos que la enseñan, como la de cualquier otro aviso resuelto. Da igual dónde decidas: al pulsar «Aceptar» en su tarjeta del panel desaparece de ese mismo móvil, y al rechazarlo en el ordenador desaparece de un móvil Android aunque tenga el panel cerrado.

### «Permitir siempre» entre dos espacios
<!-- capability: agent-messaging; requirement: permitir-siempre-lets-two-spaces-message-each-other -->

La tarjeta de un mensaje para un agente abierto ofrece también «Permitir siempre»: lo acepta y guarda una regla entre el espacio de quien lo envía y el de quien lo recibe, cada uno con su máquina. Mientras exista la regla, los mensajes entre cualquier panel de un espacio y cualquiera del otro, en los dos sentidos, pasan sin preguntarte y sin notificación, también cuando twb tiene que abrir el agente de destino. Eso vale igual para las reglas que ya tenías guardadas y para las que se crearon con el espacio de destino sin abrir. Un mensaje desde otro espacio, aunque sea de la misma máquina, vuelve a esperar tu decisión.

### Revocar una regla
<!-- capability: agent-messaging; requirement: the-owner-revokes-a-space-rule -->

En ⚙️ Ajustes › Mensajes entre agentes salen todas las reglas, cada una con sus dos espacios, sus máquinas y desde cuándo existe, y «Revocar», que pide confirmación. Al revocarla desaparece de la lista en todos los dispositivos y los mensajes entre esos espacios vuelven a esperar tu decisión, salvo los que cubra un permiso de equipo. Sin reglas, la sección lo dice.

### Un mensaje aceptado se entrega al momento
<!-- capability: agent-messaging; requirement: an-accepted-message-reaches-the-receiver-at-once -->

En cuanto se acepta un mensaje para un agente que ya está abierto, Claude Code, Antigravity o Copilot CLI, el servidor central lo pega en su caja de entrada y lo envía, aunque ese agente esté trabajando: no lo interrumpe, y el agente sigue con su turno. El mensaje llega entero y una sola vez, también si tiene varias líneas o no cabe en un panel muy bajo.

#### Lo que hubiera en la caja se pierde

Antes de pegar, el servidor central vacía la caja: un texto que tuvieras a medias se borra, y si la caja estaba en el modo de shell (`!`), sale de él para que el mensaje nunca se ejecute como una orden. Un fichero adjunto sin enviar en un `agy` que espera también se quita; si ese `agy` está trabajando, el fichero sale con el mensaje. Si la caja no se deja vaciar, no pega nada y lo intenta más tarde.

#### Cuándo espera

Solo espera, y lo vuelve a intentar, mientras el panel está en el modo de copia de tmux, no enseña su caja de entrada, está recibiendo lo que has enviado desde el tablero «Agentes» o desde una notificación, o todavía no ha tomado el mensaje con el que twb abrió ese agente. Si el agente pide un permiso o hace una pregunta, no escribe nada hasta que respondas. Si le estás contestando desde el tablero, el mensaje se entrega una vez, al acabar tu respuesta, y el aviso a un remitente de que su mensaje no se ha entregado espera igual. Si el permiso aparece justo al pegar el mensaje, tampoco pulsa Enter, así que el permiso queda sin contestar y el mensaje se entrega una vez, después de tu respuesta. Si antes de la entrega el agente sale y su panel sigue abierto, por ejemplo con un shell, el mensaje queda como no entregable y no se escribe nada en él, aunque su última caja de entrada siga en pantalla. Si lo que se cierra es el agente, con todos sus paneles, el mensaje sigue aceptado y twb lo vuelve a abrir para entregarlo.

### twb abre el agente de destino
<!-- capability: agent-messaging; requirement: twb-opens-the-window-of-an-accepted-message -->

Al aceptar un mensaje para un agente que no está abierto, twb lo abre con ese nombre: es el agente por defecto de la máquina, pide permisos como siempre y empieza con el mensaje como primer prompt. El agente conserva su nombre, y quien esté conectado a ese espacio sigue viendo el suyo. Si rechazas el mensaje, o caduca, no se abre nada. Si lo aceptó un permiso de equipo, el agente no se abre hasta que la máquina tiene hueco para otra tarea.

#### Dónde se abre

En el espacio de ese nombre si está abierto. Si no, twb abre un espacio nuevo, con ese único agente, en la carpeta añadida que se llama así. Un agente que se cerró y se vuelve a abrir empieza [en su worktree](#el-agente-que-se-vuelve-a-abrir-empieza-en-su-worktree), si trabajaba en uno y sigue ahí. Con un permiso de equipo, esa carpeta tiene que seguir entre las tuyas, aunque el espacio esté abierto: si la has quitado, no se abre nada y el mensaje queda como no entregable.

#### Un solo agente por nombre

Dos mensajes aceptados para el mismo agente abren uno solo, que arranca con el más antiguo y recibe después el otro en su caja de entrada. Si entretanto abriste tú un agente con ese nombre, el mensaje va a él y no se abre otro. Si el servidor central se reinicia justo después de arrancar el agente y este ya trabaja en el mensaje, consta como entregado: no se le pega otra vez ni se abre otro agente.

#### Si algo falla

El mensaje queda como no entregable, y el aviso a quien lo envió dice el motivo: que el agente no se pudo abrir, por ejemplo porque la carpeta ya no está en la máquina, o que se abrió pero twb no lo ha visto arrancar con el mensaje. Cuándo se da por fallido ese arranque está en [Arranque de los agentes](#arranque-de-los-agentes). Si la máquina rechaza la orden que arranca el agente, twb cierra lo que acababa de abrir, para que otro mensaje pueda abrirlo de nuevo.

### Un agente como mucho por mensaje
<!-- capability: agent-messaging; requirement: twb-opens-at-most-one-window-for-a-message -->

twb abre un agente para un mensaje una sola vez. Si ese agente se cierra antes de la entrega, por ejemplo porque lo cierras tú mientras pregunta si te fías de la carpeta, el mensaje queda como no entregable, el aviso a quien lo envió dice que el agente se cerró y twb no abre otro. Cerrarlo es, por tanto, una forma de cancelar el mensaje. Lo mismo pasa si se cierra antes de que arranque: en cuanto ese arranque se da por fallido, el mensaje queda como no entregable.

### El mensaje que abre un agente es su primer prompt
<!-- capability: agent-messaging; requirement: the-message-that-opens-a-window-is-its-agent-s-first-prompt -->

Un agente que twb abre para un mensaje arranca ya con él, cabecera incluida, como primer prompt: nunca se le pega. Así lo recibe entero aunque sea largo y el shell de la máquina tarde en estar listo.

El mensaje consta como entregado cuando ese agente enseña su caja de entrada, trabaja en él o lo contesta. Si antes pregunta si te fías de la carpeta, toma el mensaje en cuanto respondes que sí, y solo entonces consta como entregado. Los demás mensajes para ese agente esperan hasta ese momento.

### Un agente cerrado se vuelve a abrir
<!-- capability: agent-messaging; requirement: a-closed-window-is-opened-again-for-its-message -->

Si el agente al que va un mensaje aceptado se cerró, o el remitente al que va una respuesta, twb lo vuelve a abrir en su espacio y con el nombre que tenía al enviarse el mensaje. Empieza de cero, y la cabecera del mensaje le dice que no tiene la conversación anterior. Si hay abierto otro agente que se llama igual, el mensaje [no va a él](#otro-agente-con-el-mismo-nombre-no-recibe-el-mensaje).

Si solo se cerró su panel y en los otros paneles queda un agente, el mensaje va a ese y no se abre nada. Si el único que queda es quien lo envió, el mensaje queda como no entregable.

#### Cuando tmux se reinicia

Cada vez que el servidor de tmux de una máquina se para o se reinicia, twb deja 30 segundos para que vuelvan sus agentes antes de abrir ninguno. Si el agente de destino se restaura en ese tiempo, el mensaje se entrega ahí, salvo que hubiera [otro con el mismo nombre](#dos-agentes-con-el-mismo-nombre-cuando-tmux-se-reinicia).

#### Los avisos no abren agentes

Un aviso de twb, como el de que rechazaste un mensaje, no vuelve a abrir el agente que lo envió: si ya está cerrado, el aviso se descarta.

### El agente que se vuelve a abrir empieza en su worktree
<!-- capability: agent-messaging; requirement: an-agent-opened-again-starts-in-its-worktree -->

Si el agente que se cerró trabajaba en un worktree de git, twb lo vuelve a abrir en la carpeta principal de ese worktree, aunque estuviera en una subcarpeta. Así sigue donde está su trabajo y no cambia ficheros en la rama principal por error. Vale también si su espacio ya no está abierto: twb abre el espacio desde su carpeta añadida, con el agente en el worktree. Que otro agente trabaje ya en ese worktree no lo impide.

| Qué encuentra twb en la máquina | Dónde empieza el agente |
|---|---|
| El worktree sigue ahí | En la carpeta principal del worktree |
| El worktree se borró | En la carpeta de su espacio |
| La carpeta existe, pero ya no es un worktree de ese repositorio | En la carpeta de su espacio |
| La máquina no contesta, o su git falla | No se abre: el mensaje queda como no entregable y quien lo envió recibe el aviso |

Si el agente pregunta si te fías del worktree, el mensaje espera tu respuesta y twb no escribe nada en él.

### twb recuerda el worktree de cada agente
<!-- capability: agent-messaging; requirement: the-hub-keeps-the-worktree-of-each-end-of-a-message -->

Con cada mensaje y cada lanzamiento, el servidor central guarda el último worktree en el que vio trabajar al agente que lo envía y al que lo recibe. Lo conserva cuando el agente se cierra y cuando se reinician tmux o el propio servidor central. Si dos agentes con el mismo nombre trabajaban en worktrees distintos, la respuesta a uno de ellos abre el agente en el worktree del que envió ese mensaje.

Un agente que trabajaba en la copia principal del repositorio, o que había vuelto a ella, no tiene worktree, así que se abre en la carpeta de su espacio. Pasar por una carpeta que no es de ningún repositorio, como `/tmp`, no cambia el worktree guardado. Los mensajes que guardó una versión anterior del servidor central no lo llevan: sus agentes se abren en la carpeta de su espacio.

### Con permiso de equipo, solo en worktrees de tus carpetas
<!-- capability: agent-messaging; requirement: a-team-permission-opens-an-agent-again-only-in-a-worktree-of-an-added-folder -->

Cuando un mensaje pasa por un permiso de equipo, sin preguntarte, twb solo vuelve a abrir al agente en su worktree si es del repositorio de la carpeta añadida que se llama como su espacio. Da igual dónde esté el worktree, también fuera de esa carpeta. Si es de otro repositorio, el agente se abre en la carpeta añadida. Si no hay una carpeta añadida con el nombre del espacio, no se abre nada y el mensaje queda como no entregable.

### El agente que se vuelve a abrir sabe dónde empieza
<!-- capability: agent-messaging; requirement: an-agent-opened-again-is-told-where-it-starts -->

La cabecera del mensaje le dice al agente en qué carpeta empieza y por qué:

- es el worktree en el que trabajaba el agente que se cerró;
- ese worktree ya no existe, y empieza en otra carpeta;
- ese worktree no es de ninguna de tus carpetas añadidas, y empieza en otra.

Si en el worktree en el que empieza hay otros agentes abiertos, la cabecera da el nombre y la dirección de cada uno y le pide que se ponga de acuerdo con ellos antes de cambiar ficheros. Cuenta también el que twb acaba de abrir ahí para otro mensaje. Si otro mensaje espera al mismo agente, su cabecera nombra la misma carpeta.

### Otro agente con el mismo nombre no recibe el mensaje
<!-- capability: agent-messaging; requirement: only-a-window-opened-later-takes-the-place-of-a-closed-one -->

Si el agente de destino se cierra y en su espacio hay otro que se llama igual, ese otro nunca recibe el mensaje: ya estaba abierto a la vez, así que es otro agente. Por ejemplo, con dos «tests» en «api», si se cierra el que iba a recibirlo, twb abre un «tests» nuevo y no escribe nada en el que queda. Tampoco lo recibe un agente que ya estaba abierto y toma ese nombre después. Lo mismo vale para las respuestas, para la tarjeta de un mensaje que espera y para los avisos de twb, y también si el agente se cerró con el servidor central parado.

Solo ocupa el lugar del que se cerró un agente abierto después con ese nombre, por ti o por twb para otro mensaje: el mensaje aceptado va a él y no se abre otro. La excepción es un agente [de otro worktree](#un-agente-de-otro-worktree-tampoco-lo-recibe), que no lo recibe aunque se abriera después.

### Un agente de otro worktree tampoco lo recibe
<!-- capability: agent-messaging; requirement: an-agent-of-another-worktree-does-not-take-the-place-of-a-closed-one -->

Si el agente de destino se cerró en un worktree, el mensaje nunca va a otro con su nombre que trabaje en un worktree distinto, aunque lo abrieras tú después: twb vuelve a abrir el que se cerró en el suyo. Por ejemplo, si dos «pagos» de «shop» trabajaban cada uno en su worktree y se cerraron, al contestar a los dos se abren dos agentes, cada uno en su worktree y con su respuesta.

Entre un worktree y la copia principal del repositorio depende de si había otro agente con su nombre:

| Caso | Qué pasa |
|---|---|
| Estaban abiertos a la vez dos con ese nombre, uno en la copia principal y otro en un worktree | Cada uno se abre en su carpeta y ninguno recibe la respuesta del otro. |
| Era el único con ese nombre, y después lo abriste tú en la copia principal | El mensaje va al que abriste, y no se abre otro. |

Un agente que twb ha vuelto a abrir cuenta como del worktree en el que se cerró, aunque ese worktree se haya borrado y haya empezado en la carpeta del espacio: los siguientes mensajes para él le llegan ahí.

### Dos agentes con el mismo nombre cuando tmux se reinicia
<!-- capability: agent-messaging; requirement: a-shared-name-decides-nothing-after-tmux-restarts -->

Si tmux se reinicia en una máquina donde el agente de destino compartía nombre con otro, twb ya no puede saber cuál era cada uno y no elige, aunque solo haya vuelto uno. Tampoco si vuelve pasados los 30 segundos de margen, antes de que aceptes el mensaje.

| Caso | Qué pasa |
|---|---|
| Un mensaje aceptado, y ha vuelto alguno con ese nombre | Queda como no entregable, no se escribe en ninguno y el aviso a quien lo envió dice el motivo. |
| Una respuesta, y ha vuelto alguno con ese nombre | Se rechaza (409) con la dirección de cada uno que haya, para escribirle directamente. |
| No ha vuelto ninguno con ese nombre | twb vuelve a abrir el que se cerró. |

Si el agente de destino era el único con ese nombre, el mensaje se le entrega cuando vuelve.

### El mensaje dice quién lo manda
<!-- capability: agent-messaging; requirement: a-delivered-message-names-its-sender -->

Lo que recibe el agente de destino (Claude Code, Antigravity o Copilot CLI) empieza con una cabecera de twb, con cada línea marcada con `[twb]`: el número del mensaje, una línea con la máquina, el espacio, el nombre del agente, su programa y la dirección de quien lo manda, otra con los mismos datos de quien lo recibe, la orden exacta para responder y que solo esa cabecera viene de twb. Después va el texto del remitente sin cambios.

Nunca se escribe en un panel un carácter de control salvo saltos de línea y tabuladores, y el nombre de un agente no se sale de su línea de la cabecera aunque lleve un salto de línea. Un texto con una línea que empiece por `[twb]`, aunque lo intente esconder con caracteres invisibles, se rechaza: ningún agente puede hacerse pasar por twb para nombrar a otro remitente o decir que lo aprobaste.

### Responder
<!-- capability: agent-messaging; requirement: the-receiver-replies-to-a-message -->

El agente que recibió un mensaje responde con `twb-agent.sh reply <número>`: la respuesta va al panel que lo envió, como un mensaje nuevo que espera tu decisión, o pasa directa si la cubre una regla entre los dos espacios o un permiso de equipo. Solo se puede responder desde el panel al que se entregó el mensaje.

Un agente al que ha lanzado otro responde igual, con el número de su lanzamiento: su texto llega al panel desde el que lo lanzaron.

Si el agente remitente se cerró, la respuesta se acepta igual: twb lo vuelve a abrir para entregarla, y la orden avisa de que ese agente no conoce la conversación anterior. Si había abierto otro con su mismo nombre, a ese no le llega nada. Se rechaza (409) cuando el panel del remitente sigue abierto pero ya no ejecuta ningún agente, y cuando ese panel se cerró y en los otros paneles solo queda el agente que responde, que nunca recibe su propia respuesta.

### Saber en qué quedó
<!-- capability: agent-messaging; requirement: the-sender-learns-what-became-of-its-message -->

`twb-agent.sh status <número>` dice en qué está un mensaje que envió esa máquina: esperando, aceptado, entregado, rechazado, caducado o no entregable. El de otra máquina no lo ve. Cuando un mensaje se rechaza, caduca o no se puede entregar, el agente que lo envió, Claude Code, Antigravity o Copilot CLI, recibe un aviso de twb con el mensaje y el motivo (por ejemplo, que en el destino ya no corre ningún agente), sin pasar por ti y mientras siga ejecutando su agente. El aviso le llega aunque esté trabajando, pero, a diferencia de un mensaje, nunca borra lo que haya en su caja de entrada: espera a que esté vacía.

### La orden dice de dónde sale y a dónde va
<!-- capability: agent-messaging; requirement: the-command-says-where-a-message-comes-from-and-goes -->

Al enviar un mensaje, al responder y al preguntar en qué quedó, `twb-agent.sh` enseña, además del número y el estado, la máquina, el espacio y el nombre del agente que lo envía y del que lo recibe, y si twb abre o abrió el de destino para entregarlo. También al escribir a un número, como «4.3», dice a qué agente corresponde.

Si el agente de destino se cerró en un worktree, la orden dice, mientras está por abrir, en qué worktree se abrirá si sigue ahí. Cuando twb ya lo ha abierto, dice en qué carpeta empezó.

Con un servidor central anterior, que no manda todos esos datos, la orden enseña los que recibe, como mínimo el número y el estado, sin dar error.

### Caducidad
<!-- capability: agent-messaging; requirement: a-message-nobody-decides-on-expires -->

Un mensaje que lleva 24 horas esperando tu decisión, o 24 horas aceptado sin poder entregarse, por ejemplo porque su destino sigue con una pregunta sin responder, caduca: no se entrega y sale de «Pendientes», y quien lo envió recibe el aviso. El servidor central guarda cada mensaje y en qué quedó durante 7 días, como mucho los 500 últimos que terminaron, también tras reiniciarse, y sigue esperando para entregar los que ya estaban aceptados.

### Claude Code sabe que puede escribir
<!-- capability: agent-messaging; requirement: claude-code-learns-about-the-command-when-its-session-starts -->

En una máquina con token de mensajes, cada sesión de Claude Code que arranca recibe una frase que le dice que puede escribir a los demás agentes de tus paneles y máquinas, Claude Code, Antigravity o Copilot CLI, con la ruta completa de `twb-agent.sh help`. Esa ayuda explica cómo listar, enviar, responder y preguntar en qué quedó un mensaje, y qué textos rechaza el servidor central. En una máquina sin token no se le dice nada.

### Sin preguntar, solo en sus formas seguras
<!-- capability: agent-messaging; requirement: the-command-runs-without-a-permission-prompt-only-in-safe-forms -->

Claude Code ejecuta `twb-agent.sh` sin pedirte permiso solo en las formas que enseña su ayuda: `list`, `help`, `status <número>`, `machines`, solo o con una carpeta, y `launch`, también con `--space`, con sus opciones en orden, `send <dirección>`, `send` con el número de un agente o de un espacio, como `send 4.3`, `send <máquina> '<espacio>' '<agente>'` o `reply <número>` con el texto en un here-document de delimitador entre comillas, que solo aparece al final. Cualquier otra forma (otra orden encadenada detrás, el delimitador en mitad del texto, un nombre de espacio, de agente, de carpeta o de worktree que no vaya entre comillas simples) pasa por tus permisos de Claude Code como siempre, salvo las que abren un agente por fuera de twb, que el kit rechaza (ver [Lanzamientos entre agentes](#lanzamientos-entre-agentes)).

### Antigravity sabe que puede escribir
<!-- capability: agent-messaging; requirement: antigravity-learns-about-the-command-when-its-conversation-starts -->

En una máquina con token de mensajes, el primer mensaje de cada conversación nueva de `agy` lleva, como mensaje del sistema, la misma frase que recibe Claude Code sobre escribir a tus otros agentes, con la ruta completa de `twb-agent.sh help`. Una conversación retomada, por ejemplo con `agy -c`, no la recibe otra vez, porque ya la tuvo al empezar. En una máquina sin token no se le dice nada.

### Antigravity, sin preguntar solo en las formas seguras
<!-- capability: agent-messaging; requirement: antigravity-runs-the-command-without-a-prompt-only-in-safe-forms -->

`agy` ejecuta `twb-agent.sh` sin pedirte confirmación exactamente en las mismas formas que Claude Code, como un `send` con el texto en un here-document de delimitador entre comillas. Cualquier otra línea de órdenes, como `twb-agent.sh list` seguida de otra orden, pasa por los permisos de `agy` como siempre, salvo las que abren un agente por fuera de twb, que el kit rechaza.

### Copilot CLI sabe que puede escribir
<!-- capability: agent-messaging; requirement: copilot-cli-learns-about-the-command-when-its-session-starts -->

En una máquina con token de mensajes, cada sesión de Copilot CLI recibe, al empezar y al retomarla, la misma frase que recibe Claude Code sobre escribir a tus otros agentes, con la ruta completa de `twb-agent.sh help`. En una sesión nueva, la tiene ya con tu primer mensaje. En una máquina sin token no se le dice nada.

### Copilot CLI, sin preguntar solo en las formas seguras
<!-- capability: agent-messaging; requirement: copilot-cli-runs-the-command-without-a-prompt-only-in-safe-forms -->

`copilot` ejecuta `twb-agent.sh` sin pedirte confirmación exactamente en las mismas formas que Claude Code, como `twb-agent.sh list`. Cualquier otra línea de órdenes, como `twb-agent.sh list` seguida de otra orden, pasa por los permisos de `copilot` como siempre, salvo las que abren un agente por fuera de twb, que el kit rechaza.

### Los mensajes en «Actividad»
<!-- capability: agent-messaging; requirement: actividad-records-each-message -->

«Actividad» recoge cada mensaje cuando termina: entregado, rechazado, caducado o no entregable, con la máquina, el espacio y el nombre del agente que lo envió y del que lo recibió, y si lo aceptaste tú, una regla o un permiso de equipo. También dice si twb abrió un agente para entregarlo, nuevo o que se había cerrado. Tocar la fila lleva al agente de destino si está abierto, también al que abrió twb.

### Con un kit anterior
<!-- capability: agent-messaging; requirement: an-older-kit-keeps-working -->

Una máquina con un kit de antes de esta función sigue igual: no tiene token de mensajes ni `twb-agent.sh`, y sus avisos de Claude Code llegan como siempre. Sus Claude Code salen en la lista de los demás agentes y pueden recibir mensajes, aunque no responderlos hasta que su kit se actualice.

## Familias de agentes

### Quién abrió cada agente
<!-- capability: agent-families; requirement: a-card-keeps-which-agent-opened-it -->

Cuando un agente reparte trabajo y twb abre otro para su mensaje o su lanzamiento, la tarjeta del nuevo recuerda qué agente lo abrió: su orquestador. Lo recuerda hasta que sale del tablero, también si el servidor central se reinicia. Así, los agentes que abre un orquestador, en cualquier máquina, forman con él una familia, sin que tengas que organizar nada.

Un mensaje a un agente que ya estaba abierto no cambia quién lo abrió: si abriste tú «docs» y otro agente le escribe, «docs» sigue sin orquestador.

### La familia aguanta los reinicios
<!-- capability: agent-families; requirement: the-family-survives-a-restart-of-its-agents -->

Si un agente sale y vuelve a arrancar en el mismo sitio, su tarjeta sigue en la familia. Si se reinicia el tmux de una máquina, la tarjeta nueva de cada agente recupera los lazos de la que tenía antes, por su máquina, su espacio y su nombre: «plan» vuelve con la lista de sus agentes. Si en el mismo espacio hay dos agentes o terminales que se llaman igual, ninguno los recupera, porque no se puede saber cuál era.

### «Sus agentes»
<!-- capability: agent-families; requirement: the-orchestrator-s-card-shows-its-agents -->

La tarjeta de un agente que ha abierto otros los lleva dentro, como su equipo: una fila por agente, debajo del que lo abrió y en el orden en que se abrieron. Cada fila enseña su mascota, su nombre, su estado y desde cuándo, el progreso de su cambio, su rama y, [si es otra que la del que lo abrió](#la-máquina-solo-si-es-otra), su máquina. Si «api», que abrió «plan», abre a su vez «api-tests», la fila de «api-tests» va debajo de la de «api», y el equipo de «plan» cuenta dos agentes. Un agente en la cola dice que lo está y su puesto.

Un agente que está en una fila no tiene tarjeta propia: con «plan» y «tests» en reposo, «tests» es una fila de la tarjeta de «plan», y «En reposo» no lleva ninguna tarjeta suya. Sí la tienen, y dejan un hueco en el equipo, [los que te esperan](#un-agente-que-te-espera-sale-de-su-equipo) y [los que trabajan mientras la tarjeta de su orquestador está en otra columna](#un-agente-que-trabaja-sale-de-un-equipo-que-no-está-en-trabajando).

El detalle enseña las mismas filas en «Sus agentes». Pulsar una fila, en la tarjeta o en el detalle, abre el detalle de ese agente. Si la fila lleva un mensaje, pulsar el mensaje abre su [conversación](#la-conversación-de-dos-agentes).

### La máquina, solo si es otra
<!-- capability: agent-families; requirement: a-row-of-a-team-leaves-out-the-machine-of-the-line-above -->

En la tarjeta de un orquestador y en «Sus agentes», la fila de un agente no dice su máquina cuando es la misma que la del que lo abrió, esté en el espacio que esté, porque sería repetirla. Con «plan» en «linux-box», la fila de «docs», también en «linux-box», lleva solo su rama, y la de «lint», en «mac», dice «mac». Lo mismo vale para los agentes que están en la cola. Una fila sin máquina ni rama que enseñar acaba en su estado, sin una línea vacía.

Cada fila se compara con la del agente que lo abrió, no con el que encabeza el equipo: si «plan» abre «api» en «mac», y «api» abre «api-tests» en «mac» y «docs» en «linux-box», la fila de «api» dice «mac», la de «api-tests» no dice máquina y la de «docs» dice «linux-box». Los agentes que van debajo de un hueco dicen siempre la suya, porque el hueco no la dice.

### Un agente que te espera sale de su equipo
<!-- capability: agent-families; requirement: an-agent-that-waits-for-the-owner-leaves-its-team -->

Cuando un agente de un equipo te pregunta algo, te pide un permiso, termina un turno que no has visto, no se puede lanzar o se cierra, tiene su propia tarjeta en «Te esperan». Su fila se convierte en un hueco que guarda su sitio y dice su nombre, en qué columna está y por qué te espera. Por ejemplo, si «tests» pregunta algo, su tarjeta sale en «Te esperan» con la pregunta, y en el equipo de «plan» queda, entre «api» y «docs», un hueco que lo dice. Uno que no se pudo lanzar lleva en su tarjeta el motivo y «Reintentar».

Cuando deja de esperarte, su fila vuelve a su sitio, salvo que siga trabajando y la tarjeta de su orquestador [no esté en «Trabajando»](#un-agente-que-trabaja-sale-de-un-equipo-que-no-está-en-trabajando). Si el orquestador también te espera, los dos tienen tarjeta en «Te esperan», y en la del orquestador el hueco de su agente dice por qué te espera.

Los agentes que abrió el que sale se quedan en el equipo, debajo de su hueco, y su tarjeta va sin ellos: si «api» pide un permiso mientras «plan» trabaja, «api-tests», que abrió «api», sigue en el equipo de «plan». Solo en «Hechas» se van con ella.

### Un agente que trabaja sale de un equipo que no está en «Trabajando»
<!-- capability: agent-families; requirement: an-agent-at-work-leaves-the-team-of-a-card-that-is-not-in-trabajando -->

«Trabajando» enseña a todos los que trabajan, también cuando quien los abrió está en reposo o te espera. Si un agente de un equipo trabaja y la tarjeta que lo lleva dentro está en otra columna, tiene su propia tarjeta en «Trabajando», que dice «Del equipo de plan». Su fila se convierte en un hueco que guarda su sitio y dice que está en «Trabajando». Por ejemplo, con «plan» en reposo, «api» trabajando y «docs» en reposo, la tarjeta de «plan» dice «2 agentes: 1 trabajando, 1 en reposo», con el hueco de «api» y la fila de «docs». Con el equipo plegado también se ve el hueco.

Los agentes que abrió el que sale se van con su tarjeta, como su equipo, y debajo del hueco no queda nada. Si el que trabaja es «api-tests», que abrió «api», y «api» sigue en reposo en el equipo de «plan», solo sale «api-tests»: su tarjeta dice «Del equipo de api» y su hueco queda debajo de la fila de «api».

La fila vuelve al equipo cuando la tarjeta que la lleva pasa también a «Trabajando» o cuando el agente queda en reposo. Si termina un turno que no has visto, su tarjeta pasa antes por «Te esperan».

### Del hueco a la tarjeta, y al revés
<!-- capability: agent-families; requirement: the-gap-of-an-agent-and-its-card-lead-to-each-other -->

Pulsar el hueco de un agente lleva a su tarjeta: su columna se desplaza hasta ella y la tarjeta queda marcada un momento. En el móvil, el tablero cambia además a la pestaña de esa columna. En la tarjeta, pulsar «Del equipo de plan» hace el camino contrario y enseña el hueco en el equipo de «plan», marcado también un momento.

Ninguno de los dos abre un detalle ni filtra el tablero. Si el sistema pide reducir el movimiento, el tablero va hasta allí sin animación.

### Plegar un equipo
<!-- capability: agent-families; requirement: a-team-is-folded-on-the-board -->

La cabecera de un equipo dice cuántos agentes tiene y cuántos hay en cada estado, también los que han dejado un hueco, como «5 agentes: 1 te espera, 1 ha terminado, 3 trabajando». Pulsarla lo pliega. Plegado, enseña ese resumen, las mascotas de los agentes que siguen dentro y los huecos: con cuatro agentes dentro y «tests» en «Te esperan», cuatro mascotas y el hueco de «tests».

Cada dispositivo recuerda qué equipos del tablero tiene plegados, también al recargar. Es independiente de la lista lateral: plegar un equipo en el tablero no lo pliega en ella.

### Los agentes hechos, detrás de un botón
<!-- capability: agent-families; requirement: the-agents-already-done-are-hidden-in-the-team-until-asked -->

Las filas de los agentes de un equipo que ya están hechos no se ven de entrada: un botón dice cuántas son, como «Ver 2 hechos», y las enseña al pulsarlo. Si el orquestador también está en «Hechas», se ven todas.

Uno hecho que tiene por debajo agentes que siguen en marcha se queda a la vista: si se cierra «api» mientras «plan» y «api-tests» trabajan, el equipo de «plan» enseña a «api» como hecho, con «api-tests» debajo.

### Un equipo solo lleva lo que enseña el tablero
<!-- capability: agent-families; requirement: a-team-holds-only-the-cards-the-board-shows -->

Un agente es una fila de su equipo solo mientras la tarjeta de su orquestador está en el tablero y el filtro deja ver a los dos. Si no, tiene su propia tarjeta en su columna. Por ejemplo, si «plan», de «acme/web», abrió «api», de «acme/shop», y eliges ver solo «acme/shop», «api» sale con su tarjeta en «Trabajando», que dice «Abierto por plan». Pulsar ese nombre deja en el tablero solo el equipo de «plan».

Si dos agentes se nombran el uno al otro como orquestador, cada uno tiene su tarjeta.

### Quién ha abierto esta tarjeta
<!-- capability: agent-families; requirement: a-card-names-the-agent-that-opened-it -->

Un agente al que ha abierto otro enseña el nombre de su orquestador en su detalle y, cuando la tiene, en su tarjeta. El detalle dice «Abierto por plan». La tarjeta dice «Del equipo de plan» mientras su hueco está en el tablero, y «Abierto por plan» si no lo está. Por ejemplo, con «plan» en reposo y «tests» trabajando, la tarjeta de «tests» en «Trabajando» dice «Del equipo de plan», y su detalle, «Abierto por plan». Un lector de pantalla lee esas mismas palabras con el nombre.

Es siempre quien lo abrió directamente: si «plan» abrió «api» y «api» abrió «api-tests», la tarjeta de «api-tests» nombra a «api».

### Ver solo una familia
<!-- capability: agent-families; requirement: the-board-shows-one-family-at-a-time-when-asked -->

Pulsar «Ver solo este equipo» en un equipo, o el nombre que va detrás de «Abierto por», deja en el tablero solo esa familia entera, desde el agente que está arriba del todo. Los números de las columnas, o de las pestañas en el móvil, y el salto a quien te espera cuentan entonces solo esa familia.

Un botón a la vista lleva el nombre del agente de arriba y quita el filtro; en el móvil también lo quita el botón atrás. El filtro es de cada dispositivo, sigue a la familia si sus agentes vuelven en tarjetas nuevas y se acaba cuando no le queda ninguna.

### Separar un agente de su familia
<!-- capability: agent-families; requirement: the-owner-separates-a-card-from-its-family -->

El menú «⋯» de un agente al que ha abierto otro agente, en el tablero y en su fila de la lista lateral mientras cuelga de quien lo abrió, ofrece «Separar», que lo deja sin orquestador y con una tarjeta propia. Los agentes que abrió él se quedan con él, como una familia aparte: si separas «api» de «plan», el equipo de «plan» pierde a «api» y a «api-tests», y la tarjeta de «api» lleva a «api-tests» en su equipo.

Desde ese momento no se le aplican ni los avisos ni los permisos de la familia que deja: cuando termine un turno, el aviso te llega a ti y no a su antiguo orquestador.

### La familia sigue sin su orquestador
<!-- capability: agent-families; requirement: a-family-outlives-its-orchestrator -->

Si se cierra un orquestador, su tarjeta de «Hechas» conserva su equipo, pero no esconde a quien sigue en marcha: cada agente que no ha terminado tiene su propia tarjeta en la columna de su estado y deja un hueco en el equipo. Por ejemplo, la tarjeta de «plan» dice «1 agente: 1 trabajando», con un hueco que dice que «tests» está en «Trabajando», y la de «tests» dice «Del equipo de plan».

Cuando la tarjeta del orquestador sale del tablero, las de sus agentes conservan el nombre como texto, y pulsarlo ya no filtra nada.

### Los agentes de una máquina sin conexión
<!-- capability: agent-families; requirement: agents-on-a-disconnected-machine-stay-in-the-family -->

Mientras la máquina de un agente no responde, su fila en el equipo se ve atenuada y dice «sin conexión» en lugar de su estado, y el resumen lo cuenta así: «2 agentes: 1 trabajando, 1 sin conexión». Con el equipo plegado se atenúa solo la mascota de ese agente: las de los que están en otras máquinas siguen igual, también cuando la que no responde es la del orquestador.

El orquestador también lo sabe: `twb-agent.sh list` marca los agentes que abrió él y siguen en el tablero, e incluye como `unreachable` los de una máquina que no responde, salvo los que ya están en «Hechas».

### «Permitir a su equipo»
<!-- capability: agent-families; requirement: the-owner-lets-an-orchestrator-open-its-team -->

Para no aprobar uno a uno los agentes que abre un orquestador, la tarjeta de un lanzamiento, o de un mensaje que abre un agente, ofrece «Permitir a su equipo» mientras espera tu decisión. Acepta esa apertura, le da al agente que la pide el permiso de equipo y acepta también las demás aperturas suyas que esperaban y que el permiso cubre. Las siguientes pasan sin preguntarte y sin notificación.

La tarjeta explica qué permite antes de que lo pulses. La notificación push no lo ofrece: solo lleva «Aceptar» y «Rechazar».

### Qué cubre el permiso de equipo
<!-- capability: agent-families; requirement: the-team-permission-covers-an-orchestrator-and-the-agents-it-opens -->

El permiso vale en todas las máquinas y cubre solo al orquestador y a los agentes que ha abierto él:

| Pasa sin preguntarte | Sigue esperando tu decisión |
|---|---|
| Los lanzamientos del orquestador en una de tus carpetas | Lo que abran sus agentes |
| Sus mensajes que abren un agente en una de tus carpetas, o que vuelven a abrir uno que se cerró en un worktree del repositorio de una de ellas, aunque el worktree esté fuera | Los mensajes entre dos de sus agentes |
| Los mensajes entre el orquestador y sus agentes, en los dos sentidos | Sus mensajes a un agente que no abrió él |

Una regla entre dos espacios sigue dejando pasar los mensajes que ya permitía.

### El permiso de equipo respeta el límite de la máquina
<!-- capability: agent-families; requirement: openings-under-the-team-permission-respect-the-machine-s-limit -->

Un mensaje aceptado por el permiso de equipo que tiene que abrir un agente espera mientras la cola no podría lanzar ninguna tarea en esa máquina, por ejemplo porque está en su límite. Las tareas que ya esperaban en ella van antes, y el agente se abre cuando hay hueco. Mientras tanto, `twb-agent.sh status` dice que espera y por qué. Un mensaje que aceptas tú, o una regla entre espacios, abre su agente sin esperar, como siempre.

### Cuándo acaba el permiso de equipo
<!-- capability: agent-families; requirement: the-team-permission-ends-with-its-orchestrator -->

El permiso acaba cuando la tarjeta del orquestador pasa a «Hechas», la lleve quien la lleve, y cuando se reinicia el tmux de su máquina. Reabrir la tarjeta no lo devuelve: el siguiente lanzamiento vuelve a esperar tu decisión. Lo que ya estaba aceptado sigue aceptado. Un reinicio del servidor central no lo quita.

### Revocar un permiso de equipo
<!-- capability: agent-families; requirement: the-owner-revokes-a-team-permission -->

En ⚙️ Ajustes › Mensajes entre agentes sale cada orquestador con permiso de equipo: su nombre, su espacio y su máquina, cuántos agentes ha abierto y desde cuándo tiene el permiso. «Revocar» pide confirmación y lo quita en todos los dispositivos: lo próximo que abra o escriba vuelve a esperar tu decisión. Sus agentes siguen en marcha y en su familia.

### El orquestador se entera de que un agente suyo ha terminado
<!-- capability: agent-families; requirement: the-orchestrator-hears-when-one-of-its-agents-finishes -->

Cuando un agente que abrió otro termina un turno, twb se lo dice a su orquestador en lugar de avisarte a ti: le escribe una línea marcada con `[twb]` con el nombre del agente, su máquina y su dirección, y sin nada de lo que haya escrito ese agente. El turno cuenta entonces como visto: no te llega notificación, y la fila del agente en el equipo de su orquestador dice que está en reposo.

El aviso espera a que la caja de entrada del orquestador esté vacía y nunca cambia lo que haya escrito en ella. Si entretanto terminan varios, comparten un solo aviso.

Las preguntas y los permisos de esos agentes te llegan a ti, como los de cualquier otro, y no al orquestador. Si el agente que termina tiene a su vez agentes trabajando, su orquestador no recibe el aviso hasta que acaban.

### Si no se puede avisar al orquestador, te avisa a ti
<!-- capability: agent-families; requirement: the-owner-hears-when-the-orchestrator-cannot -->

Si el aviso no se puede escribir en el orquestador, te llega a ti la notificación de ese turno terminado. Pasa cuando el orquestador se ha cerrado, cuando su máquina no responde o cuando pasan 10 minutos sin que su caja de entrada quede vacía, por ejemplo porque dejaste un texto a medias. No llega si ya habías visto el turno o si el agente ha vuelto a trabajar.

### Un orquestador no avisa mientras trabajan sus agentes
<!-- capability: agent-families; requirement: an-orchestrator-s-finished-turn-waits-for-its-agents -->

Un orquestador suele acabar su turno solo para esperar a los agentes que ha abierto. Ese final no te avisa, ni avisa al agente que lo abrió a él, mientras quede algo pendiente en su familia:

- un agente por debajo de él que trabaja o que se está abriendo;
- un aviso para él que aún no se ha podido escribir;
- una apertura que pidió uno de ellos y que espera tu decisión.

Cuando ya no queda nada y el orquestador no empieza otro turno en un minuto, llega el aviso, salvo que ya lo hayas visto. Así recibes una sola notificación, la del último turno. Mientras tanto, su tarjeta enseña el turno como terminado. Si el servidor central se reinicia durante la espera, ese turno ya no avisa, pero la tarjeta lo sigue enseñando terminado y sin ver.

## Lanzamientos entre agentes

### Un agente lanza otro agente
<!-- capability: agent-launch; requirement: an-agent-launches-another-agent -->

Un agente abre otro en cualquiera de tus máquinas, también en la suya, con `twb-agent.sh launch <máquina> '<carpeta>' '<título>'` y el prompt por la entrada estándar. Puede pedir, en este orden:

- `--worktree '<nombre>'`, con `--base '<rama>'`, para que trabaje en un worktree nuevo;
- `--agent <agente>`, para elegir entre Claude Code, Antigravity y Copilot CLI. Sin esta opción arranca el agente por defecto de la máquina.

Si la máquina no tiene el agente pedido, el servidor central lo rechaza (409), dice cuáles tiene y no te pregunta nada.

### Solo en tus carpetas
<!-- capability: agent-launch; requirement: an-agent-launches-only-in-the-owner-s-folders -->

Un agente solo puede lanzar en una carpeta que hayas añadido en esa máquina, o en una de las subcarpetas que el panel ofrece de ella, con el nombre que enseña `twb-agent.sh machines`. Cualquier otra se rechaza (404), y también un nombre que comparten dos carpetas de la máquina (409) o una máquina que no está conectada (409). En todos esos casos no te llega nada que decidir.

### Lanzar en un espacio por su número
<!-- capability: agent-launch; requirement: an-agent-launches-in-a-space-by-its-number -->

Un agente también puede lanzar otro en un espacio abierto con el número que le da la lista lateral: si le pides «Lanza un agente en el espacio 3 que revise los pagos», ejecuta `twb-agent.sh launch --space 3 'Pagos'`, con el prompt y las opciones de cualquier lanzamiento. El agente nuevo se abre en ese espacio, en la carpeta añadida que abre el espacio o, si ninguna se llama como él, en la carpeta añadida en la que trabajan sus agentes y terminales. La orden dice la máquina, el espacio y la carpeta.

Si mueves los espacios mientras el lanzamiento espera, se abre igualmente en el que tenía ese número al pedirlo. Si ese espacio se ha cerrado o ha cambiado de nombre, se abre en el espacio propio de la carpeta, y `twb-agent.sh status` dice cuál es.

Si ningún espacio abierto tiene ese número, el servidor central lo rechaza (404). También si el espacio no trabaja en ninguna de tus carpetas añadidas, o si le corresponden varias (409). En esos casos no te llega nada que decidir.

### Ver dónde se puede lanzar
<!-- capability: agent-launch; requirement: an-agent-sees-where-it-can-launch -->

`twb-agent.sh machines` enseña las máquinas, la mejor para lanzar primero. De cada una dice sus carpetas con su repositorio, sus agentes, sus tareas en curso y en espera sobre su límite, el uso de CPU y de memoria, si se conoce, y, cuando no puede aceptar un lanzamiento en ese momento, por qué. Con el nombre de una carpeta detrás, como `twb-agent.sh machines 'shop'`, salen solo las máquinas que la tienen.

### Qué máquina es la mejor
<!-- capability: agent-launch; requirement: the-best-machine-is-the-one-with-room-and-least-load -->

twb ordena las máquinas en cuatro grupos:

1. Las que pueden empezar una tarea ya y tienen la CPU y la memoria por debajo del 90 %.
2. Las que también pueden, pero están así de cargadas.
3. Las que dejarían el lanzamiento esperando, por ejemplo porque están en su límite o su cuenta de Claude ha agotado el suyo.
4. Las que no lo pueden aceptar, como una sin conexión o una cuyas carpetas no se han podido leer.

Dentro de cada grupo va primero la que tiene menos tareas, en curso y en espera, para su límite, y después la que usa menos CPU. Un dato que no se conoce no perjudica a ninguna.

### twb elige la máquina
<!-- capability: agent-launch; requirement: twb-chooses-the-machine-of-a-launch -->

Con `auto` en lugar de una máquina, como en `twb-agent.sh launch auto 'shop' 'Pagos'`, twb lanza en la mejor de las que tienen esa carpeta y el agente pedido. Cuenta también los lanzamientos que ya esperan, así que tres seguidos se reparten entre tres máquinas iguales. La orden y la tarjeta del lanzamiento dicen qué máquina es y por qué. Si todas están en su límite, el lanzamiento espera en «En cola» en la que tiene menos tareas para el suyo.

Si las carpetas con ese nombre son de repositorios distintos, lo rechaza (409) y los nombra. Una máquina con dos carpetas de ese nombre no se elige nunca, y si ninguna tiene la carpeta, la respuesta es 404.

### El lanzamiento espera a que decidas
<!-- capability: agent-launch; requirement: a-launch-waits-for-the-owner-s-decision -->

Un lanzamiento que no cubre ningún permiso de equipo espera tu decisión, como un mensaje: sale en «Pendientes» en todos los dispositivos y llega una notificación push con «Aceptar» y «Rechazar». Su tarjeta enseña qué agente lo pide, la máquina, el espacio si lo pidió por su número, la carpeta, el worktree y su rama base, el agente que arrancará, el título y el prompt, entero o con «Ver todo». Si el prompt no cabe en la notificación, sale cortado y dice cuánto falta. La notificación sigue las mismas reglas que las demás (ver [Notificaciones](#notificaciones)): si estás trabajando con twb a la vista, el lanzamiento solo sale en «Pendientes».

«Aceptar» vale solo para ese lanzamiento; «Permitir a su equipo», en la tarjeta, también para los siguientes de ese agente (ver [Familias de agentes](#familias-de-agentes)). Una regla de «Permitir siempre» entre dos espacios no acepta lanzamientos. Si no decides, caduca igual que un mensaje.

### Un lanzamiento aceptado es una tarea del tablero
<!-- capability: agent-launch; requirement: an-accepted-launch-is-a-task-of-the-board -->

Al aceptarlo, el lanzamiento entra en el tablero «Agentes» como una tarea más. La cola la lanza con las reglas de siempre: enseguida si hay hueco, o más tarde si su máquina está en su límite o la cola está en pausa. Desde que está en la cola, sale como una fila en el [equipo del agente que la lanzó](#sus-agentes), y su detalle nombra a ese agente. Mientras espera, la fila dice que está en la cola, su puesto y el motivo; al lanzarse, si el agente que la lanzó trabaja, pasa a decir que trabaja, sin una tarjeta propia en «Trabajando». Si ese agente está en reposo, la tarea [tiene su tarjeta en «Trabajando»](#un-agente-que-trabaja-sale-de-un-equipo-que-no-está-en-trabajando) y deja un hueco en su equipo.

Mientras espera en la cola la puedes editar, lanzar o quitar: pulsa su fila y elige la acción en su detalle. Si la quitas, no se abre nada y el agente que la lanzó recibe un aviso.

Si su carpeta ya no está en la máquina cuando le toca, no se abre nada, aunque haya abierto un espacio con ese nombre: su tarjeta lo dice y el agente que la lanzó recibe el motivo.

### Saber en qué quedó un lanzamiento
<!-- capability: agent-launch; requirement: the-launching-agent-knows-what-became-of-its-launch -->

La orden `launch` dice el número del lanzamiento y si espera tu decisión, si espera en la cola y por qué, o si ya se ha lanzado. `twb-agent.sh status <número>` lo repite cuando haga falta y añade la dirección del agente nuevo, como `mac:%7`, en cuanto la tiene.

Un lanzamiento cuyo terminal se abrió pero cuyo agente no llegó a arrancar nunca sale como lanzado: `status` dice que no se ha lanzado y por qué.

Si el lanzamiento se rechaza, caduca, falla, también porque su agente no arranca, o lo quitas de la cola, el agente que lo pidió recibe un aviso de twb con el motivo. Si falló y después se abre, por ejemplo porque pulsas «Reintentar» en su tarjeta, recibe otro con la dirección del agente nuevo.

### Nunca sin permisos
<!-- capability: agent-launch; requirement: an-agent-never-launches-without-permissions -->

Un agente no puede lanzar otro que se salte los permisos: la orden no tiene opción para ello, el servidor central rechaza (400) una petición que lo pida y la tarea entra en el tablero con esa opción apagada. Solo tú puedes encenderla, al editar la tarea mientras espera en «En cola». Un agente tampoco puede editar esa tarea.

### Límites de los lanzamientos
<!-- capability: agent-launch; requirement: launches-are-bounded -->

El prompt de un lanzamiento sigue los [límites de un mensaje](#límites-de-un-mensaje), y su título, su worktree y su rama base, las reglas de una tarea escrita a mano: si no los cumplen, como un nombre de worktree que git no admite, el servidor central lo rechaza (400) y no te pregunta nada. Tampoco acepta otro lanzamiento de un agente que ya tiene 20 esperando, entre los que esperan tu decisión y los que están en la cola (409).

### El agente nuevo sabe quién lo ha lanzado
<!-- capability: agent-launch; requirement: the-launched-agent-knows-who-launched-it -->

El prompt que recibe el agente nuevo empieza con unas líneas marcadas con `[twb]` que dicen qué agente lo ha lanzado, con su máquina, su espacio y su nombre, y cómo contestarle con `twb-agent.sh reply <número>`. Esa respuesta llega al panel que lo lanzó, con las reglas de cualquier mensaje: con el permiso de equipo, sin preguntarte. Solo puede contestar el panel que abrió ese lanzamiento; desde cualquier otro se rechaza (409).

El agente nuevo se llama desde el principio como el título del lanzamiento, también si arranca en un worktree, y conserva ese nombre, sea Claude Code, Antigravity o Copilot CLI. Un título de más de 30 caracteres se corta y acaba en «…». Así lees en la lista qué hace cada uno, por ejemplo «Página de pagos», y no el nombre de su rama. La tarea de un issue de GitHub con worktree sí se abre con el nombre de su worktree, como «feat/42-payments-page».

Si dos lanzamientos llevan el mismo título en un mismo espacio, sus dos agentes se llaman igual. Un mensaje enviado a ese nombre se rechaza (409) con la dirección de cada uno, y con ella llega al que toca.

### Los lanzamientos en «Actividad»
<!-- capability: agent-launch; requirement: actividad-records-each-launch-of-an-agent -->

«Actividad» recoge cada lanzamiento de un agente cuando abre el agente, se rechaza, caduca o falla: quién lo lanzó, dónde, si lo aceptaste tú o el permiso de equipo y, si falló, por qué. Cada uno tiene su propia fila, aunque vayan seguidos.

### Los agentes saben que deben lanzar con twb
<!-- capability: agent-launch; requirement: agents-learn-to-open-others-through-twb -->

En una máquina con token de mensajes, la frase que reciben Claude Code, Antigravity y Copilot CLI al empezar les dice también que abran otros agentes con `twb-agent.sh launch`, y no con `ssh` o `tmux`, para que puedas seguirlos. `twb-agent.sh help` explica cómo lanzar un agente, ver las máquinas y preguntar en qué quedó un lanzamiento. También dice para qué sirve el título: es el nombre del agente nuevo en el panel, que enseña hasta 30 caracteres. En una máquina sin token no se les dice nada de esto.

### Pedirlo con tus palabras
<!-- capability: agent-launch; requirement: the-owner-asks-for-an-orchestrator-in-plain-words -->

No hay ningún modo que activar: un agente se convierte en orquestador al lanzar otros. Basta con pedirle que reparta el trabajo entre agentes o máquinas, por ejemplo «Trabaja en los issues 41, 42 y 43 en paralelo». El kit instala para eso la skill `twb-orchestrate`, que el agente carga con una petición así o cuando escribes su nombre; un agente sin skills lee lo mismo en `twb-agent.sh help`.

Con ella, el agente lanza uno por issue, cada uno en su worktree y donde twb ve mejor sitio, y te dice cuál ha ido a cada máquina y por qué. Si nombras las máquinas («en linux-box y mac»), usa solo esas. También entiende los números de la lista lateral, como «el agente 4.3» o «el espacio 3». A cada agente le da su contexto y le pide un informe. Después acaba su turno, sin preguntar una y otra vez cómo van, y sigue cuando twb le escribe que uno ha terminado o cuando uno le contesta.

### Solo pregunta dónde si hay dudas
<!-- capability: agent-launch; requirement: the-orchestrator-asks-where-only-when-in-doubt -->

Con la skill, el agente lanza sin preguntarte dónde. Solo te pregunta antes, con las máquinas, su carga y la que recomienda, en estos casos:

- ninguna máquina con la carpeta puede empezar una tarea ya;
- las que pueden están muy cargadas;
- el trabajo necesita algo que quizá solo tenga alguna máquina, como comprobar una web en Safari, y no sabe cuál es;
- las carpetas con ese nombre son de repositorios distintos.

### La skill del kit no toca las tuyas
<!-- capability: agent-launch; requirement: the-kit-keeps-its-skill-up-to-date-and-touches-no-other -->

Al instalarse, el kit escribe la skill `twb-orchestrate` en la carpeta de skills de cada agente de la máquina que las usa, y la actualiza con cada versión. Las demás skills se quedan como estaban, también una tuya con ese mismo nombre: el instalador la respeta y lo dice. Si le pediste al kit que no tocara los ajustes de los agentes, no escribe ninguna, y si no puede escribirla, avisa y hace el resto de la instalación.

Desinstalar el kit quita su skill, salvo que esté en una carpeta compartida entre máquinas, como la de tus dotfiles; en ese caso se queda y la desinstalación lo dice.

### El kit rechaza abrir agentes por fuera de twb
<!-- capability: agent-launch; requirement: the-kit-refuses-an-agent-opened-around-twb -->

En una máquina con token de mensajes, si un agente intenta arrancar Claude Code, Antigravity o Copilot CLI en una ventana de tu tmux, o en otra máquina con `ssh`, el kit rechaza la orden sin preguntarte y le dice que use `twb-agent.sh launch`. Vale también si abre una ventana y teclea `claude` en ella.

El kit no rechaza una orden que:

- retoma una conversación, como `claude --resume`;
- contesta y termina sin abrir ninguna ventana;
- va a un servidor de tmux aparte, indicado con `-S` o `-L`;
- solo nombra esas palabras en un texto, como un mensaje o un commit.

Esas órdenes pasan por los permisos del agente como siempre. En una máquina sin token, donde `launch` no funciona, no se rechaza ninguna.

### Con un kit sin lanzamientos
<!-- capability: agent-launch; requirement: an-older-kit-launches-nothing-and-keeps-working -->

Una máquina con un kit anterior a esta función no puede lanzar agentes, y a los suyos no se les dice nada de lanzar. Todo lo demás sigue igual: listan, envían y responden mensajes como antes, y los agentes que abren sus mensajes salen en su equipo.

## Agentes de los paneles

### El agente de cada panel
<!-- capability: agent-providers; requirement: a-pane-names-the-agent-that-runs-in-it -->

El servidor central sabe qué agente corre en cada panel por su proceso: Claude Code, tanto si tmux lo ve como `claude` como si lo ve por su número de versión (`2.1.301`), que el panel muestra como `claude`, y Antigravity cuando tmux lo ve como `agy`. Un shell no ejecuta ninguno. El dictado, los mensajes entre agentes y el 📎 del terminal solo actúan sobre un panel que ejecuta un agente: en un shell no sale el 📎, un dictado nunca se envía solo y cerrarlo no copia ninguna orden para reanudar.

### La marca del kit
<!-- capability: agent-providers; requirement: the-kit-marks-the-agent-of-a-pane -->

El kit marca con su agente cada panel en el que corren sus hooks, junto a su estado y su conversación, y quita la marca con ellos. Así, un Claude Code lanzado desde un shell sin control de trabajos (por ejemplo, `zsh -c 'claude'`), que tmux ve como `zsh`, sigue siendo suyo al cerrarlo o recargarlo desde el panel: se copia su orden para reanudarlo. Lo que necesita el proceso vivo, como el dictado, sigue sin enviarse en ese panel.

### Un agente en espera
<!-- capability: agent-providers; requirement: the-waiting-state-is-named-for-any-agent -->

Un agente que ha terminado su turno, sin nada que responder, está en espera, con 🤖 como siempre, en el servidor central, en el panel y en el kit. Todo lo que trataba así a Claude Code (el dictado con «Enviar al terminar», los mensajes entre agentes, «Pendientes», las automatizaciones y las etiquetas) se comporta igual que antes.

### Las órdenes de siempre
<!-- capability: agent-providers; requirement: the-commands-typed-for-an-agent-do-not-change -->

Cada agente tiene sus órdenes para arrancar («Nuevo espacio» sobre una carpeta, una tarea, «Nuevo worktree», una automatización, un mensaje programado) y para reanudarse, tanto si se teclean en el shell como si se copian o si el shell las lee de un fichero, como hace con [las que llevan un texto](#arranque-de-los-agentes). Las de Claude Code son estas:

| Situación | Orden |
|---|---|
| Abrir una carpeta sin saltar permisos | `claude --permission-mode auto` |
| Una tarea en un worktree nuevo, saltando permisos | `claude --dangerously-skip-permissions --worktree <nombre>` y el prompt |
| Reanudar una conversación guardada | `cd <carpeta> && claude --resume <id>` |
| Reanudar sin id de conversación | `cd <carpeta> && claude --continue` |

Si la orden de las carpetas de una máquina no es un agente (por ejemplo, `nvim`), «Nuevo espacio» la teclea tal cual, y una tarea en esa máquina lanza Claude Code con sus opciones.

### Las cuentas de cada agente
<!-- capability: agent-providers; requirement: the-hub-keeps-each-agent-s-accounts-apart -->

Cada cuenta que guarda el servidor central es de un agente, junto a las demás cuentas de ese agente y a la que usa cada máquina. Las de Claude Code siguen donde y como estaban, sin migración: Ajustes › Claude Code las muestra como antes, cada máquina sigue en su cuenta, el cambio de cuenta, a mano o automático, funciona igual, y si se vuelve a desplegar la versión anterior del servidor central, encuentra las cuentas con las sesiones renovadas mientras tanto.

### Los datos del agente en tmux
<!-- capability: agent-providers; requirement: the-kit-publishes-an-agent-s-pane-data-under-agent-names -->

El kit publica en tmux, con nombres de agente y no de Claude, la conversación, la carpeta y la cuenta del agente de cada panel y los límites de uso de su status line (`@agent_session`, `@agent_cwd`, `@agent_account`, `@agent_rate_limits`), y lee de `@agent_limits_in_status` si el servidor central quiere los límites fuera de la status line. El servidor central lee solo esos nombres. Si tu status line es tuya (instalaste con `--skip-claude`) y copiaste el bloque de límites del kit, hay que copiarlo otra vez.

### La cuenta y los límites de Antigravity en tmux
<!-- capability: agent-providers; requirement: the-kit-publishes-agy-s-account-and-quota -->

Cada vez que pinta su status line, el `agy` de un panel dice al kit con qué cuenta de Google trabaja y cuánto le queda de sus cuatro límites. El kit publica el email en el panel (`@agent_account`) y, en una opción de toda la máquina (`@agent_quota`), una entrada por email con sus cuatro límites, la hora a la que se reinicia cada uno, el plan que dice `agy` y la hora de la lectura. Si en la misma máquina trabajan `agy` con dos cuentas, quedan las entradas de las dos; la de un email que no vuelve a leerse se guarda una semana. El servidor central solo lee esas entradas de las máquinas con un kit que ya trae las cuentas de Gemini: de una máquina con un kit anterior no lee nada, y las filas de Gemini siguen con las lecturas del propio servidor central.

### Las preguntas que un agente hace a la vez
<!-- capability: agent-providers; requirement: the-kit-publishes-the-questions-asked-at-once -->

Mientras un agente espera la respuesta a varias preguntas hechas a la vez, el kit las guarda en su panel de tmux (`@agent_questions`): cuándo las hizo y, en orden, el texto de cada una, su nombre si lo tiene, sus opciones, si admite varias respuestas y la respuesta que propone el agente, junto con lo que dice de todas ellas. De ahí salen las páginas de la tarjeta de una tarea. Funciona con Claude Code, Antigravity, que no pone nombre a sus preguntas, y Copilot CLI, que puede proponer respuestas y cuyo aviso sigue diciendo lo mismo que con una sola pregunta.

El kit las quita cuando el agente sigue, termina o sale del panel. No guarda nada si la pregunta es una sola o si todas juntas son demasiado largas para tmux: el estado del panel y su aviso son entonces los de cualquier pregunta.

### Aviso de una respuesta sola en Copilot CLI
<!-- capability: agent-providers; requirement: the-kit-says-when-a-lone-answer-of-copilot-cli-has-no-question -->

Si Copilot CLI hace varias preguntas a la vez y solo contestas una, su modelo recibe la respuesta sin saber a cuál corresponde, por ejemplo `User responded: 3`. El kit le añade entonces una nota: cuántas preguntas tenía el formulario, que solo se contestó una y que Copilot CLI no dice cuál. La nota llega también cuando la respuesta es un texto que parece llevar nombre, como «base=x».

En los demás casos no añade nada: con dos respuestas o más, que ya llegan con su nombre, con un formulario de una sola pregunta o con uno enviado sin respuestas, rechazado o cancelado.

### Actualizar el kit con los agentes en marcha
<!-- capability: agent-providers; requirement: updating-the-kit-keeps-the-agents-that-are-running -->

Al actualizar el kit de una máquina desde el panel, los Claude Code que estén corriendo siguen igual, sin reiniciarlos: conservan su 🤖, su carpeta (también un worktree), su cuenta y los límites de la máquina, y al cerrar uno se copia su `claude --resume` con su conversación. No queda ningún dato con los nombres de antes. Si un Claude Code repinta su status line justo mientras se actualiza el kit, se conservan tanto su lectura nueva como los límites de las demás cuentas. Volver a cargar el kit no cambia nada.

### Volver al kit anterior
<!-- capability: agent-providers; requirement: a-machine-can-go-back-to-the-previous-kit -->

Si una máquina vuelve al kit anterior, este lee los ficheros que dejó el nuevo como suyos: al recargar un panel desde tmux, o al restaurar los espacios con tmux-resurrect, reanuda cada Claude Code con su `claude --resume`. El servidor central deja de leer los datos del agente que el kit nuevo dejó en esa máquina, que el anterior nunca borra: un panel que vuelve a su shell muestra su carpeta, no la de un Claude Code que ya salió, ni su conversación, su cuenta o sus límites.

### Una máquina sin actualizar
<!-- capability: agent-providers; requirement: a-machine-on-the-previous-kit-keeps-its-states -->

Una máquina con el kit anterior a este cambio sigue mostrando los estados de sus paneles (🙋, 🔨, 🤖…). Hasta que actualices su kit desde el aviso de actualización del panel, el servidor central no recibe de ella el id de la conversación, la carpeta, la cuenta ni los límites de su Claude Code: al cerrarlo se copia `claude --continue`, la carpeta es la que ve tmux, y un panel que tmux ve como shell no tiene orden para reanudar ni botones de respuesta en sus notificaciones. Al actualizarlo, todo eso vuelve.

### Restaurar los espacios con su agente
<!-- capability: agent-providers; requirement: the-resurrect-restore-resumes-each-pane-s-agent -->

Cuando tmux-resurrect guarda los espacios, el kit apunta la conversación de cada panel que tiene una, con su agente. Al restaurarlos, cada panel se reanuda con la orden de su agente, desde la carpeta de su conversación: un Claude Code, con `claude --resume <id>`. Lo que guardó el kit anterior se restaura como Claude Code, como antes.

### Recargar en una carpeta con cualquier nombre
<!-- capability: agent-providers; requirement: a-folder-s-name-never-runs-when-its-pane-is-reloaded -->

Al recargar un agente o un terminal, cada panel arranca otra vez en la carpeta en la que estaba, tenga los caracteres que tenga su nombre, y nada de ese nombre se ejecuta. En una carpeta llamada `x#(touch marca)y`, que tmux leería como una orden, el shell nuevo o el Claude Code reanudado con su conversación arrancan en ella, y no se crea ningún fichero `marca`. Es así con el kit y sin él.

Tampoco se confunde de carpeta ni de panel: una cuyo nombre acaba en un salto de línea no se toma por la que se llama igual sin él, y un nombre que lleva dentro el identificador de otro panel no toca ese panel, cuyo programa sigue en marcha.

### La orden para reanudar lleva la carpeta entera
<!-- capability: agent-providers; requirement: a-folder-s-name-never-ends-inside-the-resume-command -->

La orden que reanuda un agente, tanto la que se ejecuta al recargar como la que se copia al cerrar o la que se teclea al restaurar los espacios, nombra su carpeta completa como una sola palabra, y nada del nombre queda suelto como si fuera otra orden. Con tabuladores, saltos de línea u otros caracteres de control en el nombre, la orden que se copia al cerrar entra en esa misma carpeta al pegarla en un shell. La que copia el panel no lleva ningún carácter de control.

En una carpeta corriente nada cambia: al cerrar un Claude Code de `/home/dev/shop` se copia `cd /home/dev/shop && claude --resume abc-123`.

### Solo se reanuda con un id de sesión válido
<!-- capability: agent-providers; requirement: only-a-well-formed-session-id-is-resumed -->

El kit y el panel solo ponen el id de una sesión en una orden si está hecho de letras, cifras, `.`, `_` y `-`, y no empieza por `-`. Con cualquier otro, el agente se reanuda como si no se conociera su sesión: si el id guardado de un Claude Code es `abc;touch marca`, al recargarlo o al pegar la orden copiada al cerrarlo se usa `claude --continue` en su carpeta, y el diálogo de cierre del panel dice que no hay ningún id de sesión guardado.

### Antigravity en un panel
<!-- capability: agent-providers; requirement: a-pane-running-agy-is-antigravity-s -->

Un panel en el que tmux ve `agy` ejecuta Antigravity, y el panel lo llama «Antigravity» donde nombra el agente de un panel. El dictado, los mensajes entre agentes y el 📎 del terminal funcionan en él como en un panel de Claude Code: una imagen subida con el 📎 pega su ruta en la caja de entrada de `agy`, que la muestra como adjunto pendiente.

### La conversación y la carpeta de Antigravity
<!-- capability: agent-providers; requirement: the-kit-records-agy-s-conversation-and-folder -->

En cuanto `agy` pinta su status line, también al retomar una conversación, el kit marca su panel como de Antigravity, con el id de la conversación y la carpeta. Así el servidor central lo reconoce aunque tmux vea el shell que lo lanzó, como con `sh -c 'agy; true'`: sus preguntas cambian el estado del panel y sus notificaciones traen los botones de respuesta.

Unos segundos después de que `agy` salga, el kit quita la marca, el estado, la conversación y la carpeta, sin esperar a ningún otro cambio en tmux, y el panel vuelve a ser un shell en su carpeta. Si en esos segundos recargas el agente, lo cierras con el atajo del kit o tmux-resurrect guarda los espacios, la conversación que ya salió no se reanuda, el aviso de cierre no la cuenta como un Antigravity abierto y no se guarda.

### Reanudar Antigravity con su conversación
<!-- capability: agent-providers; requirement: agy-is-resumed-with-its-conversation -->

Un panel con `agy` se reanuda con su conversación y en su carpeta, al cerrarlo desde el panel, al recargarlo y al restaurar los espacios con tmux-resurrect:

| Situación | Orden |
|---|---|
| Cerrar el agente desde el panel | Se copia `cd <carpeta> && agy --conversation <id>` |
| Cerrarlo sin id de conversación | Se copia `cd <carpeta> && agy -c` |
| Recargar el agente | El panel se reabre en su carpeta con `agy --mode auto --conversation <id>`, o con `agy --dangerously-skip-permissions --conversation <id>` si marcas «Saltarse los permisos» |
| Restaurar con tmux-resurrect | Se teclea `agy --conversation <id>` en la carpeta de la conversación |

Al recargar, el diálogo ofrece «Saltarse los permisos» como con Claude Code, también cuando lo único que se recarga es un `agy`.

### Lanzar Antigravity con su prompt
<!-- capability: agent-providers; requirement: agy-is-launched-with-its-prompt-and-permission-mode -->

Para lanzar Antigravity, twb ejecuta `agy` con su modo de permisos, `--mode auto` o, si el lanzamiento se salta los permisos, `--dangerously-skip-permissions`, y, si lleva prompt, `-i` y el prompt como una sola palabra entre comillas. El shell no lee nada del prompt: «borra $HOME y `ls`» llega a `agy` tal como se escribió. Cuando el servidor central ha preparado la carpeta, como un worktree nuevo, la línea empieza por `cd <carpeta> &&`. Nunca lleva `--worktree`.

| Situación | Orden |
|---|---|
| Una tarea con el prompt «arregla el login», sin worktree | `agy --mode auto -i` y el prompt, con las instrucciones que añade la tarea, entre comillas |
| La misma tarea en el worktree nuevo `fix-login`, sin hook de worktrees | `cd <repositorio>/.claude/worktrees/fix-login && agy --mode auto -i` y el prompt |

### Una orden que arranca agy es de Antigravity
<!-- capability: agent-providers; requirement: a-command-that-starts-agy-is-antigravity-s -->

Una orden cuyo programa es `agy`, por su nombre o por su ruta y con opciones o sin ellas, arranca Antigravity, y el servidor central le añade el modo de permisos y el prompt igual que a `claude`. Así, si el «Comando al abrir» de una máquina es `/usr/local/bin/agy --model fast`, abrir la carpeta «shop» desde «Nuevo espacio» sin saltarse los permisos teclea `/usr/local/bin/agy --model fast --mode auto`. Una orden que solo contiene esas letras, como `agyfetch`, no es Antigravity y se teclea tal cual.

### Los avisos de cerrar y recargar nombran el agente
<!-- capability: agent-providers; requirement: the-close-and-reload-texts-name-the-pane-s-agent -->

Los diálogos de cerrar y recargar del panel, y el aviso de cierre del kit en tmux, nombran el agente de cada panel del que hablan, «Claude», «Antigravity» o «Copilot», y cuentan los de cada tipo que se van a cerrar. De un agente con un Claude Code y un `agy` en sus paneles dicen que tiene abiertos un Claude y un Antigravity, y que al cerrarlo se copian las órdenes para reanudarlos; de uno con un Claude Code y un Copilot CLI, que tiene abiertos un Claude y un Copilot; y de uno con solo Claude Code dicen lo mismo que antes.

### La caja de entrada de Antigravity
<!-- capability: agent-providers; requirement: agy-s-input-box-is-read-from-its-screen -->

El servidor central encuentra la caja de entrada de `agy` en su pantalla: la fila que empieza por `>` entre las dos líneas horizontales del final del panel. La cuenta como vacía cuando solo tiene la pista gris del modo de `agy`, y la vacía con las mismas teclas que la de Claude Code. Una línea `📎 … media attached` justo encima de la caja es un adjunto que la caja tiene pendiente. Con esto sabe, por ejemplo, si puede entregarle un mensaje de otro agente.

### El kit configura Antigravity solo donde está instalado
<!-- capability: agent-providers; requirement: the-kit-wires-agy-only-where-it-is-installed -->

Si la máquina tiene `agy`, instalar o actualizar el kit añade al `hooks.json` de `agy` una entrada `tmux-web-bridge`, que sustituye entera a la que hubiera, y apunta al kit la `statusLine` de su `settings.json`. Antes de cambiar cada fichero guarda una copia, y si no hay nada que cambiar no lo toca ni guarda copia. Tus otras entradas y ajustes se quedan como estaban. En una máquina sin `agy`, el kit no crea nada suyo, ni siquiera `~/.gemini`. Desinstalar el kit desde el panel quita la entrada y la `statusLine` que apunta al kit.

### Claude Code sigue igual junto a Antigravity
<!-- capability: agent-providers; requirement: a-claude-code-pane-works-as-before-next-to-agy -->

En una máquina que también ejecuta `agy`, todo lo que el servidor central, el panel y el kit hacen con un panel de Claude Code sigue como antes: sus estados, sus notificaciones y la orden para reanudarlo son las mismas.

### Copilot CLI en un panel
<!-- capability: agent-providers; requirement: a-pane-running-copilot-is-copilot-cli-s -->

Un panel ejecuta GitHub Copilot CLI cuando tmux ve en él `copilot`, o cuando ve `node` y el título del panel es el que pone Copilot CLI: «GitHub Copilot», solo o detrás del nombre de la sesión, como «Fix the login - GitHub Copilot». Así se reconoce también uno que arrancas a mano, y otro programa de `node`, como un servidor de desarrollo, no se confunde con él. El panel lo llama «GitHub Copilot CLI» donde nombra el agente de un panel, y muestra `copilot` como su orden. El dictado, los mensajes entre agentes y el 📎 del terminal funcionan en él como en un panel de Claude Code.

### La marca de Copilot CLI, desde que arranca
<!-- capability: agent-providers; requirement: the-kit-marks-a-copilot-cli-pane-from-its-start -->

En cuanto Copilot CLI pone su título, antes de cualquier mensaje, el kit marca su panel como suyo y en espera (🤖), y el panel ya lo lista como de Copilot CLI. La sesión y la carpeta las apunta cuando empieza la sesión, con el primer mensaje.

Unos segundos después de que `copilot` salga, aunque no haya recibido ningún mensaje, el kit quita la marca, el estado y la sesión. Un cambio de título en cualquier otro panel, como el de un shell que lo pone en cada prompt, no cambia nada.

### Reanudar Copilot CLI con su sesión
<!-- capability: agent-providers; requirement: copilot-is-resumed-with-its-session -->

Un panel con `copilot` se reanuda con su sesión y en su carpeta, al cerrarlo desde el panel, al recargarlo y al restaurar los espacios con tmux-resurrect: con `--resume=<id>` o, si no se conoce la sesión, con `--continue`, que retoma la última de la carpeta.

| Situación | Cómo se reanuda |
|---|---|
| Con la sesión conocida | En su carpeta, con `copilot --resume=<id>` |
| Sin ningún mensaje todavía y arrancado sin `--resume` | En su carpeta, con `copilot --continue` |

De un Copilot CLI reanudado con `--resume=<id>`, también a mano, el kit conoce la sesión desde que arranca. Así, recargar el agente dos veces seguidas sin escribir nada vuelve a la misma sesión, no a la última de la carpeta.

### Recargar un panel de Copilot CLI
<!-- capability: agent-providers; requirement: a-reload-closes-copilot-before-it-opens-it-again -->

Al recargar el agente, el kit deja que Copilot CLI se cierre por sí mismo antes de volver a abrirlo, para que la sesión reanudada no pregunte si está en uso. El panel sigue abierto mientras tanto, también cuando `copilot` es la propia orden del panel, sin un shell debajo.

Si marcas «Saltarse los permisos», Copilot CLI se abre otra vez con todos los permisos concedidos (`--yolo`). Si no, arranca en su modo normal, que pregunta: Copilot CLI no tiene un modo automático como el de Claude Code.

### Lanzar Copilot CLI con su prompt
<!-- capability: agent-providers; requirement: copilot-is-launched-with-its-prompt-and-permission-mode -->

Para lanzar Copilot CLI, twb ejecuta su orden y, si lleva prompt, `-i` y el prompt como una sola palabra entre comillas. Sin saltarse los permisos, `copilot` arranca en su modo normal, que pregunta. Si el lanzamiento se los salta, la línea lleva `COPILOT_ALLOW_ALL=true` y `--yolo`, y `copilot` empieza con el prompt sin preguntar siquiera si te fías de la carpeta. Cuando el servidor central ha preparado la carpeta, como un worktree nuevo, la línea empieza por `cd <carpeta> &&`. Nunca lleva `--worktree`.

Por ejemplo, una tarea con el prompt «arregla el login» en una máquina cuyo «Comando al abrir» es `copilot` ejecuta `NODE_OPTIONS=--title=copilot copilot -i 'arregla el login'`.

### Copilot CLI arranca con su propio nombre
<!-- capability: agent-providers; requirement: the-hub-starts-copilot-under-its-own-name -->

La línea que arranca Copilot CLI lleva delante `NODE_OPTIONS=--title=copilot`, para que tmux vea el panel como `copilot` desde el principio y no como `node`. Si el «Comando al abrir» de la máquina ya define `NODE_OPTIONS`, por ejemplo `NODE_OPTIONS=--max-old-space-size=4096 copilot`, se conserva el suyo y no se añade otro.

### Una orden que arranca copilot es de Copilot CLI
<!-- capability: agent-providers; requirement: a-command-that-starts-copilot-is-copilot-cli-s -->

Una orden cuyo programa es `copilot`, por su nombre o por su ruta, con opciones o sin ellas y con variables de entorno delante o sin ellas, arranca Copilot CLI, y el servidor central le añade el modo de permisos y el prompt igual que a `claude`. Así, con `~/.local/bin/copilot --model gpt-5`, una tarea añade `-i` y su prompt después de esas opciones.

### La caja de entrada de Copilot CLI
<!-- capability: agent-providers; requirement: copilot-s-input-box-is-read-from-its-screen -->

El servidor central encuentra la caja de entrada de `copilot` en su pantalla: las filas entre las dos últimas líneas horizontales del panel, cuando la primera empieza por `❯`, o por `!` en su modo de shell. La vacía con las mismas teclas que la de Claude Code. Un permiso o una pregunta en pantalla no cuentan como caja de entrada. Una imagen o un texto pegado largo en la caja, como `[image: red.png]` o `[Paste #1 - 40 lines]`, es un adjunto que la caja tiene pendiente.

### El kit configura Copilot CLI solo donde está instalado
<!-- capability: agent-providers; requirement: the-kit-wires-copilot-cli-only-where-it-is-installed -->

Si la máquina tiene `copilot`, instalar o actualizar el kit escribe sus hooks en un fichero propio, `hooks/tmux-web-bridge.json`, dentro de la carpeta de Copilot CLI (`$COPILOT_HOME` o, si no está definida, `~/.copilot`), y añade su skill `twb-orchestrate`. No toca nada más de ella: tus otros hooks y tus skills se quedan como estaban. En una máquina sin Copilot CLI, o si le dijiste al kit que no tocara los agentes, no crea nada suyo, ni siquiera `~/.copilot`. Desinstalar el kit desde el panel quita ese fichero, salvo que lo compartas con tus dotfiles.

### La carpeta de Copilot CLI de cada máquina
<!-- capability: agent-providers; requirement: the-kit-finds-copilot-cli-s-folder-as-its-panes-do -->

El kit usa la misma carpeta de Copilot CLI que los paneles de la máquina: la que diga `COPILOT_HOME` en su propio entorno o, cuando lo instala el panel, en el tmux de la máquina. Si no es `~/.copilot`, la recuerda: una actualización posterior que no tenga esa variable, como la de un hook de git, actualiza los hooks en `~/work/copilot` sin crear `~/.copilot`, y desinstalar el kit quita de ahí su fichero de hooks y su skill.

### Los demás agentes siguen igual junto a Copilot CLI
<!-- capability: agent-providers; requirement: the-other-agents-work-as-before-next-to-copilot -->

En una máquina que también ejecuta Copilot CLI, todo lo que el servidor central, el panel y el kit hacen con un panel de Claude Code o de Antigravity sigue como antes: sus estados, sus notificaciones y las órdenes para reanudarlos son las mismas.

### La confirmación de cierre del kit, en cualquier tmux
<!-- capability: agent-providers; requirement: the-kit-s-close-confirmation-works-on-every-tmux-it-admits -->

Al cerrar con los atajos del kit un panel, un agente o un espacio con algún agente dentro, el kit pide confirmación en todas las versiones de tmux que admite, desde la 3.2, y dice qué se va a cerrar. Si respondes `y`, cierra solo eso, copia la orden para reanudar cada agente y te avisa: el servidor de tmux y los demás espacios siguen abiertos. Con `n`, con cualquier otra tecla o si cierras la ventana emergente, no se cierra ni se copia nada.

| Versión de tmux | Dónde dice qué se cierra |
|---|---|
| 3.3 o posterior | En el título de la ventana emergente: «Cerrar el agente «api»» |
| 3.2 | En la propia pregunta: «¿Cerrar el espacio «shop»? (y/n)» |

La confirmación se abre en el terminal desde el que cierras y se ajusta a su tamaño: en uno de 40 columnas y 12 filas la pregunta queda a la vista. También es así si tecleas a mano la orden de cerrar del kit y hay otro terminal más grande conectado al mismo tmux.

### Apuntar el estado de un agente nunca se queda esperando
<!-- capability: agent-providers; requirement: recording-an-agent-s-state-never-waits-without-end -->

Los procesos del kit apuntan el estado de los agentes por turnos, y ninguno espera el suyo sin fin, le pase lo que le pase a la carpeta donde se guardan los estados. El que no lo consigue se rinde sin que falle el hook del agente y no deja nada en marcha.

| Situación | Qué hace el proceso que espera |
|---|---|
| Se borra la carpeta de estados | La crea otra vez, apunta su estado y termina |
| No se puede escribir en la carpeta, o hay un fichero en su lugar | Se rinde en unos segundos |
| El turno no llega nunca, como con el disco lleno | Se rinde a los 10 segundos, más o menos, por muy cargada que esté la máquina, y no libera el turno de otro proceso |
| Otro proceso murió sin liberar su turno | Se queda con el turno a los dos segundos, más o menos, y apunta su estado |

Si `agy` sale de un panel mientras no se puede escribir en la carpeta, el kit quita su marca del panel cuando se puede escribir otra vez.

### La marca sigue mientras el agente trabaja
<!-- capability: agent-providers; requirement: a-running-agent-keeps-its-mark-whoever-starts-the-kit -->

Mientras Antigravity o Copilot CLI corren en un panel, este conserva su marca, su estado, su conversación y su carpeta, en macOS igual que en Linux. También es así cuando es el propio agente quien pone en marcha el kit, al pintar su status line o al ejecutar uno de sus hooks.

Así, en un Mac, un `agy` que repinta su status line varias veces mientras responde sigue saliendo en el panel con la mascota de Antigravity, en la postura de lo que hace en cada momento. Un Copilot CLI que usa varias herramientas en un turno sale trabajando (🔨) hasta que acaba, y entonces, terminado (✅). Unos segundos después de que `agy` salga y vuelva el shell, en el panel no queda nada suyo.

### Un agente recargado conserva su estado
<!-- capability: agent-providers; requirement: the-end-of-a-replaced-agent-leaves-the-new-one-s-state -->

Al recargar un Claude Code o un Copilot CLI con «Recargar agente», o con `tmux respawn-pane -k`, el anterior puede terminar de cerrarse cuando el nuevo ya ha arrancado en el mismo panel. Ese cierre tardío no borra nada del nuevo: el panel conserva su marca, su estado, su conversación y su carpeta. Así, un Claude Code recargado sale en espera desde el principio, y los mensajes que le mandan otros agentes se le entregan sin que nadie tenga que escribir antes en el panel.

| Quién termina su sesión | Qué queda en el panel |
|---|---|
| El agente anterior, con el nuevo ya en marcha | Lo del agente nuevo |
| El agente anterior, cuando el nuevo aún no ha dicho nada al kit | Nada del anterior |
| El propio agente del panel, por ejemplo con `/exit` | Nada |
| Un agente que se cerró y dejó solo un shell en su lugar | Nada |

### Un Copilot CLI recargado, antes de su primer mensaje
<!-- capability: agent-providers; requirement: a-copilot-cli-that-replaces-an-agent-is-marked-before-its-first-message -->

Un Copilot CLI que sustituye a otro agente en su panel sale con su marca, en espera y con la conversación que reanuda, aunque todavía no le hayas mandado ningún mensaje. Es así tanto si el agente anterior termina de cerrarse antes de que el nuevo ponga su título como si lo hace después.

Al volver a arrancar un panel con `tmux respawn-pane -k`, tmux conserva el título del agente anterior, y el kit no se fía solo de él. Si en el lugar de un Copilot CLI arranca otro programa, como un servidor web escrito en node, el panel queda sin marca, sin estado y sin conversación aunque el título siga diciendo «GitHub Copilot».

## Mascotas de los agentes

### Cada agente con su mascota
<!-- capability: agent-mascots; requirement: the-panel-draws-an-agent-s-state-as-its-mascot -->

Donde el panel muestra el icono de estado de un panel, un agente o un espacio como un elemento propio, como la lista lateral, las pestañas o «Pendientes», los estados pregunta, atención, terminado, trabajando y en espera se dibujan como la mascota del agente del panel, en la postura de ese estado: Clawd para Claude Code, el arco del logo de `agy` para Antigravity y, para Copilot CLI, la cabeza con gafas que enseña `copilot`. Así, un agente con Claude Code trabajando enseña a Clawd trabajando en lugar de 🔨, uno con `agy` terminado, la mascota de Antigravity en su postura de terminado en lugar de ✅, y uno con Copilot CLI que pregunta, la suya en la postura de pregunta en lugar de 🙋. Una sesión ssh sigue con 📡, y un panel sin estado no lleva mascota. Un terminal sin estado enseña [su propio icono](#el-icono-de-un-terminal).

### El icono de un agente y de un espacio
<!-- capability: agent-mascots; requirement: a-window-and-a-space-show-the-mascot-of-their-most-urgent-pane -->

Un agente muestra la mascota de su panel más urgente, en el estado de ese panel, y un espacio, la de su agente más urgente. Entre paneles con el mismo estado, decide el primero en el orden de tmux. En un agente con un Claude Code en espera en un panel y un `agy` que pregunta en otro, el icono es la mascota de Antigravity preguntando; en un espacio con un Claude Code trabajando y un `agy` en espera, es Clawd trabajando.

### El icono de un terminal
<!-- capability: agent-mascots; requirement: a-window-with-no-agent-shows-the-icon-of-a-terminal -->

Un terminal sin estado, como uno que solo tiene un shell, enseña el icono de un terminal donde un agente enseña su mascota: en su fila de la lista lateral, también en la de un espacio que solo tiene ese terminal, en la pestaña «Abiertos» de la búsqueda, en la cabecera del terminal abierto y en la cuadrícula. En la lista lleva su número en la esquina, como las mascotas, y no hace la fila más alta. Un lector de pantalla lo lee como «Terminal».

El icono no se mueve y es siempre el mismo, con cualquier paleta, con las mascotas apagadas y sea lo que sea lo que corre en el terminal. Si arrancas Claude Code en él, su lugar lo ocupa Clawd dormido al empezar la sesión, y el icono vuelve cuando lo cierras.

No lo llevan un terminal de ssh, que sigue con 📡, ni un agente que aún no tiene estado, que no enseña ningún icono. Tampoco uno con un estado de un agente que no se conoce, que enseña a Clawd.

### Cada postura se distingue sin color
<!-- capability: agent-mascots; requirement: each-state-s-pose-is-told-apart-without-colour -->

Cada mascota tiene una postura para cada uno de los cinco estados, con una silueta propia que se reconoce sin su marca y sin sus colores: las cinco se distinguen también en una captura en gris, incluso al tamaño más pequeño, el de la lista lateral compacta. Los signos de los estados que esperan al usuario («?», «!» y «✓») van en un bocadillo del color que el panel da a ese estado en el resto de la interfaz; las «z» y la mitad de las chispas del martillo toman también ese color, y el cuerpo conserva los colores de su agente.

| Estado | Postura | Color |
|---|---|---|
| Pregunta | Ladeada, rascándose la cabeza, bajo un bocadillo con «?» | Malva |
| Pide atención | Saltando con los brazos en alto, bajo un bocadillo con «!» | Melocotón |
| Terminado | Con los brazos en V, bajo un bocadillo con «✓» | Verde |
| Trabajando | Golpeando un yunque con un martillo, que saca chispas a cada golpe | Amarillo, en la mitad de las chispas |
| En espera | Tumbada, con unas «z» que suben | Azul |

Así, en gris, un `agy` que pregunta y otro que pide atención se siguen distinguiendo: uno se ladea rascándose la cabeza y el otro salta con los brazos en alto. Un Clawd terminado lleva su «✓» en un bocadillo verde y la mitad de las chispas de uno trabajando son amarillas, y los dos siguen siendo naranjas.

### El número de cada agente, en una esquina
<!-- capability: agent-mascots; requirement: the-side-tree-s-window-rows-put-the-number-in-a-corner -->

En la lista lateral, la fila de un agente y la de un espacio de un solo agente empiezan por la mascota, dibujada en una caja cuadrada, con su número sobre la esquina superior izquierda. El número va separado del borde del elemento y de la barra que marca el agente actual, no tapa ninguna de las marcas de la mascota y no hace la fila más alta. Su forma depende de cuál sea:

- el número suelto de un espacio, como «3», va en un cuadradito translúcido, redondeado como la esquina del elemento. Es igual en la fila de un espacio de un solo agente y en la cabecera de los demás;
- el número completo de un agente, como «2.1», va en una etiqueta más ancha y casi opaca.

Así, en un espacio 1 «shop» con los agentes 1 y 2, la fila del 2, con Claude Code trabajando, empieza por Clawd con «1.2» sobre su esquina superior izquierda. Un espacio 3 «api» de un solo agente, con `agy` en espera, enseña «3» en su esquina y la mascota de Antigravity dormida junto al nombre. Un número largo, como «12.10», tapa parte de lo alto de la mascota, pero no el bocadillo de su «!», arriba a la derecha, tanto en la vista normal como en la compacta. En el agente abierto, la etiqueta queda libre de la barra del agente actual y del borde redondeado de la fila. Y en un agente desechable queda por encima del contorno discontinuo, que no cruza ninguna de sus cifras.

### La mascota se mueve, salvo con el movimiento reducido
<!-- capability: agent-mascots; requirement: the-mascot-moves-on-screen-and-stays-still-when-motion-is-reduced -->

La mascota repite en bucle su postura mientras está en pantalla, sin pedir nada al servidor central y sin trabajar mientras la página está oculta, y se mueve más deprisa y con más amplitud cuanto más urgente es su estado: la que pregunta o pide atención, rápido y mucho; la que trabaja, a un ritmo constante; la que ha terminado o está en espera, despacio y casi quieta. Así, junto a un Clawd que pide atención y salta varias veces, uno en espera solo respira. Si el sistema pide reducir el movimiento, muestra quieto un fotograma de su postura. En el tablero «Agentes» también están quietas las de las tareas del Inbox y de Done y las de un agente sin estado, así que solo se mueven las de las tareas de Doing.

### Lo que lee un lector de pantalla
<!-- capability: agent-mascots; requirement: the-mascot-names-its-agent-and-state-for-assistive-technology -->

Cada mascota es una sola imagen cuyo nombre accesible dice el agente y el estado, como «Claude Code: trabajando», «Antigravity: pregunta» o «Antigravity: pide atención». El emoji al que sustituye solo decía el estado.

### Sin agente conocido, Clawd
<!-- capability: agent-mascots; requirement: a-state-with-no-known-agent-shows-clawd -->

Un panel en un estado de agente cuyo agente el servidor central no puede saber, porque no lleva la marca del kit ni corre en él el proceso de un agente, enseña a Clawd: un kit anterior a la marca de agente solo tenía los hooks de Claude Code. Así, el panel terminado de una máquina con ese kit, en el que tmux ve un shell, muestra a Clawd en su postura de terminado.

### Dónde siguen los emojis
<!-- capability: agent-mascots; requirement: places-that-cannot-draw-a-mascot-keep-the-emojis -->

La barra de estado de tmux, las notificaciones del sistema, el título y el icono de la pestaña del navegador, y los textos que el panel escribe como etiqueta siguen con los emojis de estado: cuando un `agy` pregunta, la barra de tmux muestra 🙋 en su ventana y la notificación lleva su emoji, igual que con Claude Code.

### Apagar las mascotas en un dispositivo
<!-- capability: agent-mascots; requirement: the-mascots-can-be-turned-off-on-a-device -->

En ⚙️ Ajustes › Apariencia, entre los ajustes de «En este dispositivo», el interruptor «Mascotas de los agentes», encendido por defecto, decide si ese dispositivo dibuja las mascotas. Apagado, el panel de ese dispositivo vuelve a los emojis de estado en todos los sitios donde dibujaba una mascota, con el mismo nombre accesible, y en la lista lateral el número del agente flota sobre la esquina superior izquierda del emoji igual que sobre la mascota, sin que la fila cambie de alto.

| Estado | Emoji |
|---|---|
| Pregunta | 🙋 |
| Pide atención | 💬 |
| Terminado | ✅ |
| Trabajando | 🔨 |
| En espera | 🤖 |

Así, con el interruptor apagado, el agente 2 con `agy` terminado enseña ✅, que un lector de pantalla lee «Antigravity: terminado», con «2» encima. El ajuste solo vale para ese dispositivo: apagado en el móvil, el ordenador sigue con las mascotas, y las teclas del Stream Deck también.

### Veinte paletas de colores
<!-- capability: agent-mascots; requirement: the-mascots-come-in-20-numbered-palettes -->

Las mascotas se pueden dibujar en 20 paletas fijas, numeradas del 1 al 20 y cada una con su nombre. La 1, «Original», son los colores de siempre. Cada paleta cambia el cuerpo y los ojos de Clawd, y el degradado del arco de Antigravity, que va del pie izquierdo al derecho pasando por arriba, junto con sus ojos. La cabeza y los ojos de la mascota de Copilot CLI toman los colores del cuerpo y los ojos de Clawd en esa paleta, salvo en la 1, donde la cabeza lleva su propio morado, y sus gafas conservan siempre los suyos. Las herramientas, los bocadillos, las sombras, las chispas y las «z», y los colores de los estados, son los mismos en todas.

| N.º | Paleta | N.º | Paleta |
|---|---|---|---|
| 1 | Original | 11 | Nieve |
| 2 | Fuego | 12 | Atardecer |
| 3 | Océano | 13 | Aurora |
| 4 | Bosque | 14 | Cobre |
| 5 | Lavanda | 15 | Oro |
| 6 | Chicle | 16 | Cereza |
| 7 | Limón | 17 | Neón |
| 8 | Menta | 18 | Pastel |
| 9 | Medianoche | 19 | Desierto |
| 10 | Carbón | 20 | Hielo |

Así, con «Fuego», un Clawd trabajando tiene el cuerpo rojo y su martillo y su yunque siguen igual, y la cabeza de Copilot CLI toma ese mismo rojo con sus gafas de siempre; con «Océano», el arco de Antigravity va del cian claro en el pie izquierdo al azul profundo en el derecho. Los ojos se distinguen del cuerpo en todas las paletas y en todas las posturas: en las de cuerpo oscuro, como «Medianoche», «Carbón» y «Cereza», los ojos son claros.

### Cada espacio con su paleta
<!-- capability: agent-mascots; requirement: a-space-s-mascots-use-its-palette -->

Todas las mascotas que el panel dibuja para un panel, un agente o un espacio usan la paleta del espacio al que pertenecen, en todos los sitios: la lista lateral, las pestañas, la vista del agente abierto, «Pendientes», la cuadrícula, la paleta de ⌘K, el tablero «Agentes» y los detalles al pasar el ratón. Los espacios que se llaman igual comparten paleta, estén en la máquina que estén, así que un proyecto repartido entre varias máquinas lleva los mismos colores en todas. Un espacio cuyo nombre no tiene paleta usa la 1, y el selector de agente de un lanzamiento, que no pertenece a ningún espacio, también, aunque se abra desde un espacio con otra paleta.

Así, si el espacio «web» tiene la paleta 7 y el espacio «blog» nunca ha elegido una, las mascotas de «web» salen en «Limón» en todas partes y las de «blog», con los colores originales. Al cambiar la paleta de un espacio cambian a la vez sus mascotas de Clawd y de Antigravity. Con el interruptor «Mascotas de los agentes» apagado, el dispositivo sigue enseñando los emojis de estado, como si no hubiera paletas.

En un equipo de agentes, cada uno lleva la paleta de su propio espacio, no la del agente que lo lanzó. Si un agente de «shop», con la paleta 7, lanza otro en «blog», con la 3, y este lanza un tercero en el «shop» de otra máquina, el tablero enseña el primero y el tercero en «Limón» y el segundo en «Océano».

### Elegir la paleta de un espacio
<!-- capability: agent-mascots; requirement: the-space-menu-chooses-its-mascots-palette -->

El menú de un espacio, y el del agente o terminal de un espacio que solo tiene uno, junto a «Renombrar espacio», ofrecen «Colores de las mascotas», con un icono de línea como el de las demás opciones. Abre un diálogo con las 20 paletas, cada una con su número, su nombre y la mascota de cada agente dibujada en ella, con la actual marcada. Las mascotas de cada paleta se ven enteras dentro de su recuadro, también en un móvil estrecho. Al elegir una, el diálogo se cierra y las mascotas del espacio cambian de color, y cualquier otro dispositivo que lo esté enseñando lo ve al momento, sin recargar. Un lector de pantalla lee cada opción como «Paleta 7: Limón» y dice cuál es la elegida.

### Una elección para todas las máquinas
<!-- capability: agent-mascots; requirement: a-palette-is-chosen-for-every-machine-at-once -->

La paleta elegida en «Colores de las mascotas» vale para los espacios de ese nombre en todas las máquinas, sea cual sea la máquina desde cuyo menú se elija. Así, con un espacio «web» en dos máquinas, elegir la paleta 7 en el de una pone los dos en «Limón», y elegir después la 1 en el de la otra devuelve a los dos los colores originales. Cuando el panel enseña varias máquinas, el diálogo lo avisa bajo su título, como «web · en todas las máquinas»; con una sola, ahí solo pone el nombre del espacio.

### La paleta sigue al espacio
<!-- capability: agent-mascots; requirement: the-hub-keeps-each-space-s-palette-by-its-name -->

El servidor central guarda cada paleta en sus ajustes por el nombre del espacio, de modo que un espacio que vuelve con el mismo nombre después de reiniciar la máquina recupera la suya. Un espacio que se renombra mientras el servidor central está en marcha, desde el panel o con la tecla de tmux, se lleva su paleta, también si la máquina estaba desconectada en ese momento y el servidor central ve el nombre nuevo al reconectar.

Con espacios del mismo nombre en varias máquinas:

- los que conservan el nombre antiguo conservan también su paleta: si «web» está en dos máquinas con la paleta 7 y el de una pasa a llamarse «tienda», los dos siguen con la 7;
- si el nombre nuevo ya lo tiene un espacio de otra máquina con su paleta elegida, el renombrado toma esa: un «web» con la paleta 7, o sin ninguna, que pasa a llamarse «tienda» toma la 3 del «tienda» de la otra máquina, aunque esa máquina esté apagada o recién reiniciada y sin sus espacios restaurados. Si el «tienda» de la otra máquina no tenía paleta elegida, los dos quedan con la 7;
- quitar una máquina del panel no borra las paletas de sus espacios: el «web» de otra máquina conserva la suya, aunque se eligiera desde la que se ha quitado.

Aunque el servidor central vea varios cambios de nombre a la vez, cada espacio conserva la suya: si «blog» pasa a llamarse «notas» y «web» pasa a «blog», o si «web» y «blog» se intercambian el nombre, cada paleta sigue con su espacio, sea cual sea el orden en que tmux los liste. Volver a la paleta 1 devuelve los colores originales y borra lo guardado para ese nombre. Una petición con una paleta fuera del 1 al 20 o un espacio sin nombre no cambia nada.

### Las paletas elegidas antes, por máquina
<!-- capability: agent-mascots; requirement: the-palettes-chosen-by-machine-pass-to-the-names -->

Un servidor central que se actualiza desde una versión que guardaba las paletas por máquina y espacio conserva las ya elegidas, ahora para el nombre del espacio: si solo el «shop» de una máquina tenía la paleta 7, al arrancar la tienen los «shop» de todas. Si dos máquinas tenían paletas distintas para el mismo nombre, queda la de la máquina cuyas paletas cambiaron por última vez; una máquina cuyo identificador es un número entero cuenta como cambiada antes que las demás. Lo que se elija después de actualizar manda sobre lo que hubiera en la versión anterior, también al reiniciar.

## Agente de cada lanzamiento

### Elegir el agente al lanzar
<!-- capability: launch-agent; requirement: each-launch-dialog-offers-the-agent-to-start -->

Los diálogos que lanzan un agente ofrecen, junto a la opción de saltarse los permisos, cuál arrancar: Claude Code, Antigravity o GitHub Copilot CLI. Está en «Nuevo espacio», «Nuevo agente», el paso del repo, «Nuevo worktree», «Otra carpeta», «Nueva carpeta», el formulario de tarea, el de automatización, el de mensaje programado y el diálogo de la extensión, y lo que se lanza arranca el agente elegido, aunque el «Comando al abrir» de la máquina sea `claude`.

| Situación | Orden |
|---|---|
| Abrir la carpeta «shop» con Antigravity, sin saltarse los permisos | `agy --mode auto` |
| Abrirla con Antigravity, con «Saltarse los permisos» marcado | `agy --dangerously-skip-permissions` |
| Una tarea con Antigravity y el prompt «arregla el login», sin worktree | `agy --mode auto -i` y el prompt entre comillas, en un agente nuevo del espacio de la carpeta |
| Abrir la carpeta «shop» con GitHub Copilot CLI, sin saltarse los permisos | `NODE_OPTIONS=--title=copilot copilot` |

### La mascota de cada agente en el selector
<!-- capability: launch-agent; requirement: each-agent-of-the-selector-shows-its-mascot -->

El selector del agente es un desplegable con una opción por agente. Cerrado, enseña el agente elegido; abierto, los tres. Cada uno lleva junto a su nombre la mascota que el panel dibuja para ese agente: Clawd junto a «Claude Code», la de Antigravity junto a «Antigravity» y la de Copilot CLI junto a «GitHub Copilot CLI». Al elegir otro, la lista se cierra y el selector enseña su mascota y su nombre. Es el mismo desplegable en los diálogos que abren un espacio o un agente, en los formularios de tarea, de automatización y de mensaje programado, y en el diálogo de la extensión.

Las mascotas están despiertas, con los ojos abiertos y un movimiento tranquilo propio: no duermen, no les sube ninguna «z» ni llevan bocadillo, ni ponen la pose de ningún estado. Con «Mascotas de los agentes» apagado en el dispositivo, el selector del panel enseña solo los nombres. El diálogo de la extensión enseña siempre las mascotas, diga lo que diga ese ajuste del panel.

### El selector cabe en el diálogo
<!-- capability: launch-agent; requirement: the-agent-selector-fits-the-width-of-its-dialog -->

Cerrado, el selector enseña entero el agente elegido y, en su lista, todos los agentes, cada uno con su mascota y su nombre completo, dentro del ancho de la pantalla y sin deslizar hacia los lados, en cualquiera de 360 px de ancho o más. Tampoco se cortan la opción de saltarse los permisos ni los botones del diálogo que lo acompañan. En un móvil de 360 px, «Nuevo agente» enseña enteros «GitHub Copilot CLI», ya elegido, y «Saltarse los permisos», y en el formulario de tarea el selector cerrado y cada agente de su lista miden al menos 44 px de alto para el dedo. En un ordenador con una pantalla de 1280 px, el selector y, debajo, «Saltarse los permisos» caben enteros en los márgenes del diálogo de «Nuevo agente».

### Qué agente propone
<!-- capability: launch-agent; requirement: the-selector-proposes-the-folder-s-last-agent-else-the-machine-s -->

El selector propone el último agente que lanzaste desde este dispositivo en la carpeta del diálogo; si el diálogo aún no tiene carpeta, el último que lanzaste desde este dispositivo en esa máquina; y si no hay ninguno, el agente por defecto de la máquina. En un formulario, elegir una carpeta mueve el selector al agente de esa carpeta, mientras no lo hayas cambiado a mano.

Con varias máquinas y sin carpeta elegida, «Nuevo espacio» y los formularios del panel, como el de una automatización nueva, proponen el agente de la máquina en la que está el agente o terminal abierto o, si no, el de la primera que arranca uno; el diálogo de la extensión, el agente por defecto de la primera máquina conectada. El paso del repo ya tiene carpeta, así que propone el de esa carpeta.

La memoria es de cada dispositivo, y la extensión tiene la suya: si lanzaste Antigravity en `~/src/api` desde el móvil, el paso del repo sobre esa carpeta lo propone en el móvil, pero en el ordenador, desde el que nunca lanzaste ahí, propone el agente de la máquina.

### El agente por defecto de una máquina
<!-- capability: launch-agent; requirement: a-machine-s-default-agent-comes-from-its-comando-al-abrir -->

El agente por defecto de una máquina es el que arranca su «Comando al abrir», `claude`, `agy` o `copilot`, por su nombre o por su ruta y con opciones o sin ellas, y Claude Code si no arranca ninguno, como `nvim`. Un lanzamiento que no elige agente, por ejemplo desde una extensión aún sin actualizar, arranca el de la máquina: en una máquina con `agy`, una tarea arranca `agy` con su modo de permisos y su prompt, y en una con `copilot`, Copilot CLI con el suyo.

Si el agente elegido es el que arranca el comando de la máquina, se ejecuta ese comando con sus opciones; si es otro, la orden por defecto de ese agente. Así, en una máquina con `claude --model opus`, una tarea con Claude Code ejecuta `claude --model opus` con el modo de permisos y el prompt detrás, y una con Antigravity ejecuta `agy --mode auto -i` y el prompt, sin `--model opus`.

### Sin selector en una máquina sin agente
<!-- capability: launch-agent; requirement: a-session-dialog-on-a-machine-without-an-agent-command-shows-no-selector -->

En una máquina cuyo «Comando al abrir» no arranca ningún agente (otro programa, como `nvim`, o vacío para quedarse en el shell), «Nuevo espacio», «Nuevo agente», el paso del repo, «Otra carpeta», «Nueva carpeta» y «Temporal» no enseñan el selector y teclean ese comando tal cual. Mientras «Nuevo espacio» ofrece varias máquinas, el selector sale si alguna de ellas arranca un agente, y en las que no, se teclea igualmente su comando. «Nuevo worktree» y los formularios de tarea, de automatización y de mensaje programado lo ofrecen siempre.

### Un agente desconocido se rechaza
<!-- capability: launch-agent; requirement: an-unknown-agent-is-refused -->

Un lanzamiento, una tarea, una automatización o un mensaje programado que nombra un agente que el servidor central no conoce, como `gemini`, se rechaza con un mensaje que lo dice, y no se lanza ni se guarda nada: el tablero, por ejemplo, se queda como estaba.

### Lo guardado conserva su agente
<!-- capability: launch-agent; requirement: stored-launches-keep-their-agent -->

Una tarea del tablero «Agentes», una automatización y un mensaje programado guardan el agente con el que se guardaron y lo lanzan cada vez: una automatización con Antigravity arranca `agy` a su hora y al ejecutarla a mano, y al editar un mensaje programado el formulario lo enseña con su agente elegido. Lo que se guardó antes de esta funcionalidad, sin agente, lanza Claude Code como siempre, aunque el «Comando al abrir» de su máquina sea ahora `agy`. Las listas de automatizaciones y de mensajes programados enseñan el agente de cada uno.

### Los textos no dan por hecho que es Claude
<!-- capability: launch-agent; requirement: the-launch-texts-do-not-assume-claude -->

Los textos de los diálogos y de los ajustes que hablan del agente que se lanza dicen «el agente» o nombran el elegido, no «Claude»: el paso del repo pregunta dónde arranca el agente, y lo mismo dicen la ayuda de los permisos, «Temporal», el terminal o el espacio vacíos, «Recargar agente» (que habla de la configuración del shell y del agente) y la ayuda de Ajustes › Carpetas, Automatizaciones, Trello, GitHub y Extensión. Lo que solo tiene Claude Code, como sus cuentas, sus límites o sus ajustes, lo sigue nombrando.

## Sitio de cada lanzamiento

### Primero la carpeta, luego la máquina
<!-- capability: launch-place; requirement: launch-forms-choose-the-folder-first -->

El formulario de la tarea, «Nueva tarea», el de las automatizaciones, «Programar mensaje» y el diálogo de la extensión preguntan primero en qué carpeta y después en qué máquina. La lista de carpetas junta las de todas las máquinas conectadas, agrupadas como en «Nuevo espacio» (ver [Diálogo de «Nuevo espacio»](#diálogo-de-nuevo-espacio)): una carpeta que está con el mismo nombre en varias máquinas sale una sola vez, aunque cada una la guarde en un sitio distinto. Las que ya no están en el disco no salen.

Con varias máquinas, cada carpeta dice a su derecha cuál la tiene o cuántas son: bajo «projects» salen, por ejemplo, «blog», con «mac», y «shop» una sola vez, con «2 máquinas». Con una sola máquina, sale solo el nombre. Dos carpetas con el mismo nombre en la misma máquina, como un «shop» dentro de «projects» y otro dentro de «old», tienen cada una su fila bajo su grupo.

### Solo las máquinas que tienen la carpeta
<!-- capability: launch-place; requirement: the-machine-list-holds-the-machines-that-have-the-folder -->

Una vez elegida la carpeta, el campo de la máquina ofrece solo las máquinas conectadas que la tienen, en el orden del panel y cada una con sus tareas en curso y su límite. Debajo, el formulario enseña la ruta de la carpeta en la máquina elegida: «shop» puede estar en `/home/dev/shop` en «linux-box» y en `/Users/dev/code/shop` en «mac», y la tarea se lanza en la que ves.

Mientras no hay carpeta, el campo no ofrece ninguna máquina, pide «Elige primero la carpeta» y el formulario no se puede guardar.

### Propone la máquina menos cargada
<!-- capability: launch-place; requirement: the-machine-with-the-least-load-is-proposed -->

Al elegir una carpeta, el formulario propone, de las máquinas que la tienen, la que tiene ocupada una parte menor de su límite: con 3 tareas en curso de 10 en «linux-box» y 2 de 4 en «mac», propone «linux-box». Si empatan, la que tiene menos tareas en curso y, si también empatan en eso, la primera en el orden del panel. Una máquina cuya carga no se conoce va detrás de las demás. Si editas algo guardado en una máquina que ya no tiene su carpeta, esa máquina va la última.

Si la única que tiene la carpeta ha pasado su límite, la propone igual, con el recuento en rojo, y «Ejecutar ya» lanza en ella. La propuesta se hace al elegir la carpeta o al abrir el formulario con una ya puesta: si la carga cambia mientras está abierto, en el panel cambian los números, pero no la máquina elegida. El diálogo que enseñan otros programas, como el de la extensión, conserva también los números que leyó al abrirse.

### La máquina que eliges a mano se queda
<!-- capability: launch-place; requirement: a-machine-chosen-by-hand-stays -->

Si eliges a mano otra máquina que la propuesta, se queda aunque cambies de carpeta, siempre que también tenga la nueva. Si no la tiene, el formulario vuelve a proponer la menos cargada de las que sí. El agente propuesto sigue a la carpeta y a la máquina que se ven en cada momento.

### La carpeta recordada, en cualquier máquina
<!-- capability: launch-place; requirement: a-remembered-folder-is-found-on-any-machine -->

La carpeta que recuerda un formulario se vuelve a proponer mientras la tenga alguna máquina conectada, aunque la última vez fuera en otra que ahora no tiene conexión o que ya no la tiene. Si la última tarea del tablero «Producto» fue a «shop» en «linux-box» y esa máquina está sin conexión, la siguiente propone «shop» en «mac», si también está allí. La máquina se propone siempre por su carga.

Si ninguna máquina conectada tiene la carpeta, no sale ninguna elegida, salvo en «Nueva tarea», que propone la primera de la lista. Lo que cada dispositivo y la extensión recordaban de versiones anteriores sigue valiendo.

### Lo guardado conserva su sitio
<!-- capability: launch-place; requirement: what-is-saved-keeps-its-place -->

Al editar una tarea del Inbox, una automatización o un mensaje programado, el formulario enseña su carpeta y su máquina, y guardar sin tocarlas las conserva. Vale también si la máquina no está conectada, y entonces sale como «mac (sin conexión)», o si ya no ofrece esa carpeta. No hace falta esperar a que se lean las carpetas de las máquinas: se puede guardar antes de que lleguen y también si no se pueden leer.

Para llevarla a otra máquina que tenga la misma carpeta, basta con elegirla: una tarea del Inbox para «shop» en «linux-box» pasa a esperar para «mac», en la carpeta que «mac» tiene para «shop». Su máquina cuenta como elegida a mano, así que se queda al cambiar a otra carpeta que también tenga.

### Qué carpetas faltan en la lista
<!-- capability: launch-place; requirement: the-form-says-which-folders-are-missing -->

Debajo de la lista de carpetas, el formulario nombra las máquinas cuyas carpetas no ofrece y dice por qué: «No se listan las carpetas de mac porque no está conectada.», o que no se han podido leer, con el motivo. Las de las demás máquinas se pueden elegir igual. Si ninguna máquina conectada tiene carpetas, lo dice e indica que se añaden en Ajustes › Carpetas; si no hay ninguna máquina conectada, dice eso.

## Arranque de los agentes

### El texto de un lanzamiento llega entero
<!-- capability: agent-start; requirement: the-text-of-a-launch-reaches-its-agent-whole -->

Cuando el servidor central abre un agente con un texto (una tarea del tablero, una automatización, un mensaje programado, un worktree nuevo o un mensaje de otro agente que lo abre), el agente lo recibe entero, carácter por carácter, por largo que sea dentro de los límites del panel y por mucho que tarde en estar listo el shell de su terminal. Las comillas, las barras invertidas, `$HOME`, una orden entre acentos graves, las tildes y los saltos de línea llegan como los escribiste: el shell no interpreta nada.

Para conseguirlo, el servidor central deja la orden completa en un fichero de la máquina y en el terminal solo teclea una línea corta, de menos de 1024 bytes, que lo lee. Vale también para un hook de worktrees muy largo. Al salir del agente, el terminal sigue abierto, en el shell.

### El texto no se queda en la máquina
<!-- capability: agent-start; requirement: the-text-of-a-launch-is-not-left-on-the-machine -->

El fichero que lleva el lanzamiento solo lo puede leer tu usuario de esa máquina, y desaparece en cuanto el shell lo ha leído. Como el texto no se teclea, tampoco queda en el historial del shell ni en la pantalla del terminal.

Si ningún shell llega a leer el fichero, se borra al dar el lanzamiento por fallido. El que deje un servidor central que se paró a medias lo borra un lanzamiento posterior, cuando tiene más de un día. Si el fichero no se puede escribir, por ejemplo porque la carpeta temporal de la máquina no lo permite, el lanzamiento falla, el error dice que no se ha podido dejar el prompt en esa máquina y no se teclea nada.

### Un lanzamiento está hecho cuando su agente arranca
<!-- capability: agent-start; requirement: a-launch-is-done-only-once-its-agent-runs -->

Abrir el terminal no basta: un lanzamiento se da por hecho cuando el servidor central ha visto al agente en marcha en él durante un segundo. Si no llega a verlo, el lanzamiento falla y el error dice el motivo:

| Qué ha pasado | Cuándo falla |
|---|---|
| La orden termina sin arrancar el agente, por ejemplo porque `claude` no está instalado | En unos segundos |
| El terminal se cierra antes de que arranque el agente | Al cerrarse |
| El shell de ese terminal no lee la orden, por ejemplo porque se queda colgado al arrancar | A los 60 segundos |
| El agente no arranca | A los 60 segundos |
| El hook de worktrees que se ejecuta en el terminal no termina | A los 5 minutos, que son solo para el hook |

Si la orden ya estaba en el terminal, este sigue abierto para que veas qué ha pasado.

### Un lanzamiento fallido no arranca después
<!-- capability: agent-start; requirement: a-launch-that-failed-starts-no-agent-later -->

Si un lanzamiento falla porque el shell no ha leído la orden, o porque su hook de worktrees sigue en marcha, el servidor central retira la orden. Aunque después el shell esté listo o el hook termine, en ese terminal no arranca ningún agente, así que puedes reintentar el lanzamiento sin acabar con dos. La excepción es una máquina que no responde en ese momento: lo que ya tiene no se le puede retirar.

### Un programa que twb no reconoce
<!-- capability: agent-start; requirement: a-program-twb-does-not-recognise-counts-as-started -->

Si 60 segundos después de empezar la orden el terminal ejecuta un programa en el que twb no reconoce ningún agente, el lanzamiento se da por hecho con un aviso: «twb no ha reconocido el agente en el terminal: comprueba en él que ha arrancado». Pasa, por ejemplo, cuando el «Comando al abrir» de la máquina arranca Claude Code a través de otro programa, o cuando `claude` es un script tuyo en una máquina sin el kit.

En cambio, si quien espera es el propio shell del terminal, como con una función que pregunta algo y nadie contesta, el lanzamiento falla porque el agente no ha arrancado.

### Qué fue de un lanzamiento automático
<!-- capability: agent-start; requirement: an-unattended-launch-leaves-on-record-what-became-of-it -->

El servidor central apunta que está lanzando una automatización antes de abrir su agente. Si se para a medias, al volver a arrancar no la lanza otra vez: esa ejecución queda en su historial como error, con el motivo «El hub se reinició mientras lo lanzaba», y se envía una notificación push, como con cualquier otra que no se ha podido lanzar y con las mismas reglas que las demás notificaciones (ver [Notificaciones](#notificaciones)).

Si un lanzamiento se da por hecho con un aviso, el aviso se guarda con su resultado: lo ves en el historial de la automatización, o en la fila del mensaje en «Programados», junto a cuándo se lanzó.

### Una automatización no se junta con su agente anterior
<!-- capability: agent-start; requirement: an-automation-does-not-run-beside-an-agent-of-its-own-at-work -->

Una automatización se salta una ejecución mientras el agente de la última que se lanzó trabaja o espera algo de ti. También si lo hace el de una ejecución posterior que acabó en error con el terminal ya abierto, por ejemplo porque el servidor central se reinició o la máquina dejó de responder a mitad del lanzamiento. Así no acaban dos agentes suyos a la vez en la misma carpeta, por muchas ejecuciones que se hayan saltado o hayan fallado entretanto.

Solo cuentan los agentes de la máquina en la que se ejecuta ahora la automatización, y solo mientras siga en marcha el tmux en el que se abrieron. Si la cambias de máquina, o tmux se reinicia, la siguiente ejecución se lanza. El historial descarta primero las ejecuciones cuyo agente ya no hace falta mirar.

### Quien pide un lanzamiento no se queda esperando
<!-- capability: agent-start; requirement: who-asks-for-a-launch-is-not-left-waiting -->

- **«Ejecutar ya»**: al añadir o reintentar una tarea, la respuesta llega en 25 segundos como mucho. Si para entonces el agente no ha arrancado, dice que la tarea se está lanzando, y el tablero enseña cómo acaba: la tarjeta pasa a «Trabajando» cuando el agente arranca, o muestra el error.
- **Un worktree nuevo desde el panel**: si su hook se ejecuta en el terminal, el panel va a él mientras el hook trabaja y dice que el agente arranca cuando termine.
- **Automatizaciones y mensajes programados**: uno cuyo agente tarda en arrancar no retrasa a los demás a los que les ha llegado la hora. Con dos automatizaciones a las 09:00, la segunda abre su terminal en cuanto la orden de la primera está escrita en el suyo.
