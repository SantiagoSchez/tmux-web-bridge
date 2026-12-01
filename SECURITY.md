# Política de seguridad

## Cómo informar de una vulnerabilidad

Usa el formulario privado de GitHub: [Report a vulnerability](https://github.com/SantiagoSchez/tmux-web-bridge/security/advisories/new), en la pestaña **Security** del repositorio.

Es el único canal para vulnerabilidades. No abras un issue público ni lo cuentes en un pull request: twb da acceso a las terminales de tus máquinas, así que un fallo que exija haber iniciado sesión también puede ser grave.

Incluye en el informe:

- la versión de twb (la del pie de la lista del panel, o el archivo `VERSION`) y el método de acceso (`auth.method`);
- la parte afectada: el servidor central, el panel web, el kit de las máquinas o la extensión de Trello;
- los pasos para reproducirlo y lo que consigue quien lo aprovecha.

## Qué pasa después

twb es un proyecto personal con un solo mantenedor. No hay un plazo de respuesta fijo: los informes se contestan en cuanto es posible, por el mismo formulario.

Te pido que no publiques los detalles hasta que salga la versión que lo arregla. Cuando salga, el aviso de seguridad del repositorio lo explicará y te nombrará, si quieres.

## Versiones con soporte

Solo la última versión publicada. Los arreglos de seguridad salen en una versión nueva; las anteriores no se parchean. Para recibirlos, actualiza el servidor central y el kit de cada máquina como explica [Actualizaciones](README.md#actualizaciones).

## Fallos que no son de seguridad

Un fallo de fiabilidad sin impacto en la seguridad (un cuelgue, un dato mal mostrado, una reconexión que no llega) puede ir como [issue normal](https://github.com/SantiagoSchez/tmux-web-bridge/issues/new). Si no sabes si afecta a la seguridad, usa el formulario privado.
