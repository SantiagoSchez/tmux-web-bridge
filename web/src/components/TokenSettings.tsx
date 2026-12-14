import { Fragment, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { TokenInfo } from '../../../shared/types';
import { api } from '../api';
import { dialog, toast } from '../state';

// A bearer token of Settings, for a client outside the panel: the browser extension's
// (Settings › Extensión) or the read-only status token (Settings › Ruta de estado). Shown once, when
// made; the hub keeps only its hash.

const since = (t?: number) => (t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Something the client needs beside a new token (an address, an example), with its copy button. */
export interface TokenExtra {
  /** What it is, before it: «Dirección del panel». */
  label: string;
  text: string;
  /** The copy button, and the toast's subject: «Copiar dirección», «Dirección». */
  button: string;
  what: string;
  /** Shown as a block of its own, for a long text. */
  block?: boolean;
}

export interface TokenSettingsProps {
  /** Its routes: GET for its state, POST to make one, POST <path>/revoke. */
  path: string;
  title: string;
  description: ComponentChildren;
  /** The state without a token. */
  none: string;
  /** What making another one breaks, and what revoking it stops. */
  replaceMessage: string;
  revokeMessage: string;
  /** What to show beside a new token. */
  extras: (token: string) => TokenExtra[];
}

export function TokenSettings({ path, title, description, none, replaceMessage, revokeMessage, extras }: TokenSettingsProps) {
  const [info, setInfo] = useState<TokenInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<TokenInfo>(path).then(setInfo, () => setInfo(null));
  }, [path]);

  const generate = async () => {
    setBusy(true);
    try {
      const res = await api<{ token: string; info: TokenInfo }>(path, {});
      setToken(res.token);
      setInfo(res.info);
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmGenerate = () => {
    if (!info?.active) return void generate();
    dialog.value = {
      kind: 'confirm',
      title: '¿Generar otro token?',
      message: replaceMessage,
      confirm: 'Generar otro',
      onSubmit: () => void generate(),
    };
  };

  const revoke = () => {
    dialog.value = {
      kind: 'confirm',
      title: '¿Revocar el token?',
      message: revokeMessage,
      confirm: 'Revocar',
      danger: true,
      onSubmit: () => {
        api<TokenInfo>(`${path}/revoke`, {}).then(
          (i) => {
            setInfo(i);
            setToken(null);
            toast('Token revocado');
          },
          (err: Error) => toast(err.message, 'error'),
        );
      },
    };
  };

  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast(`${what} copiado`),
      () => toast('No se pudo copiar', 'error'),
    );

  if (!info) return null;
  const shown = token ? extras(token) : [];
  return (
    <section class="setting">
      <h3>{title}</h3>
      <p class="dim small">{description}</p>

      {token ? (
        <>
          <p class="settings-state">Copia el token ahora: no se volverá a mostrar.</p>
          <code class="ext-token">{token}</code>
          {shown.map((e) =>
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
            {shown.map((e) => (
              <button key={e.what} class="btn" onClick={() => copy(e.text, e.what)}>
                {e.button}
              </button>
            ))}
            <button class="btn btn-primary" onClick={() => copy(token, 'Token')}>
              Copiar token
            </button>
          </div>
        </>
      ) : (
        <p class="settings-state">{info.active ? `Hay un token activo desde el ${since(info.createdAt)}.` : none}</p>
      )}

      <div class="row-btns">
        {info.active && (
          <button class="btn" onClick={revoke} disabled={busy}>
            Revocar
          </button>
        )}
        <button class={`btn ${info.active ? '' : 'btn-primary'}`} onClick={confirmGenerate} disabled={busy}>
          {info.active ? 'Generar otro' : 'Generar token'}
        </button>
      </div>
    </section>
  );
}
