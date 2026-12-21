import { Fragment } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { AccessLevel, AccessToken } from '../../../shared/types';
import { api } from '../api';
import { dialog, toast } from '../state';

// Settings › Tokens de acceso: the named tokens of the clients outside the panel (the browser
// extension, a mail client, a status widget), each read-only or read-write. A new token is shown
// once; the hub keeps only its hash.

const ACCESS_LABEL: Record<AccessLevel, string> = { read: 'Solo lectura', write: 'Lectura y escritura' };

const day = (t: number) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

/** A token just made, shown once with what its client needs. */
interface Made {
  id: string;
  token: string;
}

/** Something the client needs beside a new token (an address, an example), with its copy button. */
interface Extra {
  /** What it is, before it: «Dirección del panel». */
  label: string;
  text: string;
  /** The copy button, and the toast's subject: «Copiar dirección», «Dirección». */
  button: string;
  what: string;
  /** Shown as a block of its own, for a long text. */
  block?: boolean;
}

const copy = (text: string, what: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast(`${what} copiado`),
    () => toast('No se pudo copiar', 'error'),
  );

export function AccessTokens() {
  const [tokens, setTokens] = useState<AccessToken[] | null>(null);
  const [name, setName] = useState('');
  const [access, setAccess] = useState<AccessLevel>('read');
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<Made | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<AccessToken[]>('/api/tokens').then(setTokens, (err: Error) => toast(err.message, 'error'));
  }, []);

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ token: string; entry: AccessToken }>('/api/tokens', { name: name.trim(), access });
      setMade({ id: res.entry.id, token: res.token });
      setTokens((list) => [...(list ?? []), res.entry]);
      setName('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = (t: AccessToken) => {
    dialog.value = {
      kind: 'confirm',
      title: `¿Revocar «${t.name}»?`,
      message: 'Los programas que usan este token dejarán de funcionar al instante. No se puede deshacer.',
      confirm: 'Revocar',
      danger: true,
      onSubmit: () => {
        api<AccessToken[]>(`/api/tokens/${encodeURIComponent(t.id)}/revoke`, {}).then(
          (list) => {
            setTokens(list);
            setMade((m) => (m?.id === t.id ? null : m));
            toast('Token revocado');
          },
          (err: Error) => toast(err.message, 'error'),
        );
      },
    };
  };

  const statusUrl = `${location.origin}/api/status`;
  const extras: Extra[] = made
    ? [
        { label: 'Dirección del panel', text: location.origin, button: 'Copiar dirección del panel', what: 'Dirección del panel' },
        { label: 'Dirección del estado', text: statusUrl, button: 'Copiar dirección del estado', what: 'Dirección del estado' },
        { label: 'Ejemplo', text: `curl -H 'Authorization: Bearer ${made.token}' ${statusUrl}`, button: 'Copiar ejemplo', what: 'Ejemplo', block: true },
      ]
    : [];

  return (
    <>
      <section class="setting">
        <h3>Qué puede hacer cada token</h3>
        <p class="dim small">
          Un programa fuera del panel (la extensión de Chrome, un cliente de correo, un widget del escritorio, una botonera) se conecta con su propio token, que puedes revocar sin tocar los demás.
          Cada token tiene un permiso:
        </p>
        <p class="dim small">
          <strong>Solo lectura</strong>: consulta <code>GET /api/status</code> (qué agente te espera en cada máquina, las tareas, la carga y los límites) y las consultas de la extensión (máquinas, carpetas, tarjetas e
          issues), pero no cambia nada.
        </p>
        <p class="dim small">
          <strong>Lectura y escritura</strong>: además añade tareas al tablero desde la extensión o desde un cliente de correo.
        </p>
      </section>

      <section class="setting">
        <h3>Nuevo token</h3>
        <form
          class="folder-picker"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <label class="folder-name">
            <span class="dim small">Nombre</span>
            <input
              class="text-input"
              value={name}
              maxLength={60}
              placeholder="p. ej. Cliente de correo"
              autocomplete="off"
              spellcheck={false}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <div class="folder-name">
            <span class="dim small">Permiso</span>
            <div class="seg" role="radiogroup" aria-label="Permiso">
              {(['read', 'write'] as const).map((a) => (
                <button key={a} type="button" role="radio" aria-checked={access === a} class={access === a ? 'on' : ''} onClick={() => setAccess(a)}>
                  {ACCESS_LABEL[a]}
                </button>
              ))}
            </div>
          </div>
          {error && <p class="settings-state">{error}</p>}
          <div class="row-btns">
            <button type="submit" class="btn btn-primary" disabled={busy || !name.trim()}>
              Crear token
            </button>
          </div>
        </form>

        {made && (
          <>
            <p class="settings-state">Copia el token ahora: no se volverá a mostrar.</p>
            <code class="ext-token">{made.token}</code>
            {extras.map((e) =>
              e.block ? (
                <Fragment key={e.what}>
                  <p class="dim small">{e.label}:</p>
                  <code class="ext-token">{e.text}</code>
                </Fragment>
              ) : (
                <p key={e.what} class="dim small">
                  {e.label}: <code>{e.text}</code>
                </p>
              ),
            )}
            <div class="row-btns">
              {extras.map((e) => (
                <button key={e.what} class="btn" onClick={() => void copy(e.text, e.what)}>
                  {e.button}
                </button>
              ))}
              <button class="btn btn-primary" onClick={() => void copy(made.token, 'Token')}>
                Copiar token
              </button>
            </div>
          </>
        )}
      </section>

      {tokens && (
        <section class="setting">
          <h3>Tokens activos</h3>
          {tokens.length === 0 ? (
            <p class="settings-state">Sin tokens: ningún programa puede conectarse.</p>
          ) : (
            <ul class="ext-hosts">
              {tokens.map((t) => (
                <li key={t.id}>
                  <div class="ext-host">
                    <span class="ext-host-text">
                      <span class="project-name">{t.name}</span>
                      <span class="project-hint">{ACCESS_LABEL[t.access]}</span>
                      <span class="project-hint">Creado el {day(t.createdAt)}</span>
                      <span class="project-hint">{t.lastUsedAt ? `Último uso: ${day(t.lastUsedAt)}` : 'Sin usar'}</span>
                    </span>
                    <button class="btn" aria-label={`Revocar ${t.name}`} onClick={() => revoke(t)}>
                      Revocar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
