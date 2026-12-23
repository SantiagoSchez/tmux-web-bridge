## Context

See proposal.md for the motivation. What tmux does with each argument was measured on tmux 3.8, on a server of its own:

| Argument | `#(…)` in it |
|---|---|
| `-c` of `new-session`, `new-window`, `respawn-pane` | runs |
| `-s` of `new-session`, `-n` of `new-window` | runs |
| `run-shell`, a value inside single quotes | a quote in the value runs the rest |
| `rename-window`, `rename-session` | does not run, but formats are expanded and the name comes out distorted |

In all of them `##` stands for a plain `#`. The exception is a run of `#` right before a `[` (a style): tmux leaves it as it is, so it is never doubled. tmux prints the TABs and new lines of a path as they are in `display-message -p` and `list-panes`.

The kit already doubles `#` in its popup and its confirmation, and the hub in part of its calls (`tmuxLiteral`, and a loose `.replace(/#/g, '##')` in others).

## Goals / Non-Goals

**Goals:**

- One way per layer to pass text to tmux, applied at each call that takes a folder or a name.
- No parsing of a folder out of a line that can hold its separator.

**Non-Goals:**

- Refusing folders with odd names: they keep working.
- Changing the format of the state files or of the poll.

## Decisions

### D1. Text goes to tmux with its `#` doubled, at the call

The hub uses `tmuxLiteral`, moved from `tasks.ts` to `exec.ts` beside `shq` and `shQuote`, since `actions.ts` cannot import from `tasks.ts` without a cycle. It replaces the loose replacements in `actions.ts` and is added to `openSpace` (`-s`), `newSession`, `newWindow`, `renameSession`, `renameWindow` and the fallback of `reloadWindow`. The kit calls `tmux_arg` in `cmd_reload`, `cmd_new`, `cmd_rename`, the active name of `cmd_refresh` and `agy-hook.sh`, which no longer drops the `#` of Antigravity's titles. It answers in a variable, `TMUX_ARG`, and not in its output, to start no subshell in every hook.

Escaping at the call, and not where the value is read, keeps comparisons with the real name (`openSpace` looks for an open space by its name; `has-session -t "=…"` does not expand).

