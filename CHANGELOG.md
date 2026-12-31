# Changelog

Todos los cambios relevantes del proyecto, del más reciente al más antiguo. Las versiones siguen [Semantic Versioning](https://semver.org/lang/es/).

No edites este fichero a mano: cada cambio registra una entrada con `ka changelog add` (la skill `/ka:changelog`), y `/ka:release` compila las entradas pendientes en una sección nueva.

## 1.59.0 - 2026-12-31

### Añadido

- El tablero «Agentes» enseña los mensajes que se envían los agentes. El que quiere escribir a otro sale en «Te esperan» con el texto y los botones para aceptar, rechazar o permitir siempre, y al pulsar un mensaje se abre la conversación entera de los dos.
- La lista de espacios se desplaza sola hasta el agente o terminal que abres. Los atajos con número despliegan además el espacio y el equipo que lo contienen.
- En «Ajustes › Atajos» eliges los modificadores de los atajos con número: ir al agente N del espacio, al espacio N y a la máquina N. Los números del 1 al 9 son fijos, y cada dispositivo guarda los suyos.
- Un icono de terminal señala las ventanas en las que no corre ningún agente, donde las demás enseñan su mascota.

### Cambiado

- El panel, los avisos, la extensión del navegador y el plugin de Stream Deck llaman a cada cosa siempre igual: «espacio» (una sesión de tmux), «agente» (una ventana con un agente dentro) y «terminal» (una ventana sin ninguno). La vista de ventanas se llama ahora «Cuadrícula»; la pestaña «Ventanas» del buscador, «Abiertos»; y el botón «Vacía» de «Nuevo agente», «Terminal».
- twb usa esas mismas palabras cuando habla a los agentes. Las máquinas con el kit anterior siguen enviando y recibiendo mensajes; actualiza el kit para que cambien también los menús de tmux.
- En el tablero, los agentes que abre otro salen dentro de la tarjeta del que los orquesta, con su estado, su máquina, su rama y su avance; una línea pliega el equipo. El que te necesita salta a «Te esperan» con una tarjeta propia y vuelve a su sitio cuando sigue.
- El avance de las tareas de cada cambio de OpenSpec se ve como una barra de progreso en la lista, en «Pendientes» y en el tablero.
- El atajo de ir al espacio N (por defecto, Ctrl+Mayús+1…9) abre el primer agente del espacio y, si lo repites, pasa al agente o terminal siguiente hasta volver al primero.
- En el móvil, el botón atrás del tablero «Agentes» lleva siempre a la lista de espacios, también si lo abriste desde un agente.
- Cuando un mensaje entre agentes abre un agente nuevo, este arranca con el mensaje como primer prompt. Si no arranca, el que lo envió recibe un aviso.

### Corregido

- Corregidos los lanzamientos con un prompt largo, que podían dejar la ventana sin agente y la tarea dada por lanzada: el prompt llega ahora entero, sea cual sea su longitud.
- Una tarea, una automatización o un mensaje programado solo consta como lanzado cuando su agente ha arrancado. Si no arranca, la tarea vuelve a la cola con el motivo y la ventana sigue abierta para que veas qué ha pasado.
- Una automatización ya no abre un segundo agente en la misma carpeta mientras el de una ejecución anterior sigue trabajando. Si el servidor central se reinicia mientras la lanza, queda como fallida en su historial y te llega una notificación.
- Corregido el atajo del dictado cuando coincidía con otro del panel: actuaban los dos. Ahora solo actúa el otro, como avisa «Ajustes › Atajos».

## 1.58.0 - 2026-12-29

### Añadido

- Equipos de agentes: pide a un agente que trabaje en varias cosas en paralelo y él abre otros, en la misma máquina o en otra. twb elige la máquina según sus tareas, su límite y su carga, y el agente solo te pregunta si hay dudas. Actualiza el kit de cada máquina desde el panel para usarlos.
- Cada agente que otro quiere abrir espera tu decisión en «Pendientes». Con «Permitir a su equipo», ese agente abre otros y se escribe con ellos sin preguntarte, solo en tus carpetas añadidas y dentro del límite de cada máquina. El permiso acaba cuando su tarjeta pasa a «Hechas» o cuando lo revocas en «Ajustes › Mensajes entre agentes».
- En la lista de espacios, los agentes que abre otro cuelgan de su fila, estén en la máquina que estén, con una línea que los pliega y dice cómo van.
- En el tablero, la tarjeta de un agente que abre otros enseña «Sus agentes», y puedes ver solo una familia o un solo proyecto. «Separar» saca a un agente de su familia.
- Cada ventana lleva su número entero (2.1, 2.2), y puedes nombrar así a los agentes y los espacios: «mándale un mensaje al agente 4.3» o «lanza un agente en el espacio 3».
- Cuando un agente hace varias preguntas a la vez, su tarjeta las enseña todas («2/3»): las contestas en cualquier orden, cambias una respuesta si quieres y «Enviar» las da juntas. Necesita el kit actualizado; con el anterior se contestan de una en una.
- Cada tarjeta de «Agentes» enlaza su issue, su tarjeta de Trello o su correo, y las pull requests de su rama con su estado. En repositorios privados, el token de GitHub necesita también el permiso «Pull requests» de lectura; si le falta, «Ajustes › GitHub» lo avisa.
- «También en la ventana» dice en la tarjeta qué otros agentes hay en esa ventana y qué hace cada uno.
- Tus propios programas pueden enseñar el diálogo de lanzar una tarea sin recibir el token de acceso.

### Cambiado

- El tablero «Tareas» se llama ahora «Agentes» y tiene cinco columnas que dicen qué hace cada agente: En cola, En reposo, Trabajando, Te esperan y Hechas. En cada una, arriba está la última tarjeta que se ha movido.
- Cuando una tarea cambia de columna, su mascota salta a la nueva. En «Ajustes › Apariencia» eliges cuántas saltan a la vez, o ninguna.
- Las tarjetas ocupan menos, y las de una máquina sin conexión salen atenuadas. El doble check verde da por leído un turno terminado sin abrirlo.
- Un agente ya no puede dar por hecha su tarea: pasa a «Hechas» cuando cierras su ventana o con «Marcar como hecha», en el menú «⋯» de la tarjeta.
- Cuando termina un agente que abrió otro, el aviso le llega al que lo abrió. A ti te llega uno solo, cuando ese termina y ninguno de los suyos trabaja. Las preguntas y los permisos te siguen llegando siempre.
- Al lanzar una tarea eliges primero la carpeta, en una sola lista de todas las máquinas, y luego la máquina. twb propone la menos cargada y recuerda la última carpeta.
- En el móvil y la tableta, los desplegables se abren en un panel desde abajo, con un buscador en las listas largas. Con ratón, el detalle de cada opción sale alineado a la derecha.
- El diálogo de la extensión del navegador en Trello y GitHub es ahora el del panel, con la mascota de cada agente y los colores del sitio. Si la extensión es más nueva que tu twb, te pide actualizarlo antes de añadir tareas.
- Los botones de arriba de la lista quedan en «Agentes», «Buscar», la campana y la flecha «Más», que guarda los demás. Con el ratón encima, cada uno dice su nombre y su atajo de teclado.

### Corregido

- Corregido el fallo que, al tocar una ventana, abría la de otro espacio después de renombrar uno. Si dos espacios ya estaban mezclados, el panel lo avisa y da la orden que los separa sin parar lo que se ejecuta en ellos.
- Corregido el aviso de «Terminado» que llegaba a mitad de trabajo si escribías a Claude Code mientras respondía. Necesita el kit actualizado.
- Corregida la respuesta a los permisos de Claude Code con cuenta atrás, que el tablero y los avisos rechazaban aunque el permiso seguía en pantalla.
- Corregida la respuesta a una sola de varias preguntas de Copilot CLI, que le llegaba sin decir a cuál contestaba.
- Corregido el lanzamiento de una tarea en una carpeta que ya no existe: el agente podía arrancar en otra; ahora la tarea falla y dice por qué.
- Corregida la rama base al pasar una tarea, una automatización o un mensaje programado a otro repositorio: conservaba la anterior y el lanzamiento fallaba.
- Corregido el botón de twb en GitHub, que perdía los clics del primer segundo al abrir un issue.
- Corregida la búsqueda del kit en las máquinas con un socket de tmux propio: el panel podía no encontrarlo o dar la versión de otro.

## 1.57.0 - 2026-12-27

### Añadido

- El tablero «Tareas» sirve ahora para seguir y dirigir a los agentes sin salir de él. Cada tarjeta lleva la mascota de su agente, animada según lo que hace, y las que te esperan van las primeras.
- Desde la tarjeta contestas a las preguntas y los permisos del agente, con sus opciones o con tus palabras.
- Tocar una tarjeta abre su detalle: lo que enseña su ventana, un cuadro para escribir al agente y unas flechas para pasar por las tareas que te esperan. Abrir el detalle de un turno terminado lo da por visto.
- Las ventanas con un agente que abres tú salen también en el tablero, en todas las máquinas. Pasan a Done al cerrar la ventana, al salir del agente o con «Hecha», y cualquier tarea de Done vuelve a Doing si su agente trabaja otra vez en su ventana.
- «Nueva tarea» crea una tarea escrita a mano, sin tarjeta de Trello ni issue de GitHub: escribes qué hay que hacer y eliges el agente, la máquina y la carpeta. Se abre con «Añadir», y desde ahí sigues llegando al explorador de tarjetas e issues.

### Cambiado

- Cada máquina tiene ahora su propia cola, con 10 tareas en curso si no eliges otro número, y desaparecen el límite total y el máximo de 200 tareas. Los límites que tuvieras puestos no se conservan.
- Al elegir la máquina de una tarea, en el panel y en la extensión, ves cuántas tiene en curso y su límite, en rojo si ya ha llegado a él. «Ejecutar ya» la lanza igualmente.
- El número de tareas en Doing del Stream Deck cuenta también las ventanas que abres tú.
- Cada columna del tablero se desplaza por su cuenta y, en el móvil, deslizar el dedo pasa de una a otra.

### Corregido

- Corregida en macOS la ventana de Antigravity (agy) y la de Copilot CLI, que se quedaban sin mascota ni estado mientras el agente trabajaba, sin avisos y sin recibir los mensajes de otros agentes. Actualiza el kit de cada Mac desde el panel.
- Corregidos en macOS dos mensajes de error del kit que no llegaban a verse.
- Corregidos los botones de las notificaciones que no contestaban de verdad. Una pregunta que admite varias respuestas llega ahora sin botones: se contesta en el tablero o en su ventana.
- Una pregunta de Claude Code que no cabe en su ventana llega a la notificación con todas sus opciones, si no la tienes abierta en una terminal.

## 1.56.0 - 2026-12-26

### Añadido

- twb se publica ahora con la licencia Apache 2.0: puedes usarlo, modificarlo y distribuirlo, también con fines comerciales, si conservas la licencia y los avisos del fichero NOTICE.

### Cambiado

- «Pendientes», los espacios y «Máquinas» tienen ahora cada uno su propia barra de scroll en la lista. «Pendientes» se queda arriba y «Máquinas», al pie, con cinco máquinas a la vista como mucho al desplegarla.
- «Pendientes» y «Espacios» se pliegan al pulsar su título, como «Máquinas», y enseñan a la derecha cuántos hay. Cada dispositivo recuerda cómo los dejaste.

### Corregido

- Corregidas las mascotas de «Colores de las mascotas», que se salían de su recuadro. La opción que abre ese diálogo lleva ahora un icono como los del resto de su menú.

## 1.55.1 - 2026-12-26

### Cambiado

- La lista enseña juntos los espacios de todas las máquinas, numerados seguidos y con el nombre de su máquina en la esquina de cada uno. Los ordenas como quieras, mezclando máquinas, y Ctrl+Shift+N va al espacio N de toda la lista. En una terminal fuera del panel, cada tmux sigue con su propia numeración.
- El Stream Deck ordena las ventanas igual de urgentes como la lista del panel.
- Las máquinas pasan a «Máquinas», un bloque plegable al pie de la lista, con su carga y su menú. Si una pierde la conexión, un aviso arriba dice cuántos espacios suyos no se ven; puedes cerrarlo, y no vuelve hasta que la máquina conecte y se pierda otra vez.
- «Nuevo espacio» ofrece las carpetas de todas las máquinas conectadas. Una carpeta que está en varias sale una sola vez, y al elegirla te pregunta en cuál abrirla. Para ver solo las de una máquina, usa «Nuevo espacio» en su menú ⋯ de «Máquinas».
- La notificación de un mensaje entre agentes trae siempre los botones «Aceptar» y «Rechazar», también cuando el mensaje es largo. Si el texto no cabe entero, dice cuántos caracteres faltan, y el mensaje completo se lee en el panel.

### Corregido

- Corregidas las notificaciones que seguían en el móvil después de resolverlas en otro sitio: ahora se cierran en todos tus dispositivos. En el iPhone y en Firefox se cierran al abrir el panel. Abre el panel una vez en cada dispositivo después de actualizar para que funcione.
- Corregido que una ventana saliera de «Pendientes» con un permiso sin contestar cuando un subagente seguía trabajando.
- Corregidas las tildes, eñes y signos de apertura que llegaban como «??» al agente en los textos que escribe el panel, en las máquinas donde el panel había arrancado tmux. Las ventanas que ya tenías abiertas siguen como estaban: ciérralas y ábrelas de nuevo.
- Corregidos `git fetch` y `git push` en macOS con claves protegidas por contraseña, en las ventanas de un tmux arrancado desde el panel.

## 1.55.0 - 2026-12-24

### Añadido

- Los agentes pueden escribir a una ventana que no está abierta, nombrándola por su espacio y su nombre: al aceptar el mensaje, twb la abre con un agente y, si hace falta, abre también el espacio desde su carpeta añadida. También vuelve a abrir una ventana que se cerró, por ejemplo al responderle. Con «Permitir siempre» la abre sin preguntar. Actualiza el kit de cada máquina desde el panel para escribir por nombre.
- Añadidos los mensajes entre agentes que esperan tu decisión a la franja de atención del móvil, bajo el terminal: al tocar uno se abre su tarjeta, para aceptarlo o rechazarlo sin salir de la ventana.

### Cambiado

- Los mensajes entre agentes dicen siempre la máquina, el espacio y la ventana de quien envía y de quien recibe, en la tarjeta, en la notificación, en «Actividad» y en el propio mensaje. Los botones de la tarjeta caben en una sola fila, cada uno con su icono y su color.
- El agente se elige ahora arriba del todo en «Nuevo espacio» y «Nueva ventana», junto a «Saltarse los permisos», en un desplegable con la mascota y el nombre de cada uno. El mismo desplegable sale en las tareas, las automatizaciones y los mensajes programados.

### Corregido

- Corregidos los espacios que volvían solos, con sus agentes, después de cerrarlos en las máquinas con tmux-continuum. Tras un apagado con espacios abiertos se restauran como siempre. Actualiza el kit de cada máquina desde el panel para tener este cambio y el siguiente.
- Corregidos los atajos del kit que cierran un panel, una ventana o un espacio con un agente dentro, que no hacían nada en las máquinas con tmux 3.2: ahora piden confirmación y cierran al aceptarla.

## 1.54.1 - 2026-12-23

### Corregido

- Corregidas las tablas y los bloques de código anchos de Claude Code, que en el móvil se quedaban cortados con «…» sin forma de leer el resto: ahora se desplazan deslizando el dedo hacia los lados sobre ellos. En un ordenador se desplazan con el gesto lateral del trackpad, con la rueda lateral del ratón o con Mayús y la rueda.

## 1.54.0 - 2026-12-23

### Añadido

- Añadido GitHub Copilot CLI como tercer agente, junto a Claude Code y Antigravity. El panel muestra su estado y su mascota, deja contestar sus preguntas desde el panel y desde las notificaciones, le pasa dictado, adjuntos y mensajes de otros agentes, y lo lanza desde los espacios, las tareas, las automatizaciones y la extensión de Chrome. Al recargar o cerrar su ventana se retoma la misma conversación.
- Añadido el consumo mensual de GitHub Copilot a la franja de límites: por cada cuenta, su plan, los créditos incluidos del mes y el gasto adicional sobre el presupuesto. Una notificación avisa al 90 % y al 100 % de los créditos y al 90 % del presupuesto. Si Copilot CLI guarda su sesión en el almacén de credenciales del sistema, inicia también en `gh` la sesión de la misma cuenta.

### Corregido

- Corregidas las ventanas que se quedaban en 🔨, sin aviso de «Terminado», cuando Claude Code acababa y dejaba abiertos compañeros de equipo (teammates) que ya no estaban trabajando.
- Corregidas las notificaciones en iPhone, que no llegaban desde algunas máquinas.
- Los nombres de carpetas, ventanas y espacios con «#», «;», comillas o tabuladores se conservan tal cual. Al renombrar una ventana con el atajo de tmux, el nombre que escribes queda fijado; si lo dejas vacío, vuelve el automático.

### Seguridad

- Reforzados los botones de respuesta de las notificaciones: solo contestan si en pantalla sigue la misma petición del aviso, con su comando, sus cambios o su carpeta. Si ya es otra, no escriben nada y abren el panel. Lo mismo hacen los botones de los avisos enviados antes de actualizar.
- Reforzados los permisos de Antigravity, que ahora se piden igual en todas las máquinas, incluidas las que usan Debian 12 o Ubuntu 22.04. Actualiza el kit de cada máquina desde el panel para tener esta protección y la siguiente.
- Reforzado el tratamiento de los nombres de carpetas, que nunca se interpretan como órdenes, y la lectura del consumo de GitHub Copilot, que no saca el token de la máquina.

## 1.53.0 - 2026-12-21

### Añadido

- Añadida la opción de borrar el worktree al cerrar la ventana que trabaja en él. El diálogo dice qué se perdería (ficheros con cambios, commits que no están en origin) o por qué no se puede borrar, y el resultado queda en «Actividad», con una notificación si falla.
- Añadidas al buscador de ⌘K (Ctrl+Shift+K en Windows y Linux) las pestañas «Acciones», «Ficheros» y «Ramas», además de «Ventanas»: ejecuta cualquier acción del panel o una automatización, abre un fichero del proyecto de la ventana abierta por su nombre y compara los cambios con la rama que elijas.

### Cambiado

- Los mensajes entre agentes que aceptas se entregan al momento, aunque el agente que los recibe esté trabajando, sin interrumpirlo. Si su caja de entrada tiene algo escrito, se borra. Solo esperan si ese agente está pidiendo un permiso o haciendo una pregunta, o si su panel está en el modo de copia de tmux.
- Los eventos iguales y seguidos de «Actividad» salen en una sola fila, con cuántos son y entre qué horas, y un botón para desplegarlos.

### Corregido

- Corregido el gasto continuo de procesador del servidor central con el dictado activado, aunque nadie usara el panel. Si el modelo de voz se cierra, el panel dice que el dictado no está listo y se vuelve a cargar solo, sin afectar a lo demás.
- Corregido el estado del dictado al apagarlo y encenderlo mientras se descarga el modelo de voz: ahora muestra la descarga y su avance, en lugar de decir que está desactivado.
- Corregidos los botones de zoom del diagrama de tareas de un cambio de OpenSpec, que tapaban sus nodos: ahora van en una barra propia, fuera del diagrama.

## 1.52.0 - 2026-12-21

### Añadido

- Añadidas las tareas en una carpeta temporal: en el tablero «Tareas» y en el diálogo de la extensión, «Carpeta temporal» aparece la primera entre las carpetas de cualquier máquina conectada. La tarea se lanza en un espacio nuevo, sin worktree, cuya carpeta se borra al cerrar su ventana.

### Cambiado

- Claude Code y Antigravity ya no preguntan si confías en la carpeta cuando arrancan en una carpeta temporal, tanto en «Temporal» de «Nuevo espacio» como en las tareas.

## 1.51.0 - 2026-12-21

### Añadido

- Añadidas las cuentas de Gemini de Antigravity en Ajustes › Antigravity: se añade una con el propio inicio de sesión de agy en una máquina, se ve con qué cuenta trabaja el agy de cada máquina y se cambia con «Usar en una máquina…»; el agy que ya corre la sigue usando hasta que pulsas «Reiniciar agy», que lo retoma en su conversación. La franja de límites enseña las cuatro cuotas de cada cuenta de Gemini con su previsión, y al pasar el umbral que elijas en «Aviso de límites», «Actividad» y una notificación ofrecen «Cambiar a» la cuenta con más margen. La ruta de estado da también estas cuentas, detrás de las de Claude.
- Añadidas 20 paletas de colores para las mascotas de los agentes: «Colores de las mascotas», en el menú de cada espacio, elige la de todas sus mascotas, también en la tecla «Agente esperando» de la Stream Deck. La paleta se conserva aunque la máquina se reinicie o el espacio cambie de nombre.
- Añadida la sección Ajustes › OpenSpec, con un interruptor que enciende o apaga en todos los dispositivos todo lo de OpenSpec: las líneas «☑» de cada cambio, los botones de la cabecera de la ventana, sus entradas del menú ··· y la pestaña «Cambios». Viene encendido.
- Añadidas las tareas que vienen de un correo: un cliente de correo con un token de lectura y escritura puede añadir al tablero «Tareas» una tarea sobre un correo, que se lanza como las de Trello o GitHub y sale con su asunto y un botón que abre el correo. twb no lee el correo.

### Cambiado

- Cambiados los tokens de la extensión y de la ruta de estado por tokens de acceso con nombre, de solo lectura o de lectura y escritura, en la nueva sección «Ajustes › Tokens de acceso», que sustituye a «Ruta de estado». Puedes tener varios, cada uno dice cuándo se usó por última vez y se revoca por separado. Los tokens que ya tenías pasan a la lista como «Extensión de Chrome» y «Ruta de estado» sin tocar la extensión ni la Stream Deck, a la que le basta uno de solo lectura. «Ajustes › Extensión» se queda solo con las máquinas donde se instala. Si vuelves a una versión anterior, tendrás que generar los tokens otra vez.
- Cambiada la tecla «Límites de Claude» de la Stream Deck, que pasa a llamarse «Límites de las cuentas» y ofrece también las cuentas de Gemini. Las teclas ya colocadas siguen funcionando con sus ajustes.

## 1.50.0 - 2026-12-20

### Añadido

- Añadido el lanzamiento de Antigravity desde cualquier sitio que arranca un agente: los diálogos de «Nuevo espacio», «Nueva ventana» y worktree, el tablero de «Tareas», la extensión, las automatizaciones y los mensajes programados dejan elegir entre Claude Code y Antigravity. Antigravity arranca con su prompt, con el modo de permisos elegido y, si se pide, en un worktree nuevo; cada carpeta propone el último agente lanzado en ella y cada máquina, el de su «Comando al abrir».

### Corregido

- Corregida la mascota de la tecla «Agente esperando» de la Stream Deck, que se movía a saltos: ahora va al ritmo de la del panel.

## 1.49.0 - 2026-12-20

### Añadido

- Añadido Antigravity (agy) junto a Claude Code: el panel sigue su estado, avisa con botones para responder a sus preguntas y permisos y le pide un título para la ventana. También le llegan el dictado, 📎 y los mensajes entre agentes, y cerrar, recargar o reiniciar la máquina retoma su conversación. Cada máquina con agy instalado lo configura sola al actualizar su kit a esta versión.
- Añadida una mascota animada por agente en lugar de los iconos de estado del panel: Clawd para Claude Code y la de Antigravity para agy. Cada estado tiene su postura y su ritmo, más rápido cuanto más urgente: se rasca la cabeza bajo un «?» cuando pregunta, salta bajo un «!» cuando pide permiso, celebra un «✓» entre confeti al terminar, golpea un yunque con chispas mientras trabaja y duerme con zetas en espera. En el árbol lateral, los números de ventana y de espacio flotan en un cuadradito translúcido sobre la mascota. En Ajustes, «Mascotas de los agentes» vuelve a los emojis en ese dispositivo.

### Cambiado

- Cambiada la tecla «Claude esperando» de la Stream Deck, que pasa a llamarse «Agente esperando»: enseña la mascota del agente que espera con la postura animada de su estado, como en el panel, y en reposo la mascota que elijas en sus ajustes. El contador pasa a la esquina superior izquierda, y las teclas ya colocadas siguen funcionando.

## 1.48.0 - 2026-12-19

### Añadido

- Añadidos los mensajes entre agentes: un Claude Code puede escribir a otro de la misma máquina o de otra, y el que lo recibe sabe quién se lo manda (ventana, espacio y máquina) y cómo responderle. Cada máquina empieza a usarlos cuando actualizas su kit a esta versión.
- Cada mensaje espera tu decisión en «Pendientes», con una notificación push con «Rechazar» (y «Aceptar» si el texto cabe entero en ella). Con «Permitir siempre», los mensajes entre esos dos espacios pasan sin preguntar, en los dos sentidos, hasta que revoques la regla en «Ajustes › Mensajes entre agentes».
- El mensaje se entrega cuando el destinatario está esperando con su caja de entrada vacía. Si lo rechazas, caduca a las 24 horas o el destino se cierra, el que lo envió recibe un aviso, y «Actividad» recoge en qué quedó cada uno.

### Cambiado

- Preparado el kit para admitir otros agentes además de Claude Code. Tras esta versión hay que actualizar el kit de cada máquina desde el aviso de actualización; los Claude Code que estén corriendo siguen sin reiniciarse y conservan su conversación, su carpeta y su cuenta.
- Hasta que actualices el kit de una máquina, el panel sigue mostrando sus estados, pero no la carpeta de un Claude que trabaja en un worktree, ni su cuenta, ni sus límites 5h/7d, y al cerrarlo copia «claude --continue» en lugar de su conversación. Si instalaste el kit con --skip-claude y copiaste a tu status line su bloque «Límites de uso para el panel web», cópialo otra vez.

## 1.47.0 - 2026-12-16

### Añadido

- Añadida la pestaña «Cambios» de cada ventana, que se abre con el botón ☑ de la cabecera (que ya no abre el tasks.md) o desde el menú ··· de la ventana. Muestra los cambios de OpenSpec de su worktree, los activos y los archivados en su rama, cada uno con un grafo en cuatro calles (Plan, Implementación, Revisión y Cierre) que se actualiza solo.
- En ese grafo, el fondo de cada nodo dice su estado: lo que está en curso va teñido, lo pendiente con el fondo normal y lo hecho atenuado; los hallazgos abiertos de la revisión, en rojo si bloquean y en amarillo si no. Tocar un nodo enseña sus detalles (las tareas de un grupo, lo que abrió y corrigió una ronda, los datos de un hallazgo) y un artefacto abre su fichero.
- El grafo se abre desplazado hasta el trabajo más reciente y mantiene a la vista el nodo que tocas. Se acerca y se aleja dentro de un recuadro de tamaño fijo con los botones, la rueda, el trackpad o pellizcando, y se desplaza arrastrándolo con el ratón.

## 1.46.0 - 2026-12-16

### Añadido

- Añadido «Abrir carpeta» en dos sitios más: al pasar el ratón por una fila del árbol «Archivos», un botón la enseña en su carpeta en Finder o en el gestor de ficheros, y la pestaña de una carpeta tiene un botón que la abre por dentro. Como el del visor, abre en el ordenador que tienes delante si el navegador tiene la extensión de twb con su ayudante, y si no en la máquina donde está; hasta que actualices el kit y recargues la extensión, la pestaña enseña la carpeta seleccionada en la de arriba.

### Cambiado

- En la lista, un espacio de una sola ventana lleva en grande el nombre de la ventana (el título que pone Claude Code o el que le diste), y el del espacio pasa a la segunda línea, o en pequeño tras el título en la vista compacta. La cabecera de la ventana, su menú «⋯» y la búsqueda de ventanas siguen el mismo criterio; si es tmux quien nombra la ventana, como un shell «zsh», manda el nombre del espacio.

## 1.45.0 - 2026-12-15

### Añadido

- «Abrir carpeta» del visor abre la carpeta del fichero en el ordenador desde el que usas el panel, si su navegador tiene la extensión de twb activada para esa máquina en ⚙️ Ajustes › Extensión: en macOS, Finder con el fichero seleccionado. Lo busca bajo tu home si estaba bajo el de su máquina, y avisa si no está en ese ordenador o si macOS no deja verlo al navegador. Sin la extensión, en el móvil por ejemplo, la abre en la máquina del fichero como antes. Tras actualizar el kit, recarga la extensión una vez en chrome://extensions: pide dos permisos nuevos.
- En el árbol «Archivos», una fila «..» lo muestra desde la carpeta superior, hasta /, y un botón de la cabecera vuelve a la carpeta del proyecto tal como la dejaste. «Nuevo fichero» crea el fichero en la carpeta que muestra el árbol.
- Tocar el nombre de una carpeta del árbol «Archivos» entra en ella, con lo que tenías desplegado dentro; la flecha y el icono la despliegan o la pliegan en su sitio, como en la vista de lista del Finder de macOS.
- Tecla «Atajo» del plugin de Stream Deck: muestra una carpeta de «Nuevo espacio» de una máquina y, al pulsarla, el panel abre el espacio de esa carpeta o va a él si ya está abierto.
- Opción «Todas» en la tecla de límites de Claude del plugin de Stream Deck: enseña cada cuenta por turno, con su uso de 5 h y semanal, y una pulsación pasa a la siguiente.
- Ajuste «Abrir en» de las teclas de Stream Deck: con «App instalada», una pulsación abre el panel en la app instalada con Chrome, Edge o Brave, en la ventana que ya está abierta, sea cual sea el navegador por defecto.
- El plugin de Stream Deck recuerda la dirección del servidor central, el token y «Abrir en» al reinstalarlo.
- El título que pones a una tecla en la app de Stream Deck, con «Mostrar título» activado, sustituye a su rótulo, con la letra, el color y la posición que elijas.
- La ruta de estado del servidor central da también, para cada máquina, sus carpetas de «Nuevo espacio» y el enlace a la primera ventana de su primer espacio.

### Cambiado

- La tecla «Claude esperando» de Stream Deck enseña a Clawd, la mascota de Claude Code, animado: te llama sobre el color del más urgente, con cuántos paneles esperan y el nombre de su ventana; trabaja mientras algún Claude está ocupado y duerme si no hay nada.
- La tecla «Máquina» de Stream Deck abre la primera ventana del primer espacio de esa máquina, en lugar del inicio del panel.
- La app instalada del panel recibe los enlaces que abre el plugin de Stream Deck: va a la ventana abierta y salta al sitio sin recargarla, también con Brave.

### Corregido

- «Nuevo espacio» en una carpeta cuyo espacio ya está abierto abre Claude en una ventana nueva de ese espacio, en vez de mostrar solo el espacio sin crear nada.

## 1.44.0 - 2026-12-14

### Añadido

- Añadido un plugin de Stream Deck para Mac y Windows: sus teclas muestran qué Claude te espera, las tareas en Inbox y en Doing, los límites de una cuenta y la carga de una máquina, y al pulsarlas abren el panel en ese sitio. Se instala con doble clic desde el fichero `.streamDeckPlugin` que trae cada release de GitHub, y se configura con la dirección del servidor central y el token de la ruta de estado.
- Añadidas a la ruta de estado la carga de cada máquina conectada (CPU, memoria, temperatura y disco, como en el panel) y el uso de 5 h y semanal de cada cuenta de Claude, sin su email.

### Cambiado

- En Chrome, con «Abrir enlaces compatibles» activado, un enlace al panel que llega de fuera (una tecla del Stream Deck, otro programa) va a la ventana de la app ya abierta y salta al sitio sin recargarla. Abrir la app desde su icono la deja donde estaba.

## 1.43.0 - 2026-12-14

### Añadido

- Añadida una ruta de estado de solo lectura para programas fuera del panel (una tecla de una botonera, un widget del escritorio, un atajo): dice qué Claude te espera en cada máquina, con el enlace para abrirlo, y cuántas tareas hay en Inbox y en Doing. Usa su propio token, que se genera y se revoca en Ajustes › Ruta de estado.

### Cambiado

- Cambiados los ajustes: en el móvil ocupan toda la pantalla, con las secciones agrupadas por temas y cada una en su propia página, y cada ajuste es una tarjeta que dice si vale para este dispositivo o para todos. Algunos ajustes cambian de sitio: los de Claude Code (cambio automático de cuenta, límites en la status line, título de las ventanas) están en la nueva sección «Claude Code»; la versión y «Buscar actualizaciones», en «Acerca de twb»; la carga de las máquinas, en «Apariencia», y las notificaciones del dispositivo, en «Notificaciones».
- «Cerrar sesión» está ahora al final de los ajustes y pregunta antes de cerrarla.

## 1.42.2 - 2026-12-13

### Cambiado

- El dictado escribe cada frase en el panel en cuanto haces una pausa, sin esperar a que termines de hablar. Al acabar, con la limpieza activada, el texto limpio sustituye a lo dictado en la caja de Claude Code, también a lo que hubieras escrito antes, salvo que la caja tenga un adjunto (una imagen o un texto pegado largo); en una terminal u otro programa, lo dictado se queda tal y como se oyó.
- Descartar un dictado lo para y deja escritas las frases que ya habían salido.

## 1.42.1 - 2026-12-09

### Eliminado

- Quitados el campo de texto propio sobre Claude Code (ajuste «Campo de texto propio») y las zonas táctiles sobre sus preguntas y menús: ahora se escribe, se dicta y se pegan las notas directamente en Claude Code, y sus preguntas se responden con las teclas, igual en el ordenador y en el móvil.

### Corregido

- Corregida la app instalada en el móvil, que seguía mostrando una versión antigua del panel tras actualizar el servidor central: ahora el panel se recarga solo con la versión nueva al abrirlo o al pasar a segundo plano, y espera mientras tengas algo que perder, como un fichero sin guardar o un dictado en curso.
- Un móvil que ya muestra una versión antigua necesita borrar una vez los archivos en caché de Chrome (Chrome › Ajustes › Privacidad y seguridad › Borrar datos de navegación › Archivos e imágenes almacenados en caché); borrar la caché de la app en los ajustes de Android no basta.

## 1.42.0 - 2026-12-09

### Añadido

- «Nuevo espacio» y «Nueva ventana» abren una carpeta que ya está en la máquina sin pasar por Ajustes: «Otra carpeta» recorre la máquina, y «Abrir esta» añade a la lista la carpeta que ves y la abre. «Nueva aquí…» crea una carpeta nueva dentro, como hacía «Nueva carpeta».

## 1.41.0 - 2026-12-08

### Añadido

- Añadida la pestaña «Archivos» en la columna derecha, junto a «Notas»: enseña el árbol del proyecto de la ventana abierta, con las carpetas desplegables en su sitio y unidas por líneas como las de `tree`. Lo que git ignora y los ficheros ocultos salen con «Mostrar ocultos», y el icono de «Notas» lleva el total de notas.
- Los ficheros de texto se pueden editar desde su pestaña y se guardan con «Guardar» o ⌘S/Ctrl+S, conservando sus finales de línea; si el fichero cambió en la máquina desde que lo abriste, el panel pregunta antes de sobrescribirlo.
- «Nuevo fichero», en el árbol de «Archivos» (con el «+» de cada carpeta) y en el explorador, crea un fichero vacío, y «Borrar» manda un fichero a la papelera de su máquina tras confirmarlo.
- Añadido el resaltado de sintaxis de los ficheros de texto y «Ajustar líneas», que parte las líneas largas; cada dispositivo lo recuerda.
- Añadido «Ver como árbol» en «Ficheros cambiados»: los ficheros se agrupan en carpetas que se pliegan tocándolas, y cada dispositivo recuerda si prefieres la lista o el árbol. Las filas son ahora más compactas.

### Cambiado

- Los ficheros, los diffs, «Ficheros cambiados» y el explorador se abren en pestañas de la ventana, junto a la pestaña «tmux» del terminal, y cada pestaña sigue como la dejaste. Ctrl+Tab y Ctrl+Shift+Tab pasan de una a otra (se cambian en Ajustes › Atajos), y en el móvil el botón atrás cierra la pestaña y vuelve a donde se abrió, salvo si tiene cambios sin guardar.

### Eliminado

- Quitado el botón de carpeta de la cabecera de la ventana: los archivos del proyecto están en la pestaña «Archivos».

### Corregido

- Corregido el explorador, que decía que no existía una carpeta sin permiso de lectura.

## 1.40.0 - 2026-12-07

### Añadido

- Añadido el tablero «Tareas», con Inbox, Doing y Done para las tarjetas de Trello y los issues de GitHub que le encargas a Claude. Se abre con su botón de la cabecera o con ⌃⌥T (Ctrl+Shift+L fuera del Mac), y una cola los lanza por orden en la máquina y la carpeta que elijas, con un límite de tareas en curso; al terminar, la tarjeta pasa a Done o el issue se cierra.
- El explorador del tablero recorre los tableros y repositorios de tus cuentas, con las listas de Trello en columnas y los issues agrupados por etiqueta, y «Ver entera» abre una tarjeta o un issue completo. Cada dispositivo recuerda lo leído para abrirlo al instante, y los tableros que no uses se pueden ocultar.
- Añadido un fondo de estrellas detrás del tablero, que se queda quieto si el sistema pide reducir el movimiento.
- Añadidas las tareas desde issues de GitHub: con un token en Ajustes › GitHub, el panel los lee, se asigna cada issue al lanzarlo y comenta en él. La extensión ofrece un botón en cada issue y en la lista de issues de un repositorio.
- Añadido un campo de texto propio encima de la caja de Claude Code: lo que escribes se queda en el navegador, sin esperar a la red, y se envía de una vez, también mientras Claude trabaja, que lo pone en cola. Guarda un borrador por panel, recibe el dictado y las notas de los scratchpads, y se apaga en Ajustes › Campo de texto propio.
- Los adjuntos del campo se ven en una fila con el icono de su tipo, una vista previa y una X para quitarlos. Un / o un @ en el campo abren los menús de comandos y de archivos de Claude Code.
- Las opciones de las preguntas y los permisos de Claude Code se pueden tocar o pulsar con el ratón, y «Type something» se escribe en el campo de texto propio.
- Añadido el título de cada ventana a partir del primer mensaje: en una sesión nueva, Claude le pone a su ventana un título corto con lo que le pides. Nunca cambia un nombre que pusiste tú ni el de una tarea, se apaga para todas las máquinas en Ajustes › Máquinas y necesita actualizar el kit de cada máquina.
- En pantallas anchas, la lista y los scratchpads se ensanchan o estrechan arrastrando su borde, y cada dispositivo guarda sus anchos.
- El pie de la lista muestra la rama que ejecuta el servidor central cuando no ejecuta una release.

### Cambiado

- La extensión de Trello pasa a llamarse «twb» y su configuración a Ajustes › Extensión. En lugar de lanzar la tarea, la añade al tablero «Tareas», a la cola o para ejecutarla ya; hay que cargar la nueva en chrome://extensions, quitar la anterior y actualizar el kit de cada máquina.
- El terminal se pinta con WebGL cuando el navegador lo permite, así que una salida larga se desplaza y se escribe con más fluidez.
- Los desplegables abren con el ratón una lista propia que se maneja con el teclado y, con más de 10 opciones, tiene buscador. En el móvil siguen siendo los del sistema.
- Las barras de scroll del ordenador son finas y siguen los colores del tema claro u oscuro.

### Eliminado

- Quitado el cajón de Trello de la cabecera, sustituido por el tablero «Tareas». Una extensión anterior a esta versión ya no lanza tareas.

### Corregido

- Corregida la rama que muestra un panel en el que Claude Code trabaja en un worktree: ahora enseña el worktree y sus cambios, no los de la carpeta principal. Necesita actualizar el kit de cada máquina.

## 1.39.3 - 2026-12-05

### Cambiado

- Simplificado el diálogo de «Nuevo espacio» y «Nueva ventana»: la nueva carpeta, la carpeta temporal y el espacio o la ventana vacíos están en una fila bajo el buscador, el engranaje de la cabecera lleva a Ajustes › Carpetas y el pie solo tiene «Saltarse los permisos».
- Una carpeta añadida se quita de la lista desde el propio diálogo, con su botón «⋯». La carpeta sigue en el disco.

### Corregido

- Corregidos los tokens de contexto de la barra de estado de Claude Code: con una ventana de autocompactación propia mostraba una cifra inflada, y ahora enseña los tokens que ocupa de verdad la conversación.

## 1.39.2 - 2026-12-03

### Corregido

- Corregido el diálogo «Lanzar con Claude» de la extensión de Trello: al escribir en sus campos, Trello ya no interpreta las teclas como sus atajos y cada letra llega al campo.

## 1.39.1 - 2026-12-02

### Eliminado

- Eliminada la lectura de `.claude/koalarnes.json`, el nombre antiguo de la configuración del harness: el panel solo lee `.claude/ka.json`. Un proyecto que aún use el nombre antiguo se trata como uno sin configuración (los enlaces de PR toman el repositorio de `origin`, «Trello #N» no se enlaza, la rama base es la del remoto y no se ve el progreso de OpenSpec) hasta que `ka sync` mueva el fichero.

## 1.39.0 - 2026-12-01

### Añadido

- Añadido el uso del disco a la carga de cada máquina: la línea bajo su nombre enseña el del disco principal y el detalle lista cada disco local con los GB usados sobre los totales. En Ajustes › Máquinas, una casilla por valor (CPU, Memoria, Temperatura y Disco) elige qué se ve, y lo que ocultas deja de leerse en la máquina; el número de espacios pasa a ser un icono y la cifra.
- Añadida una política de seguridad (`SECURITY.md`), enlazada desde el README, que explica cómo informar de una vulnerabilidad en privado y qué versiones reciben arreglos.

## 1.38.1 - 2026-12-01

### Cambiado

- Cambiada la cabecera de cada máquina de la lista para que su nombre ya no se corte: «3 espacios», «conectando…» o «sin conexión» pasan a la línea pequeña de debajo, delante de la carga («3 espacios · CPU 23 % · Mem 61 %»). Una máquina con un solo espacio dice «1 espacio».

## 1.38.0 - 2026-12-01

### Añadido

- Bajo el nombre de cada máquina de la lista sale su carga: uso de CPU, uso de memoria y temperatura, como «CPU 23 % · Mem 61 % · 54 °C». Los valores altos (más del 90 % o más de 80 °C) se resaltan. En un Mac, la temperatura solo sale si tiene instalado `macmon` (`brew install macmon`).
- Con el ratón sobre esa línea, o con un toque en el móvil, se ve su detalle: los 5 procesos que más CPU y más memoria usan, la memoria usada sobre la total («9,8 GB usados de 16,0 GB») y el número de núcleos.
- En Ajustes › Máquinas, «Carga de las máquinas» la apaga para todas (el servidor central deja de leerlas) y «Cada cuánto se lee» elige entre 2, 5, 10, 30 y 60 segundos; por defecto, cada 5.

## 1.37.0 - 2026-11-30

### Añadido

- Ahora se puede quitar del servidor central una cuenta que alguna máquina está usando, por ejemplo una que ya no tienes. «Quitar del hub» avisa antes de qué pasará en cada máquina: pasa a otra cuenta con una sesión libre o, si no queda ninguna, se le cierra la sesión de Claude Code (una máquina desconectada lo hace al volver a conectarse).

### Corregido

- Una cuenta quitada ya no sigue saliendo en la barra de límites con su email, aunque alguna máquina guarde todavía su última lectura.
- Una máquina apagada o sin red ya no deja sus últimos límites en la barra: pasado un minuto sin alcanzarla, sus lecturas dejan de contar, también para la previsión y el cambio automático de cuenta, hasta que vuelve.
- En el móvil, un toque en el terminal hace clic como en el ordenador: tocar la vista previa de tu último mensaje que Claude Code deja fija arriba te lleva a él, y tocar otra pane de una ventana dividida la elige. Si has subido para leer, el toque ya no abre el teclado.
- Los botones «Página anterior», «Página siguiente» e «Ir al final» ya no desaparecen antes de que Claude Code vuelva al final cuando mezclas el arrastre con el dedo y los botones.

## 1.36.0 - 2026-11-30

### Añadido

- Los espacios y las ventanas de la lista se reordenan arrastrándolos: con el ratón, o en el móvil manteniendo el dedo un momento sobre la fila (un toque sigue abriéndola y deslizar sigue desplazando la lista). Las máquinas también se arrastran con el dedo, y los menús ⋯ de espacios y ventanas tienen «Subir», «Bajar» y «Poner arriba del todo». El orden lo ven todos los dispositivos y lo conservan los atajos para ir al espacio N y la restauración de tmux; actualiza el kit de cada máquina para que se mantenga al abrir o cerrar espacios.
- «Abrir carpeta» en el visor de archivos abre la carpeta del fichero en el explorador de la máquina donde está (en macOS, con el fichero seleccionado en Finder). Si la máquina no tiene una sesión gráfica abierta, el panel lo avisa.
- «Enviar al terminar», en Ajustes › Dictado, pulsa Enter al acabar un dictado para que el mensaje se envíe solo. Solo lo hace con Claude Code esperando: si trabaja, pide un permiso o hace una pregunta, o en un terminal, el texto se escribe sin Enter. Viene apagado.

### Cambiado

- Los botones 📎 (adjuntar ficheros) y 🎤 (dictado) flotan en la esquina inferior derecha del terminal, en el móvil y en el ordenador, por encima de la barra de teclas. El 📎 sale con Claude Code y el 🎤 en cualquier panel con el dictado activado; al leer hacia atrás se apartan, salvo el 🎤 de un dictado en marcha. Ya no están en la barra de teclas: una barra guardada los pierde.
- El atajo del dictado sigue el modo de grabación del botón 🎤: con «Mantener pulsado» graba mientras lo mantienes y envía al soltarlo; con «Tocar y volver a tocar», una pulsación empieza y otra envía.
- La lista lateral deja la mitad de espacio entre máquinas, en la vista detallada y en la compacta, para que quepan más espacios en pantalla.

## 1.35.1 - 2026-11-25

### Corregido

- Corregido el contador del botón 🎤 al mantenerlo pulsado, que se quedaba en 0:00 mientras hablabas: ahora avanza cada segundo. Al soltar, mientras se transcribe lo dicho, el botón muestra un anillo que gira en lugar de unos puntos suspensivos.

## 1.35.0 - 2026-11-23

### Añadido

- Los ficheros HTML se ven como página en el visor, en la vista previa del explorador y con «Abrir aparte»: cargan los estilos, las imágenes y los datos de su carpeta y sus scripts funcionan, aislados del panel, sin acceso a internet ni a los ficheros ocultos. «Ver el texto» enseña su código.

### Corregido

- Corregido «Abrir aparte» de un vídeo o un audio, que abría el reproductor vacío: ahora se reproduce y se puede saltar a cualquier punto.

### Seguridad

- Reforzada la protección de la API del hub: solo atiende las peticiones del propio panel, y rechaza las que llegan desde otra web, desde otro subdominio o desde una página HTML abierta en el panel, también a través de `tailscale serve`.

## 1.34.1 - 2026-11-22

### Corregido

- Corregida la cabecera de la ventana en el móvil, que con un cambio de OpenSpec y ficheros cambiados no cabía: tapaba el nombre de la ventana y el botón ···, y «Ficheros cambiados» y las demás hojas salían cortadas por la derecha. Ahora, en una cabecera estrecha, el cambio enseña solo su porcentaje («☑ 95 %»), las líneas cambiadas van en dos filas y los botones de cambio que no caben se quedan fuera.

## 1.34.0 - 2026-11-22

### Añadido

- Añadido el cierre de la vista previa del explorador de archivos: el botón ✕ junto a «Abrir», o volver a tocar el fichero, la cierra y la lista recupera todo el espacio. Con la vista previa abierta, el botón atrás del móvil y Esc la cierran antes que el explorador, también en Ajustes › Carpetas y «Nueva carpeta».
- Añadido un icono por tipo de fichero (imagen, vídeo, audio, PDF, Markdown, código, comprimido u otro) en el explorador de archivos y en «Ficheros cambiados», donde va entre la letra de git y el nombre.

## 1.33.0 - 2026-11-22

### Añadido

- Añadido un explorador de archivos en el panel: recorre las carpetas de la máquina hasta la raíz, con el tamaño de cada fichero, un filtro por nombre y la vista previa del fichero elegido (a la derecha en el ordenador, debajo en el móvil), con «Abrir» para verlo entero. Se abre con el nuevo botón de carpeta de la cabecera de cada ventana, y Ajustes › Carpetas y «Nueva carpeta» lo usan para elegir carpeta.
- Añadida la apertura con un toque de más rutas de la terminal: los enlaces que Claude escribe como texto pulsable abren el fichero en el visor o la carpeta en el explorador, y las rutas de carpeta (`~/videos/render/`) abren el explorador en ella. Al actualizar el kit de cada máquina, Claude escribe las rutas de sus respuestas como enlaces, para que lleguen enteras aunque la línea se corte.
- Añadido el porcentaje de tareas hechas junto a las de cada cambio de OpenSpec («☑ 7/23 (30 %)»), en la cabecera de la ventana, la lista, Pendientes y el recuadro de detalles. Solo marca el 100 % cuando están todas hechas.

## 1.32.0 - 2026-11-21

### Añadido

- Añadido en cada ventana cómo va cada cambio de OpenSpec de su repositorio, si usa el harness de koalarnes: las tareas hechas, la PR, la ronda de revisión y los bloqueantes abiertos, en la lista, en Pendientes y en el recuadro de detalles. La cabecera de la ventana abre las tareas de cada cambio y el menú ··· su propuesta.

### Cambiado

- Cambiado el recuadro de detalles de la lista para que salga a los 0,2 s de dejar el ratón encima, en lugar de al segundo.

## 1.31.0 - 2026-11-20

### Añadido

- Añadido junto a cada cuenta de Claude, en la franja de límites, el número de sesiones libres que guarda el servidor central («·2»), las que permiten pasarle una máquina. El menú de la cuenta añade otra sesión suya con «Añadir una sesión de esta cuenta», y las cuentas nuevas se añaden en Ajustes › Máquinas con «Añadir una cuenta de Claude».

## 1.30.0 - 2026-11-20

### Añadido

- Añadido el cambio automático de cuenta en Ajustes › Máquinas: en las máquinas donde lo actives, cuando su cuenta de Claude llega al umbral del límite de 5 h o del semanal (90 % y 95 % por defecto, editables), el servidor central la pasa a otra cuenta con margen, sin reiniciar sus Claude Code. Cada cambio, o el aviso de que ninguna cuenta tiene margen, sale en «Actividad» y en una notificación.

### Cambiado

- La vista de ventanas se abre ahora desde el menú «Más vistas», junto a «Actividad», y su botón sale de la cabecera para dejar sitio en el móvil. Con la vista abierta, la flecha del menú se resalta y su entrada pasa a «Cerrar la vista de ventanas».

## 1.29.0 - 2026-11-20

### Añadido

- Añadida una campana en la cabecera del panel que silencia las notificaciones push durante 1, 2, 3 o 5 horas, o hasta nuevo aviso, en todos los dispositivos. Mientras dura aparece tachada y dice hasta cuándo; un toque las vuelve a activar. Calla lo mismo que el horario de descanso, y «Enviar prueba» sigue llegando.

### Cambiado

- Actividad se abre ahora desde el menú de la flecha que hay junto al botón de la vista de ventanas, para dejar sitio a la campana en la cabecera.
- Los botones «+», «Programar mensaje» y «•••» de cada máquina ocupan menos ancho, y «Programar mensaje» tiene un despertador como icono.

## 1.28.1 - 2026-11-20

### Corregido

- Corregido que una ventana se quedara en 🔨 sin el aviso «Terminado» cuando Claude Code terminaba el turno dejando en segundo plano solo trabajo interno suyo, como la consolidación de su memoria. Ahora solo retienen el aviso los subagentes, workflows, monitores, compañeros, sesiones en la nube, tareas MCP y los `/loop`.

## 1.28.0 - 2026-11-19

### Añadido

- Añadido el horario de descanso en Ajustes › Notificaciones: una franja horaria en los días que elijas, o días enteros, sin ninguna notificación push en ningún dispositivo. Lo pendiente se sigue viendo en el panel y «Enviar prueba» llega siempre.
- Añadidos los mensajes programados, para gastar el límite semanal que sobra: con el botón del reloj de cada máquina programas un prompt que se lanza una sola vez a la fecha y hora elegidas, con horas sugeridas a partir de los límites de la cuenta. Se lanza aunque el límite esté agotado, o al arrancar si el servidor estaba parado a esa hora, y los pendientes y sus resultados se ven en «Programados», encima de los scratchpads.

### Corregido

- Corregido el cambio de cuenta en un Mac: los Claude Code que ya están en marcha pasan a la cuenta nueva en su siguiente petición, en lugar de seguir horas con la anterior y gastar sus límites.
- Corregido el cambio de cuenta en las máquinas cuyo tmux usa otra carpeta de configuración de Claude Code (`CLAUDE_CONFIG_DIR`): ahora cambia la cuenta de los Claude Code de sus paneles sin tocar la carpeta por defecto (`~/.claude`), que puede estar usando otro Claude Code. En esas máquinas, los worktrees nuevos lanzados desde el panel usan también el hook `WorktreeCreate` de esa carpeta.

## 1.27.0 - 2026-11-19

### Añadido

- Añadidos los detalles de una ventana al dejar el ratón un segundo encima en la lista: su nombre entero, su estado y desde cuándo y, de cada panel, el comando, el worktree o la rama, la carpeta y la cuenta de Claude, sin cortar nada. También salen en la cabecera de cada espacio y en los iconos de la lista plegada.
- Añadido que el Claude lanzado desde una tarjeta de Trello, en el panel o en la extensión, empiece cambiando el nombre de su ventana por un resumen del título de la tarjeta, de 30 caracteres como mucho. Sin «Saltar permisos», Claude pide permiso para `tmux rename-window`; puedes dejarlo permitido con `Bash(tmux rename-window:*)` en los ajustes de Claude Code.

## 1.26.4 - 2026-11-19

### Corregido

- Corregido el aviso «Terminado» que llegaba cuando Claude solo hacía una pausa para esperar a un subagente, un workflow o la siguiente vuelta de un `/loop`: la ventana sigue en 🔨 y el aviso llega cuando termina de verdad. Un servidor de desarrollo u otro comando en segundo plano no retiene el aviso.

## 1.26.3 - 2026-11-19

### Corregido

- Corregido el cambio de cuenta de Claude en un Mac cuyo tmux arrancó desde el Terminal: sus Claudes, también los nuevos, seguían con la cuenta anterior. Ahora el cambio llega al Llavero del Mac, que es donde Claude Code guarda allí la sesión.
- Corregida una cuenta que mostraba los límites de otra, con el aviso ⚠ de que una máquina publicaba con ella los límites de otra cuenta. Cada sesión guardada se asigna ahora a la cuenta a la que pertenece de verdad.
- Corregido el pegado con Ctrl+V en la terminal web desde Linux y Windows, que no pegaba y no dejaba pasar a Claude una captura del portapapeles. Ahora Ctrl+V y Ctrl+Shift+V pegan el texto, o suben la imagen y escriben su ruta en el panel, como Cmd+V en el Mac.

## 1.26.2 - 2026-11-18

### Cambiado

- En el ordenador, al abrir una ventana desde cualquier sitio del panel (la lista, la búsqueda, la vista de ventanas o Ctrl+1…9) puedes escribir en tmux directamente, sin hacer antes clic en el terminal; un clic en la ventana que ya tienes abierta también te devuelve a él. Si tienes abierta una hoja como «Ajustes», el teclado se queda en ella, y en el móvil no se abre el teclado en pantalla.

## 1.26.1 - 2026-11-17

### Corregido

- Corregidos los enlaces a «PR #N», «Issue #N» y «Trello #N» y la rama base que propone «Nuevo worktree» en los proyectos que ya guardan su configuración en `.claude/ka.json`, el nuevo nombre del harness. Los proyectos que siguen con `.claude/koalarnes.json` funcionan como antes.

## 1.26.0 - 2026-11-17

### Añadido

- Añadida al log del servidor central una línea `[push]` por cada aviso que no se envía, con el motivo: ya lo has visto en la terminal, tienes el panel abierto en la web o la máquina que avisa no está en el panel.

### Corregido

- Corregidas las notificaciones de las máquinas Linux que no llegaban si dejabas de mirar la terminal web (móvil bloqueado o pestaña en segundo plano) poco después de escribir en ella. La terminal web ya no cuenta como que estás delante, y un panel terminado conserva su ✅ aunque lo tengas abierto en ella. Llega a cada máquina al actualizar su kit.

## 1.25.2 - 2026-11-17

### Cambiado

- En el visor de ficheros, al cerrar un diff el foco vuelve al fichero de «Ficheros cambiados» que lo abrió, y al cerrar un fichero vuelve a «Ver el fichero», sin mover la lista: con el teclado o un lector de pantalla sigues desde donde ibas.

## 1.25.1 - 2026-11-17

### Cambiado

- En «Ficheros cambiados», el diff de un fichero se abre ahora encima de la lista, y «Ver el fichero» encima del diff: al cerrarlo, la pantalla de debajo sigue donde estaba, con su scroll y su filtro, sin volver a cargarse. Cerrar el panel de arriba, también con Esc, un toque fuera o el botón atrás del móvil, vuelve a la pantalla anterior en lugar de cerrar el visor.

## 1.25.0 - 2026-11-17

### Añadido

- **Nota rápida desde el teclado**: ⌃⌥N en el Mac (Ctrl+Alt+N en Windows y Linux) abre un diálogo para escribir una nota sin tocar el ratón. Alt+1…5, o Tab y las flechas, eligen el color, y Enter la guarda.
- **Ajustes › Atajos**: una sección nueva lista todos los atajos del panel y deja cambiar en cada dispositivo los de búsqueda, plegar la lista, plegar los scratchpads y nota rápida, además del de dictado, que vale para todos. Fuera del Mac, la búsqueda pasa a Ctrl+Shift+K.
- **De qué ventana sale cada nota**: bajo cada nota del scratchpad aparece la ventana en la que la escribiste (máquina · sesión · ventana). Mientras sigue abierta, al pulsarla vuelves a ella; cerrada, se queda atenuada con sus nombres.
- **Cambios de una rama frente a su base**: «Toda la rama» en «Ficheros cambiados» y el contador +/− de la ventana comparan con la rama de la que salió la actual (la base elegida al crear el worktree), no siempre con la principal. Un desplegable deja comparar con cualquier otra rama de `origin`.

### Cambiado

- **Cinco scratchpads de 20 notas**: se añaden el amarillo y el morado, y cada uno guarda hasta 20 notas. Al acercarte al límite de 4000 caracteres, el campo enseña cuántos llevas, también al editar una nota.

### Corregido

- **Ramas de una máquina con la clave en el agente SSH**: al crear un worktree en una máquina como el Mac, las ramas ya se actualizan en vez de fallar con «Permission denied (publickey)».
- **Botón de fijar**: en una nota fijada se resalta al pasar el ratón y al pulsarlo, como los de pegar y borrar.
- **Desplegables**: la flecha ya no queda pegada al borde y todos tienen el mismo aspecto. En el ordenador son más bajos y de la misma altura que los campos de texto; en el móvil siguen a tamaño de dedo.

## 1.24.0 - 2026-11-16

### Añadido

- **Scratchpads para lo que le dirás después a Claude**: tres listas de notas de colores (azul, verde y naranja), de hasta 10 notas cada una, que se ven al momento en todos tus dispositivos. Un botón pega la nota sin Enter en el panel de la ventana abierta y la nota desaparece, salvo que la fijes. En el ordenador están en una columna a la derecha que se pliega con ⌘. (Ctrl+Mayús+. fuera del Mac); en el móvil, en un cajón que se abre deslizando desde el borde derecho.

### Eliminado

- **Notificación local del Mac**: el kit ya no muestra su propia notificación de macOS (la que al pulsarla abría Ghostty), y desaparece su opción `PUSH_MIN_IDLE`. Todas las notificaciones llegan ya del servidor central.

### Corregido

- **Notificaciones con twb oculta**: con «Silenciar mientras lo uso» activado, no llegaba ninguna notificación mientras usabas un dispositivo con twb oculta (Cmd+H en el Mac). Ahora llegan solo a ese dispositivo, o a los demás si en él no están activadas; con twb a la vista siguen sin llegar.

## 1.23.1 - 2026-11-16

### Corregido

- **Límites de una cuenta con los de otra**: tras cambiar de cuenta en una máquina, la barra de límites podía mostrar en la fila de la cuenta nueva los 5h y 7d de la anterior, y la previsión los mezclaba. Ahora la fila se queda con los límites de su cuenta y avisa con ⚠ de la máquina donde un Claude sigue con la cuenta anterior.

## 1.23.0 - 2026-11-15

### Añadido

- **Rama base de un worktree nuevo**: al crear un worktree desde «Nuevo espacio», «Nueva ventana», el cajón de Trello, la extensión de Chrome o una automatización, eliges de qué rama de `origin` parte. Se propone la última que usaste en esa carpeta o en ese tablero de Trello y, si no, la base del proyecto. Si la rama del worktree ya existe, se usa tal cual y un aviso lo dice.
- **Enlaces en el terminal**: «PR #N», «Issue #N» y «pipeline #N» abren su página en el repositorio del proyecto, «Trello #N» abre la tarjeta del tablero del proyecto, y «[Image #N]» abre la imagen que pegaste en Claude Code, con vista previa al pasar el ratón.

### Cambiado

- **Worktrees en máquinas sin hook `WorktreeCreate`**: el servidor central crea él el worktree en `.claude/worktrees/`, con una rama que se llama como el worktree (antes, `worktree-<nombre>`) y con los ficheros que seleccione `.worktreeinclude`. Una rama que ya está abierta en otra carpeta no se puede usar como worktree.

### Corregido

- **Rutas de fichero en una ventana partida**: una ruta relativa del panel no seleccionado se abría en la carpeta del panel seleccionado.

## 1.22.2 - 2026-11-14

### Cambiado

- **Worktree de una tarjeta de Trello con su rama**: el cajón de Trello del panel y la extensión de Chrome proponen el nombre del worktree con el prefijo de la rama: `bugfix/` si la tarjeta tiene una etiqueta «bug», «fix» o «issue», y `feature/` en cualquier otro caso (por ejemplo, `feature/142-arreglar-login-movil`). El nombre entero cabe en 64 caracteres, y la ventana lo abrevia a `feat/` o `bug/`.

### Corregido

- **Vídeos y audios en el visor de ficheros**: se reproducen en el propio visor en lugar de dejarlo bloqueado, y cualquier otro fichero que no sea de texto ofrece descargarlo.
- **Ajustes y lista de escritorio**: el desplegable de la dirección del servidor central en Ajustes › Máquinas tiene el mismo estilo que el resto de campos, y el número de pendientes junto a «twb» ya no queda debajo del botón de la cuadrícula.

## 1.22.1 - 2026-11-13

### Cambiado

- **Config antigua en Docker**: si el servidor central se despliega con `deploy/docker/deploy.sh`, el despliegue quita de `config.yaml` el bloque `hosts` antiguo en cuanto todas sus máquinas están en el panel, con una copia del fichero. Desaparece así el aviso de Ajustes › Máquinas.

### Corregido

- **Máquinas sin tmux abierto**: ya no salen «sin kit» en Ajustes › Máquinas, porque el panel lee la versión de su kit. Al reinstalar el kit en una, avisa de que se cargará al abrir tmux.
- **Bloque del kit en `~/.tmux.conf`**: el kit lo deja donde esté al actualizarse; si lo pones antes de la línea de tpm, ahí se queda. Al migrar desde un kit anterior, sustituye a la línea vieja en su sitio.

## 1.22.0 - 2026-11-13

### Añadido

- **Máquinas desde el panel**: en Ajustes › Máquinas se añaden, editan y quitan las máquinas. El panel da el comando que autoriza la clave del servidor central, prueba la conexión e instala el kit él solo; al quitar una, le desinstala antes el kit. Las máquinas que tenías en la config del servidor central pasan solas al panel.
- **Worktrees al abrir un espacio o una ventana**: en un repo de git, el panel pregunta dónde arranca Claude: en la carpeta del proyecto, en uno de sus worktrees o en uno nuevo. Sustituye a la casilla «En un worktree nuevo».

### Cambiado

- **El kit ya no deja enlaces en `~/.scripts`**: sus scripts se llaman desde su clon, y `~/.tmux.conf` lleva un bloque marcado que el kit pone y quita. Al actualizar el kit, se migra solo desde la instalación anterior.

### Corregido

- **Rutas partidas en el terminal**: una ruta de fichero partida entre dos filas es un solo enlace que abre la ruta entera, y los trozos de una carpeta partida ya no son enlaces sueltos.
- **Ayuda de `install.sh`**: `-h` muestra todas sus opciones.

## 1.21.0 - 2026-11-12

### Espacios y ventanas temporales

- En «Nuevo espacio» y «Nueva ventana» hay una fila nueva, **Carpeta temporal**, para sesiones de usar y tirar. En las máquinas sin carpetas, es el botón **Temporal** del diálogo del nombre.
- Crea una carpeta nueva en la carpeta temporal de la máquina y abre en ella un espacio `tmp-xxxx` (o, desde «Nueva ventana», una ventana `tmp-xxxx`) con Claude.
- Las ventanas temporales se distinguen por un contorno punteado en la lista y en la cuadrícula.
- El servidor central borra la carpeta en cuanto se cierra la ventana y no queda ningún panel dentro. Al reconectar con una máquina, también borra las que se quedaron huérfanas.

### Enlaces a ficheros

- Un nombre de fichero suelto («Contestado: plan.md») que no está en la carpeta del panel se busca ahora en su repo de git, también entre los ficheros aún sin añadir, así que la vista previa y el visor lo encuentran. Si está en varios sitios, se abre el que se modificó más recientemente.

## 1.20.0 - 2026-11-12

### Lista plegable en escritorio

- El botón nuevo a la izquierda de «twb», o **⌘B** (Mac) / **Ctrl+Shift+B**, pliega la lista de espacios en una franja estrecha. El terminal gana el ancho.
- La franja conserva el botón para desplegarla, el estado de la conexión con el servidor central y un icono por cada pendiente, con el borde del color de su estado. Al pasar el ratón se ve qué ventana es; con un clic se abre.
- Cada dispositivo recuerda si la tenías plegada.

### Nombres legibles en la lista

- El nombre de cada ventana o espacio tiene prioridad: el comando que va detrás («claude», «bash · 2 paneles») solo aparece si cabe, en vez de reservarse sitio y dejar el nombre en tres o cuatro letras.
- En el móvil, los botones +, ⋯ y × de cada fila son más estrechos y están más juntos, así que dejan más ancho al nombre.

## 1.19.0 - 2026-11-12

### «Nueva ventana» con carpetas

- En una máquina con carpetas (⚙️ Ajustes › Carpetas), **«Nueva ventana»** ofrece el mismo selector que «Nuevo espacio»: buscador, «Nueva carpeta…», «En un worktree nuevo» y «Saltarse los permisos». La ventana se abre en ese espacio, en la carpeta elegida y con el comando de la máquina (`claude`) en marcha.
- **«Ventana vacía»** abre el diálogo de antes: solo el nombre, sin comando.

### Trello: espacio y carpeta por separado

- El cajón de Trello del panel y la extensión de Chrome eligen por separado el **espacio** (el de la carpeta, nuevo o abierto, o uno de los abiertos) y la **carpeta**. Un espacio abierto con una carpeta abre la tarea en una ventana nueva de ese espacio, en esa carpeta; sin carpeta, donde esté el espacio.
- Cada tablero recuerda la última máquina, el último espacio y la última carpeta (también la elección guardada antes de esta versión).
- `POST /api/ext/launch` admite `target: { session, folder, sub? }`.

### «Espacios»

- Los spaces pasan a llamarse **espacios** en todo el panel, la extensión, los mensajes y los avisos de tmux del kit. La API no cambia.

### Retoques

- En el móvil, el contador de conexiones sale solo en la cabecera de la lista, no en la de cada ventana.
- El botón de cambios de una ventana sin cambios enseña un icono de fichero con diff en vez de «±».
- Los vídeos del README están regrabados con el panel actual.

## 1.18.0 - 2026-11-12

### Tareas en worktrees

- **«En un worktree nuevo»** en «Nuevo space», en el cajón de Trello, en la extensión y en las automatizaciones: Claude arranca con `claude --worktree <nombre>` (pasa por tu hook `WorktreeCreate` si lo tienes), en una ventana con ese nombre y con un prompt opcional. Para una tarjeta propone `<número>-<título>`, por ejemplo `142-arreglar-login-movil`.

### Trello en el panel

- La **cuenta de Trello** (API key y token) y la **plantilla del prompt** pasan a ⚙️ Ajustes › Trello del panel.
- Un **botón de tablero** en la cabecera enseña las listas y tarjetas de tus tableros, con un **buscador** por título o número. Una tarjeta lanza la tarea y el panel la mueve a Doing y la comenta.
- La **extensión de Chrome** ya no tiene credenciales propias: le pide la tarjeta y la plantilla al panel, y él la mueve y la comenta. Sus opciones son solo la dirección del panel y el token de la extensión.

### Automatizaciones

- ⚙️ **Ajustes › Automatizaciones**: prompts que el servidor central lanza solo, a su hora, en una ventana nueva del space de una carpeta y, si quieres, cada vez en un worktree nuevo (`deps-nocturnas-20261112-1800`). El horario se elige por días y hora, cada N horas o con cron.
- Si la anterior sigue trabajando o esperándote, esa vez se salta; si una no se puede lanzar, llega una notificación. También se pueden ejecutar a mano.

### Actividad

- Un botón con el pulso en la cabecera enseña lo que ha pasado en los últimos 7 días: quién preguntó, pidió permiso o terminó (y tras cuánto), qué tareas se lanzaron y desde dónde, y qué automatizaciones se saltaron o fallaron.
- **Pendientes** dice desde cuándo espera cada Claude y cuánto trabajó.

### Ficheros y diffs

- Las **rutas que escribe Claude** en la terminal se tocan o se pulsan para verlas en el panel: imágenes y PDF, Markdown renderizado y cualquier texto con sus números de línea, saltando a la indicada. Con ratón, al dejarlo encima sale una **miniatura**. Valen ficheros de cualquier tamaño.
- El botón **+N −M** de la cabecera de la ventana cuenta las líneas cambiadas en su repo (en una rama que no es la principal, toda la rama desde que salió de ella) y abre **Ficheros cambiados**: la lista, con buscador, y el diff de cada fichero.

### Retoques

- En una cabecera estrecha (el móvil o la barra lateral), la píldora de pendientes enseña solo el número, para que quepan los botones.
- Los botones de la cabecera (conexiones, cambios) tienen el mismo diseño que ···.
- El botón Atrás del móvil cierra el visor de ficheros pantalla a pantalla.

### Para actualizar

- **Antes de actualizar el kit de la máquina donde usas Chrome**, pon la API key y el token de Trello en ⚙️ Ajustes › Trello del panel: la extensión nueva se los pide a él. Después, recárgala en `chrome://extensions`.

## 1.17.1 - 2026-11-11

### Arreglos

- **Extensión de Trello**: en sus opciones, el primer campo de cada bloque (dirección del panel, API key y plantilla) ya no se queda apretado junto al título.
- **Aviso de versión nueva**: el panel avisa de los kits por actualizar en cuanto se publica una release, en vez de tardar hasta una hora.

## 1.17.0 - 2026-11-11

### Extensión de Trello

- **Se instala y se pone al día con el kit**: en ⚙️ Ajustes › Trello › «Instalarla en las máquinas», activa la máquina donde usas Chrome. Su kit descarga la extensión de su versión en `~/.local/share/tmux-web-bridge/trello-extension` y la vuelve a descargar en cada actualización. Se carga una sola vez en `chrome://extensions` › Cargar descomprimida, desde esa carpeta.
- **Avisa cuando hay versión nueva**: su icono muestra ↑, y el diálogo de la tarjeta y sus opciones ofrecen abrir su ficha en `chrome://extensions` para recargarla con un clic. También se pone al día al reiniciar Chrome.
- **Cada release lleva la extensión empaquetada** (`twb-trello-extension-vX.Y.Z.zip`), para instalarla a mano si se prefiere.

Para activarla hace falta el kit de esta versión: actualízalo desde el panel. Al cargarla desde la carpeta nueva, Chrome la trata como otra extensión: hay que volver a rellenar sus opciones y quitar la anterior.

## 1.16.0 - 2026-11-11

### «Nuevo space»

- Las carpetas con subcarpetas salen agrupadas: una cabecera pequeña con su nombre y su ruta, y debajo sus subcarpetas solo por nombre. Las carpetas sin subcarpetas van juntas en «Sueltas».
- Botón «＋» en la cabecera de cada grupo para crear una carpeta dentro y abrir un space en ella.
- «Nueva carpeta…» al principio de la lista: se elige dónde con el explorador de la máquina, se le pone nombre y se abre un space en ella; queda guardada entre las carpetas de la máquina. Con «Incluir todas sus subcarpetas» se guarda como grupo vacío, sin abrir space.
- Desaparecen las filas «Crear «x»» del buscador.

### Lista de spaces

- Nuevo ajuste «Vista de la lista» en Ajustes › Dispositivo:
  - **Detallada** (por defecto): cada ventana muestra su worktree de git o, si no está en uno, su rama; fuera de un repo, su carpeta.
  - **Condensada**: una sola línea por fila, más baja, para que quepan más spaces y ventanas. «Pendientes» también se compacta.
- El comando, los paneles y el zoom van en pequeño junto al nombre.
- Con ratón, los botones de cada fila aparecen encima al pasar por ella, en vez de quitarle sitio al texto.

### Extensión de Trello

- Nueva extensión de Chrome (`trello-extension/`) para lanzar un Claude con una tarjeta de Trello: abre una ventana con nombre en un space abierto o en el de una carpeta y escribe `claude` con el encargo.
- Usa su propio token, que se crea y se revoca en Ajustes › Trello. No se despliega: se construye con `pnpm --filter trello-extension build` y se carga en `chrome://extensions`.

## 1.15.0 - 2026-11-11

### Cuentas de Claude

- El hub guarda las cuentas de Claude de tus máquinas: detecta solo con cuál está Claude Code en cada una y puedes añadir más iniciando sesión desde el panel (se abre el login de Claude y se pega el código).
- Cada cuenta se puede renombrar con un alias; el email y el plan salen en su menú.
- Cambio de cuenta en caliente: pasa el Claude Code de una máquina a otra cuenta sin reiniciar los Claude abiertos, que la usan desde su siguiente mensaje. Lo hace con los mismos bloqueos que Claude Code, para no cruzarse con una renovación de la sesión.
- En macOS usa el Llavero si Claude Code llega a él y, si no (por SSH o con tmux arrancado fuera de la sesión gráfica), el fichero de credenciales, como el propio Claude Code.
- Las sesiones de una misma cuenta se reparten entre máquinas: cada una está en una sola máquina o libre en el hub, y para usar una cuenta en dos máquinas a la vez hace falta un segundo inicio de sesión.

### Barra de límites

- Una fila por cuenta, con el uso que el hub consulta cada pocos minutos (5h, 7d, el semanal de Fable y el plan) y, cuando es más reciente, el del statusline.
- Se resalta la cuenta de la máquina de la ventana abierta.
- «Usar aquí» cambia la máquina de la ventana abierta (en pantalla ancha). El nombre de cada cuenta abre su menú: dónde está en uso, «Usar en una máquina…», renombrar, añadir otra cuenta y quitarla del hub.

El kit de las máquinas no cambia: no hace falta actualizarlas.

## 1.14.2 - 2026-11-10

### Kit de las máquinas

- Barra de estado de Claude Code: si el worktree se llama igual que su rama (también cuando la rama lleva `/` y la carpeta `-`), el nombre sale una sola vez, con el icono del worktree.

## 1.14.1 - 2026-11-09

### Terminal

- Reconecta mucho antes al volver a la app: si la conexión se queda colgada mientras la red del móvil despierta, a los 4 s se corta y se abre otra, en vez de esperar a los reintentos de la red (que podían tardar 15 s o más).
- Reintenta en cuanto el móvil vuelve a tener red.
- Al reconectar solo queda el contador «Reconectando… N s»; se quita el aviso de cuánto había tardado.

## 1.14.0 - 2026-11-09

### Terminal

- Al reconectar (por ejemplo, al volver a la app tras un rato en segundo plano), el terminal ya no se queda en blanco: muestra la última pantalla, atenuada, hasta que vuelve la conexión.
- El aviso de reconexión cuenta los segundos y, al volver, dice cuánto ha tardado en total y cuánto solo en abrirse la conexión.

### Notificaciones

- Tocar una notificación abre su ventana aunque la app estuviera reconectando en ese momento; antes podía quedarse en la última ventana abierta.

## 1.13.0 - 2026-11-07

### Terminal

- Nuevos botones flotantes para recorrer la salida página a página: «Página anterior» y «Página siguiente», encima del de ir al final. Funcionan en el modo copia de tmux, en un shell normal y en programas a pantalla completa como Claude Code.
- El botón de ir al final muestra ahora una doble flecha, para distinguirlo de los de página.

## 1.12.0 - 2026-11-07

### Novedades

- **Tamaño de los botones de la barra de teclas**: en Ajustes → Teclas, con − y + (del 70 % al 150 %, en pasos de 10) y vuelta al 100 % con un toque. Vale para todo el hub y la vista previa lo refleja al momento.

## 1.11.0 - 2026-11-06

### Novedades

- **Límites de uso**: la tira de arriba muestra en cada barra el tiempo que queda hasta el reinicio (en el móvil también) y, si al ritmo actual llegarías al 100 % antes, un ⚠. Al pulsar en esa barra, un tooltip dice cuándo llegarías.
- **Hojas que suben desde abajo**: en el móvil se cierran arrastrándolas hacia abajo por la rayita o el título; si no bajas lo bastante, vuelven a su sitio.

### Arreglos

- **Botón atrás en Android**: tras cerrar con «atrás» una hoja abierta sobre otra (una sección de Ajustes, un diálogo sobre un menú), el siguiente «atrás» cerraba la aplicación en lugar de la hoja de debajo.

## 1.10.0 - 2026-11-05

### Novedades

- **Copiar texto de Claude Code entero**: al copiar del terminal (con pulsación larga en el móvil, arrastrando en tmux o con Option+arrastrar y Cmd+C), los párrafos salen en una sola línea, sin los saltos que Claude Code pone al ancho de la pantalla. También se quitan la barra «▎» de las citas, el «●» del principio y la sangría compartida. Las listas, el código, las tablas y las URL largas se respetan.
- **«Copiar tal cual»**: si la limpieza ha cambiado algo, el aviso de «Copiado» trae un botón para copiar el texto como estaba en pantalla.

## 1.9.1 - 2026-11-05

### Arreglos

- **Conexiones muertas**: el servidor central detecta las conexiones que se cortan sin cerrarse (un móvil que se suspende o se queda sin red) y las retira en menos de un minuto. Ya no cuentan como que estás mirando su panel, así que vuelven a llegar sus notificaciones, y desaparecen de «Conectados».
- **Reconexión al volver a la app**: al volver a primer plano o cambiar de red, el panel comprueba que la conexión sigue viva y, si no responde, reconecta al momento en vez de dejar la terminal congelada.
- **«Nuevo space»** se abre sin poner el foco en el campo de texto, así que en el móvil no salta el teclado tapando la lista de carpetas.

## 1.9.0 - 2026-11-05

### Carpetas de «Nuevo space», desde el panel

- Las carpetas que ofrece «Nuevo space» en cada máquina se gestionan en **Ajustes › Carpetas**: se añaden con un navegador de carpetas de la máquina (con interruptor para las ocultas) o escribiendo la ruta, y se pueden renombrar o quitar.
- **Incluir todas sus subcarpetas**: una carpeta puede ofrecer cada una de las que tiene dentro, leídas cada vez que abres «Nuevo space», así que siempre están al día. En ellas se pueden crear proyectos nuevos.
- **Comando al abrir** por máquina (por defecto `claude`, con el modo de permisos elegido; vacío, solo la shell).
- El diálogo de «Nuevo space» muestra la ruta de cada carpeta y las que ya no están (por ejemplo, un disco sin montar) aparecen tachadas.
- Todo se guarda en el servidor central. **El bloque `projects` de la config ya no se usa**: si tu config lo tiene, el hub lo pasa a Ajustes › Carpetas (con sus subcarpetas y su comando) la primera vez que arranca, y avisa en el log de que ya puedes quitarlo. Los atajos de `projects.shortcuts` (`~/.c_dirs`) dejan de leerse: añade esas carpetas en Ajustes.

### Ajustes

- En pantallas grandes, Ajustes es una ventana más amplia y de alto fijo, con las secciones en una barra lateral.
- En el móvil, una lista de secciones; cada una se abre aparte, con «‹ Ajustes» para volver.
- En Carpetas, la máquina se elige en un desplegable que indica cuántas carpetas tiene cada una.

### Móvil

- El botón **Atrás** cierra lo que esté abierto encima (diálogos, menús, Ajustes, Conexiones, el buscador y el cajón lateral) en lugar de salir de la página. Con varios apilados, cierra solo el de arriba.
- Los botones de los diálogos pasan a una segunda línea en pantallas estrechas en vez de partir el texto.

### Arreglos

- En escritorio, Escape cierra solo el diálogo de arriba, no todos los abiertos.

## 1.8.0 - 2026-11-04

### Novedades

- **Modo de permisos de Claude al abrir un proyecto**: el diálogo «Abrir proyecto» tiene la casilla «Saltarse los permisos». Sin marcar, Claude arranca en auto mode (`--permission-mode auto`); marcada, con `--dangerously-skip-permissions`. El panel recuerda la última elección.
- **También al recargar una ventana**: «¿Recargar…?» muestra la misma casilla cuando la ventana tiene algún Claude, y lo reanuda con el modo elegido. Necesita el kit 1.8.0 en la máquina (con un kit anterior, Claude vuelve con su modo por defecto).

## 1.7.2 - 2026-11-03

### Arreglos

- Teclado del móvil: cuando Gboard autocorrige una palabra borrándola y volviéndola a escribir ("claude" → "Claude"), la terminal recibe la minúscula que escribiste.

## 1.7.1 - 2026-11-03

### Arreglos

#### Terminal en el móvil
- Si la autocorrección de Gboard pone en mayúscula la primera letra de una palabra que has escrito en minúscula (por ejemplo, «claude» → «Claude»), la terminal se queda con la minúscula. El resto de correcciones siguen llegando.

#### Claude en worktrees (kit)
- Si Claude ha entrado en un worktree, «Recargar ventana» vuelve a abrir la conversación en vez de perderla: se reanuda desde el directorio donde empezó, y Claude vuelve solo al worktree.
- Lo mismo al restaurar tmux-resurrect y en el comando para reanudar que se copia al cerrar un panel con Claude.

## 1.7.0 - 2026-11-03

### Barra de teclas editable

- La barra de teclas del móvil se edita en Ajustes › Teclas y vale para todo el hub: todos los dispositivos ven la misma.
- Los botones se reordenan arrastrándolos, se renombran y se quitan. Se pueden añadir los de siempre (también Inicio, Fin, Supr y ⌫) o crear uno propio que envíe una tecla, con Ctrl y/o Alt (por ejemplo ^D), o un texto, con o sin Enter (por ejemplo `/clear`).
- «Restablecer» vuelve a la barra de siempre, que sigue siendo la de por defecto.
- Ctrl y Alt de la barra se aplican ahora también a PgUp, Inicio, Fin y Supr.

### Ventana

- El tamaño de letra y «Recargar ventana» pasan al menú ••• de la ventana, y la fila de encima del terminal desaparece en el móvil. El tamaño de letra se cambia ahí sin que el menú se cierre.
- En el móvil, la tira de límites y estados de arriba se desliza en horizontal cuando no cabe, en lugar de cortarse.

### Arreglos

- Pulsar los botones de la barra con el teclado de Android abierto ya no lo cierra a veces.
- Al cambiar a una ventana de otro space, la terminal ocupa siempre todo el alto: antes tmux podía quedarse más bajo hasta cambiar de ventana y volver.

## 1.6.0 - 2026-11-03

### Dictado

- El botón 🎤 se mantiene pulsado mientras hablas: al soltarlo se envía y, si deslizas fuera, se descarta. El modo anterior (tocar y volver a tocar) se puede elegir en Ajustes › Dictado.
- El atajo de teclado se puede cambiar en Ajustes › Dictado (por defecto, Ctrl+Shift+Espacio). Si lo mantienes, graba mientras lo tienes pulsado; si lo pulsas una vez, graba hasta la siguiente pulsación. Escape descarta.
- En el ordenador, el terminal recupera el foco al pegarse el texto.
- El micrófono se abre al empezar a pulsar, sin perder el principio, y en Android vibra al empezar a grabar.

### Tema claro

- Nuevo tema claro (Catppuccin Latte), con el terminal también en claro. Se elige por dispositivo en Ajustes › Dispositivo: Oscuro, Claro o Sistema.
- Se ha ajustado el contraste de los acentos, de los medidores de límites y del texto del terminal pensado para fondo oscuro.

### Iconos de actividad

- El 🔨 se mantiene mientras Claude trabaja por su cuenta: tras aprobar un permiso, tras compactar o tras usar cualquier herramienta, ya no vuelve al 🤖.
- Cada space y cada ventana muestran siempre el estado más urgente de lo que contienen.
- Requiere actualizar el kit de cada máquina (botón «Actualizar» del panel).

### Spaces

- Plegar en una sola fila los spaces que tienen una única ventana es ahora un ajuste del hub (Ajustes › Máquinas), activado por defecto.

## 1.5.0 - 2026-11-02

### Novedades

- **Dictado**: un botón 🎤 en la barra de teclas del móvil y junto a A−/A+ en el escritorio (o Ctrl+Shift+Espacio). Tocas, hablas y vuelves a tocar; ✕ descarta la grabación. El texto se escribe en el panel sin Enter. Todo corre en el servidor central y nada sale de tu red:
  - **Transcripción** con Parakeet TDT 0.6B v3 dentro del propio servidor. Se descarga la primera vez (unos 670 MB) y ocupa ~1 GB de RAM.
  - **Limpieza** con Qwen3.5 4B detrás de llama-server (el servicio `llm` nuevo de `compose.yaml`, unos 3 GB de RAM). Quita las muletillas, se queda con la última versión cuando te corriges («la dos, no, la tres») y corrige los términos técnicos con un glosario y las palabras que hay en la pantalla del panel.
- **Ajustes → Dictado**: activarlo (viene apagado), elegir entre la limpieza o «Sin limpieza», el tiempo máximo de la limpieza (5 a 30 s; pasado ese tiempo, el texto va tal y como se oyó) y el glosario, que viene con términos habituales de Claude Code, git y Docker.

### Arreglos

- Los botones de la barra de teclas ya no vuelven a abrir el teclado de Android si lo habías cerrado con el gesto de atrás.
- Cada despliegue en Docker deja como mucho 1 GB de caché de compilación, que antes crecía sin límite.

Con Docker, para el dictado hay que copiar el servicio `llm` y la variable `TWB_DICTATION_LLM_URL` de `deploy/docker/compose.yaml` al `compose.yaml` del stack y levantarlo con `docker compose up -d llm twb`. El kit de las máquinas no cambia.

## 1.4.0 - 2026-11-01

### Novedades

- **Aviso al cerrar un Claude en tmux**: cerrar un panel, una ventana o un space con algún Claude Code abierto (prefix + x, prefix + X, un Ctrl+W con `kill-pane` o los «Kill» de los menús del clic derecho) abre un popup con cada Claude, su estado, su id de sesión y el comando para reanudarlo (`cd … && claude --resume <id>`). Al confirmar con y, cierra y copia esos comandos al portapapeles y al buffer de tmux (prefix + ]). Sin Claude, cierra sin preguntar; el space sigue pidiendo confirmación.
- **Reanudar desde el panel web**: los diálogos de cerrar ventana, panel y space muestran cada Claude con su comando para reanudarlo y un botón «Copiar»; al confirmar, los comandos se copian solos.

Hace falta actualizar el kit en cada máquina (botón «Actualizar» del panel) para que tmux pregunte y el panel conozca los ids de sesión.

## 1.3.0 - 2026-10-31

### Novedades

- **Lo que te espera, en la pestaña**: mientras haya pendientes, el icono de la pestaña lleva el emoji del más urgente (🙋 pregunta > 💬 permiso > ✅ terminado) y el título dice cuántos hay, por ejemplo «(2) twb».
- **Límites en la status line**: un interruptor en Ajustes › Máquinas quita los límites 5h/7d de la línea de estado de Claude Code en todas las máquinas, para cuando la barra de tmux ya los muestra (por ejemplo, con un módulo de catppuccin). El servidor central la mantiene aunque tmux se reinicie.
- **Ajustes con pestañas**: Dispositivo (notificaciones y silenciar mientras lo usas), Máquinas (límites y búsqueda de actualizaciones) y Cuenta (verificación en dos pasos y sesión, con login por contraseña), con interruptores en vez de botones.

El kit no cambia en esta versión: actualizarlo desde el panel solo lo pone al día en número.

## 1.2.1 - 2026-10-31

### Arreglos

- **Actualizar el kit desde el panel es más seguro**:
  - Si el clon de una máquina no es de twb (su `origin` apunta a otro repo), el panel no lo toca y lo explica.
  - Todos los errores dicen qué clon se intentó actualizar y, cuando importa, su `origin`.
  - Al actualizar desde el panel, `install.sh` ya no recarga el tmux por defecto: lo recarga el servidor central, por el socket de tmux de esa máquina.
- **Desarrollo**: `scripts/test-kit-update.sh` prueba la actualización del kit de punta a punta con un `HOME`, una configuración de git y un tmux temporales.

## 1.2.0 - 2026-10-31

### Novedades

- **Versión del panel a la vista**: al final de la lista (abajo del sidebar en el escritorio) aparece la versión del servidor central y la fecha de su release, en un color discreto. Al tocarla se abren sus notas.

El kit no cambia en esta versión: actualizarlo desde el panel solo lo pone al día en número.

## 1.1.0 - 2026-10-31

### Novedades

- **Actualizar el kit desde el panel**: el aviso de versión nueva tiene un botón «Actualizar», y el menú de cada máquina, «Actualizar el kit a vX.Y.Z». Tras confirmar, el servidor central pasa el clon de cada máquina a la última release por el SSH de siempre, vuelve a aplicar el kit y recarga su tmux. No se cierra nada, los Claude abiertos no se reinician y, si el clon tiene cambios locales, no se toca.
- El kit publica la ruta de su clon (`@twb_kit_dir`) e instala un hook `post-checkout` para quien actualice a mano.

### Cambia la forma de actualizar a mano

El kit va siempre a una release, no a `master`. El clon queda en HEAD separado, así que `git pull` deja de funcionar. A mano, en el clon:

```sh
git fetch --tags && git checkout v1.1.0
```

Los kits 1.0.0 se pueden actualizar ya desde el panel: si no publican la ruta del clon, se usa `~/tmux-web-bridge`.

## 1.0.0 - 2026-10-31

Primera versión publicada de twb. A partir de ahora, el panel avisa cuando sale una release nueva.

- **Pendientes primero**: los Claude que te esperan (🙋 pregunta, 💬 permiso, ✅ terminado) de todas las máquinas.
- **Vista de ventanas** en miniatura y en vivo, y **terminal completa** con barra de teclas para el móvil, selección con el dedo y reconexión automática al volver a la app.
- **Control completo** de spaces, ventanas y paneles, y «Nuevo space» desde un proyecto.
- **Notificaciones push** con botones para responder desde la propia notificación.
- **Varias máquinas** (macOS, Linux, WSL) desde un único servidor central, por SSH.
- **Límites de uso** de Claude por cuenta, y quién está conectado al panel.
- **Buscar actualizaciones**: una vez al día, aviso de versión nueva del servidor central o del kit de alguna máquina (se desactiva en Ajustes).
