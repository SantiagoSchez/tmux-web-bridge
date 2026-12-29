import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import { DEFAULT_TEMPLATE } from '../../../shared/trello';
import type { TrelloInfo } from '../../../shared/types';
import { api } from '../api';
import { hubSettings, toast } from '../state';
import { hub } from '../ws';

// Settings › Trello: the hub's Trello account and the prompt template of the tasks on a card.

/** The hub's Trello account, as last read: the drawer's button shows with one. */
export const trelloInfo = signal<TrelloInfo | null>(null);

export function loadTrelloInfo(fresh = false): Promise<void> {
  return api<TrelloInfo>(`/api/trello${fresh ? '?fresh=1' : ''}`).then(
    (i) => void (trelloInfo.value = i),
    () => {},
  );
}

/** The hub's Trello account and the prompt template, for the panel and the extension. */
export function TrelloAccountSettings() {
  const info = trelloInfo.value;
  const [key, setKey] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const saved = hubSettings.value?.trelloPromptTemplate ?? DEFAULT_TEMPLATE;
  const [template, setTemplate] = useState(saved);
  useEffect(() => setTemplate(saved), [saved]);
  useEffect(() => void loadTrelloInfo(true), []);

  const save = async () => {
    setBusy(true);
    try {
      trelloInfo.value = await api<TrelloInfo>('/api/trello', { key, token });
      setKey('');
      setToken('');
      setEditing(false);
      toast('Cuenta de Trello guardada');
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const forget = async () => {
    trelloInfo.value = await api<TrelloInfo>('/api/trello/forget', {});
    toast('Cuenta de Trello olvidada');
  };

  const form = !info?.configured || editing;
  return (
    <>
      <section class="setting">
        <h3>Cuenta de Trello</h3>
        <p class="dim small">
          Con ella, el explorador del tablero <strong>Agentes</strong> enseña tus tableros y, al lanzar una tarea sobre una tarjeta (desde el panel o desde la
          extensión), el panel la mueve a Doing y la comenta, y a Done cuando la tarea termina. La API key y el token son los de un Power-Up tuyo, en{' '}
          <a href="https://trello.com/power-ups/admin" target="_blank" rel="noreferrer">
            trello.com/power-ups/admin
          </a>
          .
        </p>
        {info?.configured && (
          <p class="settings-state">{info.error ? `Trello no contesta: ${info.error}` : `Conectado como ${info.member}.`}</p>
        )}
        {form ? (
          <form
            class="folder-picker"
            onSubmit={(e) => {
              e.preventDefault();
              if (key.trim() && token.trim()) void save();
            }}
          >
            <label class="folder-name">
              <span class="dim small">API key</span>
              <input class="text-input mono" value={key} autocomplete="off" spellcheck={false} onInput={(e) => setKey(e.currentTarget.value)} />
            </label>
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
              <button type="submit" class="btn btn-primary" disabled={busy || !key.trim() || !token.trim()}>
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
          Lo que se le pide al agente con una tarjeta, desde el tablero o desde la extensión: <code>{'{url}'}</code>, <code>{'{name}'}</code>,{' '}
          <code>{'{shortLink}'}</code> y <code>{'{board}'}</code> de la tarjeta. Se puede retocar antes de lanzar.
        </p>
        <textarea class="text-input mono" rows={3} value={template} spellcheck={false} onInput={(e) => setTemplate(e.currentTarget.value)} />
        <div class="row-btns">
          <button class="btn btn-primary" disabled={template.trim() === saved} onClick={() => hub.send({ t: 'settings', settings: { trelloPromptTemplate: template } })}>
            Guardar
          </button>
        </div>
      </section>
    </>
  );
}
