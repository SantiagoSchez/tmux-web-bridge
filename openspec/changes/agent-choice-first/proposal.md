# Proposal

## Why

In «Nuevo espacio» and «Nueva ventana» the agent selector and «Saltarse los permisos» sit in the footer, below everything that launches. One tap on a folder, «Temporal» or a worktree launches and closes the dialog, so the owner often leaves it before reaching the choice of agent. What decides the launch has to come before what launches. Three wide buttons at the top would also push the folders down, so the owner wants the selector to be a drop-down, each entry with its agent's moving mascot and its name.

## What Changes

- The first screen of «Nuevo espacio» and «Nueva ventana» shows the agent selector and «Saltarse los permisos» first, right under the title and above the search field. It no longer has a footer.
- The repo step («¿Dónde arranca el agente?») shows them first too, above its list, for the same reason: each of its rows but «Nuevo worktree…» launches with one tap. Its footer keeps only «Atrás».
- The agent selector is a drop-down: closed, it shows the chosen agent's mascot and name; its list, one entry per agent with its moving mascot and name. It changes wherever the panel offers the agent, the forms of tasks, automations and scheduled messages included.
- On a touch screen, where the panel's drop-downs open the system's picker, the agent selector opens the panel's own list, because the system's cannot draw a mascot. The phone's back button closes that list first, and the list stays open when the phone's keyboard hides as it opens. With «Mascotas de los agentes» off there is nothing to draw, and it opens the system's picker.
- On a machine whose «Comando al abrir» starts no agent, «Saltarse los permisos» alone takes that place, as it did in the footer.
- «Nuevo worktree», «Otra carpeta» and «Nueva carpeta» keep the choices where they are: they launch with a button of their footer, and the choices already come before it.

There is no contract change: no API, message or stored data, and no environment variable.

## Non-goals

- Changing which agent the selector proposes, or what each launch sends.
- Moving the choices in the task, automation and scheduled message forms, which launch with a button at their end.
- The extension's dialog, whose agent choice already is a drop-down with only the names.
- Drawings in any other drop-down.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `new-space-dialog`: the launch choices open the first screen and the repo step instead of closing them.
- `launch-agent`: the agent selector is a drop-down.
- `panel-dropdowns`: a drop-down whose options carry a drawing opens the panel's list on a touch screen too.

## Impact

- Layer: `web` (`Dialogs.tsx`, `AgentPicker.tsx` and `Select.tsx` of `web/src/components/`, `web/src/backButton.ts`, `web/src/state.ts`, `web/src/styles.css`), and `shared/dropdown.ts` with its test in `server`. No external service.
- Documents: `docs/dev-standards/web-standards.md`, `docs/FEATURES.md` and a changelog entry.
- GitHub issue: none; the owner asked for it directly.
