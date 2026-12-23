## Why

A security audit of the code found places where text the owner did not choose is taken for something else. tmux expands formats in the folders and names it receives, and `#(…)` in a format runs a command, so a folder with such a name (a cloned repository can carry one) runs code when its window is reloaded or its space is opened. The Copilot usage reader trusts what the machine's `curl` settings, its token variables and GitHub's answer hold. No GitHub issue exists for this change.

## What Changes

- **Folder names (host-kit, server)**: a folder's name never runs a command, whichever of the panel or the kit opens a space on it, reloads its window or resumes its agent. This covers `#(…)`, a quote in the kit's «new space» shortcuts, and control characters in the copied resume command.
- **Folder names with a TAB or a new line (host-kit)**: the resume command keeps the whole folder and nothing of the folder's name ends inside the command.
- **Session ids (host-kit, shared)**: an id that is not made of letters, digits, `.`, `_` and `-` is not typed nor copied: the agent is resumed as when it has none.
- **Window and space names (host-kit, server)**: a name with `#`, or that ends in `;`, is kept as given instead of being read by tmux as a format or as the end of the command. The kit's prompts to name a space keep it too, and the kit takes `prefix + ,`, tmux's prompt to rename a window: Enter on the name of a folder it offers ran the `#(…)` in it.
- **Folder names that end in spaces or a new line (host-kit, server)**: the folder opened, reloaded or resumed is that one, not the one named the same without them.
- **The kit's prompts on older tmux (host-kit)**: a name typed or offered in them runs nothing and is kept on every tmux the kit admits, and the shortcuts to the next and previous space start from the current one on tmux 3.2 and 3.3 too.
- **Antigravity's permissions (host-kit)**: with `jq` 1.6 the kit's hook approved every tool of `agy`; it approves only the kit's own commands, whichever `jq` the machine has.
- **A subfolder with a TAB in its name (server)**: the space opens in that subfolder, not in the one named like the part before the TAB.
- **Copilot token (server)**: the token cannot reach the hub through what `curl` prints with `verbose` or `trace` in the machine's `~/.curlrc`, and a value that is not shaped like a token is not used, so it cannot add options to `curl`.
- **GitHub's answer (server, shared)**: the login, the plan and the messages are bounded and carry no control characters, and a plan named like a built-in property of an object does not break the panel.

No API contract, stored data or message payload changes. The kit's script `tmux-spaces.sh new` accepts a pane id where it took a folder, and still accepts a folder.

## Non-goals

- The notification button that can answer a later permission: it changes how a permission is identified, and goes in a change of its own.
- The «Rename» of tmux's own right-click and `prefix + <` menus, and a prompt of the owner's own `tmux.conf`: tmux expands the name twice there before any script gets it. The kit's prompts (`prefix + N`, `prefix + R`) and `prefix + ,` are covered.
- The folder explorer («Otra carpeta»), which still drops the spaces at the end of the folder it enters: it shows the path it is in, and it shares its reading of paths with the ones taken from the terminal.
- A subfolder with a new line in its name in the list of «Nuevo espacio», which is read by lines.
- A `\` in a name, which tmux itself stores doubled, and a `$` before a letter, which tmux before 3.5 stores as `\$`.
- How the hub reads a folder whose name tmux prints escaped in a way `runFormat` does not undo: a `$` before a letter on tmux 3.4 (`\$`), a carriage return on 3.4 and 3.5 (`\r`). The panel shows it so, and a reload on a machine without the kit starts in another folder. Nothing of it is run.
- What the panel's tree shows of a pane whose folder has a new line in its name: the poll reads it wrong, but nothing of it is run.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-providers`: resuming an agent, on a reload, on a close or after a restore, never runs its folder's name nor an odd session id.
- `new-space-dialog`: opening a space on a folder never runs the folder's name.
- `window-title`: a window's or a space's name is kept as given, and the kit's hook approves no other command of `agy`.
- `list-order`: the next and previous space are counted from the current one on every tmux.
- `copilot-usage`: what `curl` prints never carries the token, a value that is no token is not used, and GitHub's answer is bounded.

## Impact

- **host-kit**: `tmux-window-title.sh`, `tmux-spaces.sh`, `agy-hook.sh`, `copilot-hook.sh`, `lib.sh`, `tmux.conf`; tests `scripts/test-window-title.sh` and `scripts/test-spaces.sh`. The fix reaches a machine when its kit is updated.
- **server**: `actions.ts`, `tasks.ts`, `temp.ts`, `exec.ts`, `copilot-usage.ts`, `kit.ts` (what uninstalling the kit gives back to `prefix + ,`) and their tests.
- **web**: the close dialog's note, `menus.ts`.
- **shared**: `shell.ts`, `panes.ts`, `copilot.ts`, `folders.ts`, `launch.ts`, used by the hub and the panel.
- **External services**: GitHub's `copilot_internal/user`, asked as before.
