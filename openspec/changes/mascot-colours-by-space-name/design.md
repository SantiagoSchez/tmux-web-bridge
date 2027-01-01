# Design

## Context

See `proposal.md` for the motivation. `SettingsStore` keeps `mascotPalettes: Record<machine, Record<name, number>>`, set by `setSpacePalette`, moved by `renameSpacePalettes` and dropped by `forgetHost`. `SpaceRenames` keeps the last connected snapshot of each machine and gives the renames of a new one. The panel and `GET /api/status` read the map through `spacePalette()` of `shared/mascot-palettes.ts`.

Flow of a choice, which stays the same but for the machine:

1. The dialog sends `{ t: 'spacePalette'; session; palette }` over the websocket.
2. `index.ts` validates it with `spacePaletteChoice` and calls `settings.setSpacePalette(session, palette)`.
3. The store saves and emits `change`; the hub sends the settings to every panel.
4. Each panel redraws from `hubSettings`, and the next `GET /api/status` gives the new number to the Stream Deck plugin.

## Goals / Non-Goals

**Goals:** one lookup by name, for the panel and the status route; no palette lost in the update but the one that two machines contradict; a rename that never replaces a palette chosen for a name another machine has.

**Non-Goals:** cleaning the palettes of names that no space has any more.

## Earlier decisions

From `2026-12-21-mascot-palettes`:

- **D3, replaced.** It kept the palettes by machine and name, and dropped those of a machine that leaves. Its message of its own, the validation and the names as own properties stay; the key is now the name alone (D1, D2 and D5 below).
- **D4, widened.** The renames are still found between two connected snapshots and applied at once from the map before them. What changes is where the palette goes when other machines have either name, and that the old name keeps its own (D4 below).
- **D1, D2, D5, D6, D7 and D8, stay.** One module, one lookup, the palette of each pane in the status, a dialog of its own. Only the machine goes out of the lookup.

Its non-goals said that a new space with the name of one that had a palette inherits it, which this change relies on.

## Decisions

### D1. The palettes are kept by space name, with no machine

**Context.** The key was the machine and the name (D3 of `2026-12-21-mascot-palettes`), from before agents launched others on other machines.

**Decision.** `SpacePalettes` is `Readonly<Record<string, number>>` and `spacePalette(palettes, name)` gives its number, or 1. `spacePaletteOf(name)` of `web/src/state.ts` and its callers drop the machine. Names stay own properties, so «__proto__» and «constructor» behave like any other.

**Alternatives.** Looking up the machine first and then any other machine with the name would leave two sources for one colour, and the owner could not tell which one a choice changes.

**Consequences.** Two unrelated projects with one name share a colour.

### D2. The new map has a key of its own, `spacePalettes`

**Context.** The hub may go back to an earlier version, as after every trial of a branch. That version drops, on loading, any entry of `mascotPalettes` that is not a map of a machine, and its next save would lose all the palettes of the new form. It keeps the keys it does not know.

**Decision.** The constructor reads `mascotPalettes` apart, as it does with `trelloExtension`, and builds `spacePalettes` from it, with the saved `spacePalettes` on top. The old key goes out of the file with the next save.

**Alternatives.** The same key with two shapes, told apart by the type of each value, loses the palettes on the way back.

**Consequences.** An earlier version run after this one has saved shows the original colours. The palettes are still in the file and come back with the update.

### D3. Between two machines that disagree, the last one in the file stays

**Context.** The file holds no date for a choice. `setSpacePalette` and `renameSpacePalettes` write the machine they change after the others.

**Decision.** The migration goes through the machines in the order of the file and the last one wins.

**Consequences.** It is the machine whose palettes changed last, which may not be the one where that name was chosen last. A machine whose id is a whole number comes first whatever it changed, by the order of JavaScript's keys.

### D4. A rename copies the palette to the new name and leaves the old one

**Context.** With one entry for all the machines, moving it would take the colour from the spaces of other machines that keep the old name. `SpaceOrder` keeps the names of every machine's spaces in `space-order.json`, also those of a machine that is off since before the hub started and those a tmux that restarted has not restored yet. It does not know a machine that has never connected since the order exists, nor spaces closed for good.

**Decision.** `renameSpacePalettes(pairs, elsewhere)` works on the map as it was before the reading. For each pair, when `elsewhere` has the new name and the map a palette for it, that one stays. Otherwise the new name takes the palette of the old one or, when the old one had none and `elsewhere` lacks the new name, loses the one it had. The entry of a name that a space left stays, unless another space of the reading took it. `elsewhere` is the set of names the other machines have in `SpaceOrder`, those waiting to come back (`away`) included, given by a method of its own, `namesElsewhere(id)`, since `list` leaves them out.

**Alternatives.** Dropping the old name when no known machine has it loses the colour of a space that is closed and opened again. Taking `elsewhere` from the snapshots `SpaceRenames` keeps in memory forgets every machine that is off when the hub restarts, which each release does, and a rename then replaces or deletes the colour of its space.

**Consequences.** A later space with the old name wears its colour, as a space that is closed and opened again already did. The file keeps names nobody uses, a few bytes each. The only space of a machine still counts in `elsewhere` once closed, since the order keeps its place.

### D5. Removing a machine leaves the palettes

**Decision.** `forgetHost` no longer touches them: they belong to names that other machines may have. `SpaceOrder.forget` drops the machine's spaces, so its names stop counting in `elsewhere`.

### D6. The dialog says that it changes every machine

**Decision.** With several machines, the subtitle of the dialog is «<name> · en todas las máquinas», where it named the machine. With one, the name alone. `Dialog`'s `mascotPalette` loses `host`.

## Risks / Trade-offs

- [`space-order.json` cannot be read, and a machine is off] → Its names do not count until it connects, and a rename to one of them replaces its palette. The owner chooses it again from the menu.
- [A panel left open from before the update] → It shows the original colours until it reloads. Its choices reach the hub, which ignores the `host` they carry.
- [Two palettes for one name in the migration] → One is lost (D3). The owner knows and accepted it.

## Migration Plan

The hub migrates the settings when it loads them, with no step of the owner, and doing it again gives the same. Going back: D2.