A direct argument that ends in `;` is also a command separator for tmux, which drops it and takes the arguments that follow as another command. `tmuxArg` (`exec.ts`) is `tmuxLiteral` plus that last `;` written `\;`, and it is what a folder or a name goes through as an argument; `tmuxLiteral` alone stays for text inside a command string that tmux parses (`if-shell`), where the quotes already hold the `;`. What tmux keeps without expanding it (an option's value, a `=name` target) takes only the last `;`: `tmuxValue`. The kit has the same in `lib.sh`: `tmux_arg` and `tmux_value`.

Alternative: refuse a name with `#(`. Rejected: `#` is common in names («issue #42»), and a list of forbidden forms misses one.

### D2. The kit's shortcuts pass the pane, not its folder

`tmux.conf` calls `tmux-spaces.sh new '#{client_name}' '#{pane_id}'`, and `cmd_new` asks tmux for that pane's folder when its argument is `%` and digits. No quoting of a folder inside `run-shell` is left. An argument that is not a pane id is still a folder: the owner's own `tmux.conf`, or one loaded before the update, passes it.

Alternative: `#{q:pane_current_path}` without quotes. It ran nothing in the tests, but it loses a new line and depends on tmux's list of escaped characters.

### D3. A folder is never cut out of a line

`agent_resume` keeps answering `<folder>\t<command>`, and its callers split at the last TAB: the command never holds one, the folder may. `claude_panes` stops printing the folder: whoever needs it asks tmux for the pane's (`display-message -p -t <pane> '#{pane_current_path}'`), before the pane is closed. The name it prints in the folder's place when there is none loses its control characters, so a folder cannot add a column or a line.

The hub's fallback of `reloadWindow` does the same: it lists the window's pane ids alone and asks each pane's folder by its id. With the folder in the listing, one named with a new line, a pane id and a TAB forged a line that restarted another pane.

Alternative: the separator `\x1f`. A folder's name can hold it too.

### D4. A session id is checked where the command is built

`agent_resume` in `lib.sh` treats an id that does not match `^[A-Za-z0-9_.][A-Za-z0-9_.-]*$` as no id, and `resumeCommand` in `shared/panes.ts` does the same for the three agents. The panel's close dialog uses that same check for its note that no session id is kept. The ids come from the agents' hooks and from tmux options, which another program on the machine can write.

### D5. The panel's resume command quotes the folder with `shellWord`

`shellPath` keeps a plain path as it is and hands any other to `shellWord`, which already writes control characters as `$'…'`. Between single quotes an escape sequence in the folder's name could end the terminal's bracketed paste and run what follows.

### D6. `curl` runs with `--no-verbose --libcurl /dev/null`, and only its error line is sent

`--no-verbose` on the command line undoes `verbose`, `trace` and `trace-ascii` of `~/.curlrc`, checked against curl 8.14 with each of them, to stderr and to stdout. `--libcurl /dev/null` undoes a `libcurl` there, which writes the request as source code, header included. The reason of a failure is the last line `curl: (<n>) …` of what it printed, or a fixed text when there is none, so another setting that prints more does not reach the hub either.

Alternative: `curl -q`, which ignores `~/.curlrc`. Rejected: a machine behind a proxy set there would stop reading.

### D7. A token is a word of letters, digits, `.`, `_` and `-`

`usable()` refuses any other character, as it refuses a classic token. GitHub's tokens (`gho_`, `ghu_`, `github_pat_`) only have these. The value goes in `curl`'s configuration between quotes, where a quote or a new line would add options.

### D8. GitHub's answer is bounded in the parser

`parseCopilotUsage` is the door of what the script answers: a login must match `/^[A-Za-z0-9_-]{1,100}$/` (an enterprise login carries `_`), and the plan, the message and the reason lose control characters and are cut (40 characters the plan, 200 the others). What the panel, the pushes and the log show comes from there. `copilotPlanName` looks a plan up only among its own names (`Object.hasOwn`).

### D9. A name typed in a prompt goes to the script through a tmux option

`rename-session` and `rename-window` run the `#(…)` of a name when a client's prompt calls them, although they do not as a command of their own. So the bindings `N`, `R` and `,` of `tmux.conf` do two things: `set-option -g @twb_text "%%%"`, which tmux does not expand (`%%%` escapes the quotes, `$`, `;` and `\` of what was typed; D13 says what tmux 3.3 gets), and a `run-shell` of the script with ids alone. The script reads the option, removes it and passes the name through `tmux_arg`. The verbs that read the option end in `-typed`: `new-typed` and `rename-typed` of `tmux-spaces.sh`, and `rename-typed` of `tmux-window-title.sh`, which does what its `rename` does: pin the name as the owner's, or give the automatic one back when it is empty. Checked on tmux 3.8 with names holding `#(…)`, `#{…}`, `#[`, both quotes, `$(…)`, a backtick, `;`, `%%`, braces and spaces at the end.

`,` is a key of tmux that the kit now takes: `DEFAULT_KEYS` in `kit.ts` holds what uninstalling gives back. `new` and `rename` keep accepting a name as an argument, for the owner's own bindings and for a `tmux.conf` loaded before the update.

tmux's own menus stay out: they expand the name when the menu is drawn and again when the prompt opens, before any command the kit could put there runs.

### D10. A folder is read whole

`$(…)` drops every new line at the end. The kit reads a pane's folder (D13) and a conversation's with a mark after it, removes the mark, and answers in a variable, as `tmux_arg` does. The hub removes only that same new line from what `pwd` and tmux answer (`folderLine`), and no longer trims the path or the name of a folder that is there, in the settings too. It trims what is typed: the name of a folder to be made and a space's name. The space's name keeps those spaces too, or it would be taken for its neighbour's.

### D11. A new line goes to tmux's parser as `\n`

In the fallback of `reloadWindow` tmux parses the command as text, skips the blanks after a new line and takes a `#` there for a comment, inside quotes too. The new lines of the folder are written `\n`, which the parser turns back into one between double quotes.

### D12. The hub bounds its own reason too

The reason of a script that did not run comes from the machine's stderr and not from the parser, so `whyNotRun` cuts it with the same `bounded`.

### D13. The kit's prompts work the same on every tmux it admits

Checked on tmux 3.2a, 3.3a, 3.4, 3.5a and 3.8. Three versions differ from the rest:

- tmux 3.3 puts the text in the command twice, as `%1` and then as `%2`, so a `%%` typed is replaced again, without escaping, and what follows runs. There the template is `%2%`: the second copy, escaped, which nothing replaces after. `tmux.conf` chooses it with `%if` on the version, in one hidden variable that the three bindings use.
- tmux 3.4 and 3.5 print a control character other than a TAB or a new line as text (`\033`, `\r`), without doubling a `\` already there, and 3.4 also prints `$` before a letter, `_` or `{` as `\$`. `tmux_text` of `lib.sh`, which reads a folder and `@twb_text`, always asks with `#{q:…}`, which doubles every `\`, so what comes back has one reading on every version. A `$x` in front shows whether tmux escapes the `$`: a value ending in `\` would look the same with the mark behind.

For the same reason `migrate` separates its columns with TABs, each value after a `=`, and not with `\037`: on those two versions it never found the columns.

`-f` of `list-clients` exists since tmux 3.4, so the kit filters the plain list itself. `display-message -c` takes no client's name on 3.2a: the messages of `tmux-spaces.sh` go there to the client used last.

Alternative: braces (`{ … "%%" }`) in place of a string. They lose most names on 3.2.

### D14. The hook approves only on the text `allow`

`jq -e` with an empty input exits 0 in jq 1.6 and 4 in jq 1.7, and `agy-hook.sh` took that 0 as the kit's «allow»: it approved every tool. The adapters now compare the text jq prints (`allow`), and an empty answer is no approval whatever jq exits with. A hook's payload is checked the same way, by its printed type.

### D15. A subfolder's name is the rest of its line

`listProjects` takes everything after the second TAB as the name. `spaceName` writes a control character as `-`, as it does with `.` and `:`: tmux 3.8 refuses a session name that holds one. The panel's «abierto» uses the same function, so both agree.

## Risks / Trade-offs

- [Two clients that confirm a prompt in the same instant share `@twb_text`, and one could get the other's name] → Accepted: it takes two people renaming within milliseconds, and nothing of the name runs.
- [A hub older than this one uninstalls a newer kit and removes `prefix + ,` without giving it back] → Accepted: the hub is updated before the kits, and tmux gives the key back when its server restarts.
- [Before tmux 3.5 a name typed with `$HOME` is kept as `\$HOME`] → Accepted: tmux writes that `\` in the name itself, and nothing runs.
- [A machine keeps the fault until its kit is updated] → The hub's part is fixed with the hub; the release notes say to update the kits.
- [A personal `tmux.conf` that passes the folder in quotes keeps its own quoting fault] → The kit cannot fix it; the script handles whatever reaches it.
- [A token with other characters would stop being read] → GitHub issues none; such a machine shows no account, as with a classic token.
- [The close popup asks tmux once more per pane with an agent] → One local call per pane, only on closing.

## Migration Plan

Nothing to migrate. The hub's part arrives with the hub's release and the kit's with «Actualizar» on each machine; either works with the other's previous version. Rolling back restores the previous behaviour.
