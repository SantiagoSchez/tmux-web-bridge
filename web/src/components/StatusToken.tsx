import { TokenSettings } from './TokenSettings';

// Settings › Ruta de estado: the read-only status token, for a program outside the panel (a button
// box, a desktop widget) that asks GET /api/status which Claude waits or works.

export function StatusTokenSettings() {
  const address = `${location.origin}/api/status`;
  return (
    <TokenSettings
      path="/api/status-token"
      title="Ruta de estado"
      description={
        <>
          Un programa fuera del panel (una botonera, un widget del escritorio, un atajo) puede preguntar a <code>GET /api/status</code> qué Claude te espera en cada máquina: los paneles
          que preguntan, piden atención, han terminado o trabajan, con el enlace para abrirlos, el recuento por estado, las tareas de Inbox y Doing, la carga de cada máquina y el uso de los límites de cada cuenta. Se autentica con su propio token,
          que solo lee: no puede lanzar tareas ni escribir en ningún panel.
        </>
      }
      none="Sin token: la ruta de estado no responde a nadie."
      replaceMessage="El token actual dejará de funcionar: tendrás que poner el nuevo en el programa que consulta el estado."
      revokeMessage="La ruta de estado dejará de responder hasta que generes otro token."
      extras={(token) => [
        { label: 'Dirección de la ruta', text: address, button: 'Copiar dirección', what: 'Dirección' },
        { label: 'Ejemplo', text: `curl -H 'Authorization: Bearer ${token}' ${address}`, button: 'Copiar ejemplo', what: 'Ejemplo', block: true },
      ]}
    />
  );
}
