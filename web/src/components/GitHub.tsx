import { useEffect, useState } from 'preact/hooks';
import { DEFAULT_GITHUB_TEMPLATE } from '../../../shared/github';
import type { GitHubInfo } from '../../../shared/types';
import { api } from '../api';
import { hubSettings, toast } from '../state';
import { hub } from '../ws';

// Settings › GitHub: the hub's GitHub account (a token), with which the «Agentes» explorer lists
// the repositories and their issues, and a board task on an issue assigns it to the token's
// user and comments when it moves to Doing, and closes it when it moves to Done.

/** The hub's GitHub account and the prompt template of the tasks on an issue. */
export function GitHubSettings() {
  const [info, setInfo] = useState<GitHubInfo | null>(null);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const saved = hubSettings.value?.githubPromptTemplate ?? DEFAULT_GITHUB_TEMPLATE;
  const [template, setTemplate] = useState(saved);
  useEffect(() => setTemplate(saved), [saved]);
  useEffect(() => {
    api<GitHubInfo>('/api/github?fresh=1').then(setInfo, () => setInfo(null));
  }, []);

  const save = async () => {
    setBusy(true);
    try {
      setInfo(await api<GitHubInfo>('/api/github', { token }));
      setToken('');
      setEditing(false);
      toast('Cuenta de GitHub guardada');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const forget = async () => {
    setInfo(await api<GitHubInfo>('/api/github/forget', {}));
    toast('Cuenta de GitHub olvidada');
  };

  const form = !info?.configured || editing;
  return (
    <>
      <section class="setting">
        <h3>Cuenta de GitHub</h3>
        <p class="dim small">
          Con ella, el explorador del tablero <strong>Agentes</strong> enseña tus repositorios y sus issues y, al lanzar una tarea sobre un issue (desde el panel o
          desde la extensión), el panel lo lee, se lo asigna al usuario del token y lo comenta, y lo cierra cuando la tarea termina. Las tarjetas enlazan además las
          pull requests de la rama de cada tarea. El token solo necesita leer y escribir los issues y leer las pull requests: créalo de grano fino en{' '}
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
            github.com/settings/personal-access-tokens
          </a>
          , con los permisos <strong>Issues</strong> (lectura y escritura) y <strong>Pull requests</strong> (lectura) en los repositorios que elijas. Uno clásico necesita <code>repo</code>, que
          permite mucho más.
        </p>
        {info?.configured && <p class="settings-state">{info.error ? `GitHub no contesta: ${info.error}` : `Conectado como ${info.user}.`}</p>}
        {info?.pullsDenied?.length ? (
          <p class="settings-state">
            Al token le falta el permiso <strong>Pull requests</strong> (lectura) en {info.pullsDenied.join(', ')}: las tarjetas de esas tareas no enlazan sus pull requests.
          </p>
        ) : null}
        {form ? (
          <form
            class="folder-picker"
            onSubmit={(e) => {
              e.preventDefault();
              if (token.trim()) void save();
            }}
          >
            <label class="folder-name">
              <span class="dim small">Token</span>
              <input class="text-input mono" type="password" value={token} autocomplete="off" spellcheck={false} onInput={(e) => setToken(e.currentTarget.value)} />
            </label>
            <div class="row-btns">
              {editing && (
                <button type="button" class="btn" onClick={() => setEditing(false)}>
                  Cancelar
                </button>
              )}
              <button type="submit" class="btn btn-primary" disabled={busy || !token.trim()}>
                {busy ? 'Probando…' : 'Guardar y probar'}
              </button>
            </div>
          </form>
        ) : (
          <div class="row-btns">
            <button class="btn" onClick={() => void forget()}>
              Olvidar
            </button>
            <button class="btn" onClick={() => setEditing(true)}>
              Cambiar
            </button>
          </div>
        )}
      </section>
      <section class="setting">
        <h3>Prompt de las tareas</h3>
        <p class="dim small">
          Lo que se le pide al agente con un issue, desde la extensión: <code>{'{url}'}</code>, <code>{'{title}'}</code>, <code>{'{number}'}</code> y{' '}
          <code>{'{repo}'}</code> del issue. Se puede retocar antes de lanzar.
        </p>
        <textarea class="text-input mono" rows={3} value={template} spellcheck={false} onInput={(e) => setTemplate(e.currentTarget.value)} />
        <div class="row-btns">
          <button class="btn btn-primary" disabled={template.trim() === saved} onClick={() => hub.send({ t: 'settings', settings: { githubPromptTemplate: template } })}>
            Guardar
          </button>
        </div>
      </section>
    </>
  );
}
