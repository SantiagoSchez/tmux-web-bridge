# Proposal

GitHub issue: [#119 Cuentas de Gemini: añadir, cambiar, límites y rotación](https://github.com/SantiagoSchez/tmux-web-bridge/issues/119), phase 4 of the multi-agent epic #116.

## Why

twb runs Antigravity (`agy`) next to Claude Code since phases 1 to 3, but only Claude Code's accounts can be added, watched and switched from the panel. The owner uses Gemini accounts with 5-hour and weekly quotas per model group and today has to sign in on each machine by hand and has no view of how much quota each account has left.

The experiment of the issue (one account, agy 1.6.1) settled how agy behaves: a running agy keeps its login in memory and never adopts a login written under it, so a switch has to restart the machine's agy; `agy login --no-browser` signs in with agy's own client; `agy --no-server -p /usage --output-format json`, run with a login in a temporary home, reads any account's quota without calling internal endpoints, and renews the login itself.

## What Changes

- **Gemini accounts in the hub.** The hub keeps Antigravity's Google accounts apart from Claude Code's, in a file of their own, one login per account (Google's refresh tokens are not single-use, so no spare logins).
- **Adding an account from the panel.** «Añadir una cuenta de Gemini» in a new Ajustes › Antigravity section opens a login dialog: the hub runs `agy login --no-browser` over SSH on a connected machine with agy, in a temporary home that never touches that machine's login, shows the sign-in link and passes on the code the owner pastes. It keeps the login and deletes the temporary home.
- **Each machine's Gemini account.** The hub reads the agy login of each machine (the file on Linux, the Keychain item on a Mac) and shows which account it is on; a login of an account the hub does not know is adopted, as with Claude Code.
- **Switching a machine's Gemini account.** «Usar aquí» or the account's menu writes the new login on the machine at once; the agy already running keeps the old account until the owner restarts it, so the hub never restarts an agy on its own. The panel shows the switch as pending with «Reiniciar agy», which stops the machine's shared agy server and restarts each agy pane on its conversation (`--conversation <id>`). Once no agy pane of the machine is working, «Actividad» says the agy can be restarted, with the same button.
- **Quota.** Every 10 minutes the hub reads each Gemini account's four quota buckets (Gemini 5 h, Gemini weekly, Claude and GPT 5 h, Claude and GPT weekly) with `agy -p /usage` in a temporary home on a connected machine with agy. The host kit publishes the live quota and email of agy's statusline, which completes those readings as Claude's statusline readings do.
- **Limits strip with each account's agent.** Each account of the usage strip starts with its agent's mascot, Claude Code's or Antigravity's, with no heading per agent; a Gemini row shows its four buckets, each with its forecast of when it runs out.
- **One structure for both agents' settings.** Ajustes › Claude Code and Ajustes › Antigravity show the same cards in the same order, with the same labels: the agent's accounts (each with its machines and its actions, and the add button last), its machines with the account each is on, and the limit thresholds; then what only that agent has. Claude Code's accounts get a list in Ajustes for the first time, with the actions of their menu in the strip.
- **A slow renewal is not a lost login.** agy answers `/usage` with the same «authentication failed or timed out» when Google refuses the login and when renewing the access token times out, so one such answer only says why the quota could not be read; an account needs a new login after three in a row, it is still read meanwhile, and a reading, or a machine that renewed the same login, clears the mark.
- **A warning instead of an automatic switch.** Consumer Gemini plans reportedly do not allow automatic account rotation to get around limits, so the hub never switches a Gemini account on its own. When a machine's Gemini account passes the Gemini 5-hour or weekly threshold (set in Ajustes › Antigravity), the hub warns once per window in «Actividad» and by push, naming the account with most margin, and the «Actividad» entry switches the machine to it with one tap. The automatic switch of Claude Code accounts stays as it is, and only ever moves among Claude Code accounts.
- **Removing a Gemini account** forgets it and its login; the machines on it keep their agy logged in, and the hub does not adopt that login again until the account is added back.
- **Status route and Stream Deck.** `GET /api/status` lists the Gemini accounts too, each account with its agent; a Gemini account's 5-hour and weekly use are its Gemini bucket's. The Stream Deck limits key, renamed «Límites de las cuentas», offers them by alias marked «(Gemini)».

## Capabilities

### New Capabilities

- `gemini-accounts`: Antigravity's Google accounts in the hub: adding one through agy's own login, reading each machine's account, switching it and leaving the restart of the machine's agy to the owner, reading each account's quota with `/usage`, the threshold warning with its one-tap switch, and removal.

### Modified Capabilities

- `usage-limits`: each account of the strip shows its agent's mascot, and a Gemini account's row shows its four quota buckets with their forecast.
- `account-auto-switch`: the automatic switch moves only among Claude Code accounts.
- `agent-providers`: the kit publishes agy's account and quota from its statusline.
- `status-api`: the account list carries each account's agent and includes the Gemini accounts.
- `stream-deck-plugin`: the limits key is renamed and tells Gemini accounts apart in its account list.
- `settings-screen`: a new «Antigravity» section after «Claude Code», and both sections with one structure: accounts, machines, thresholds.
- `claude-accounts`: «Añadir una cuenta de Claude» moves to the list of Claude accounts in Ajustes › Claude Code.

## Impact

- **Layers:** `server` (new Gemini account manager and its machine scripts, the quota reader, the warning, the status route, `shared/` types), `web` (limits strip by agent, Gemini rows, login dialog, Ajustes › Antigravity, the «Actividad» entry with its switch button), `host-kit` (`agy-statusline.sh` publishes email and quota), `stream-deck-plugin` (account labels and the key's name). `browser-extension` is untouched.
- **External services:** Google sign-in and Antigravity's quota, both only through the `agy` CLI installed on the owner's machines; the hub calls no Google endpoint itself.
- **Contract changes:**
  - `GET /api/status`: `StatusAccount` gains `agent` and the list gains the Gemini accounts. Programs outside the repository read this route; the owner agreed to the change.
  - WebSocket messages: new account operations for Gemini (login start and finish, switch, rename, remove) and a Gemini accounts payload; new usage samples for the Gemini buckets.
  - tmux options: a new global option `@agent_quota` published by the kit, read by a hub only from the kit version of this change.
  - Hub data: a new file `gemini-accounts.json`; `accounts.json` and Claude's accounts are unchanged.
  - No new environment variable.
- **Risk:** Google's terms for consumer plans are unclear about several accounts of one person; the change keeps every switch in the owner's hands.

## Non-goals

- An automatic switch of Gemini accounts.
- Gemini API keys, Gemini Enterprise or Vertex AI logins.
- agy logins kept in the Linux Secret Service: the hub reads and writes the file agy falls back to, which is what it uses on a machine reached over SSH.
- Holding back «Tareas» launches on a machine whose Gemini account is past a threshold (Claude Code's accounts keep doing it).
- Codex accounts (Issue #120).
