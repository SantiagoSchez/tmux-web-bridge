# Design

## Context

«Ajustes» is one component, `Settings` in `web/src/components/Settings.tsx`, opened through the `sheet` signal (`sheet.value === 'settings'`) with the section in `settingsTab` (`web/src/state.ts`, not persisted). On the phone it renders a `Sheet` (a bottom sheet with a grip and drag to close) holding either the list of `SECTIONS` or one section, swapping one for the other; on a computer, a wide `Sheet` with a `tablist` of sections down the side. The phone's back button counts a shown section as one more layer (`layers()` and `closeTop()` in `web/src/backButton.ts`), so back takes a section to the list. The settings themselves are section components, some in `Settings.tsx` (`DeviceSettings`, `MachineWideSettings`, `DictationSettings`, `QuietHoursSettings`, `AccountSettings`), the rest in their feature's file; each setting is a `section.setting`, separated from the next by a border. `web` has no test runner: pure logic it needs is tested in `shared/` from `server` (web-standards, «Testing»).

## Goals / Non-Goals

**Goals:**

- One definition of the sections, their blocks, their order and their row value, shared by the phone's list and the computer's column, and tested.
- A full-screen page pattern on the phone that keeps the existing behaviour of `Sheet` (Escape, aria, focus, the dialogs over it) and of the back button.
- Moving settings between sections without touching what they save.

**Non-Goals:**

- A general full-screen navigation for other sheets: only «Ajustes» uses it in this change.
- Animating the computer's card: its sections switch in place as today.

## Decisions

### D1. The sections and their row values live in `shared/settings-sections.ts`

**Context.** The list, the column and the back button need the same sections in the same order, and the row values are small decisions (singular or plural, a newer version) that deserve a test; `web` cannot run one.

**Decision.** A pure module `shared/settings-sections.ts` exports the section ids (`SettingsSectionId`, which `state.ts` re-exports as `SettingsTab`), the blocks in order (`SETTINGS_BLOCKS`: each with an optional title and its sections, each section with its id and label), `settingsBlocks(passwordLogin)`, which leaves «Cuenta» out without a password and drops a block left empty, and `sectionValue(id, facts)`, which writes a row's value from plain facts (`theme`, `machines`, `dictation`, `version`, `latest`), or null. The icons stay in `web` (`icons.tsx`), keyed by id in `Settings.tsx`. `server/src/settings-sections.test.ts` tests the login filter and the values, not the constant list itself (testing-standards, «Constants and literals restated»).

**Consequences.** A new section is added in `shared/settings-sections.ts` (id, block, label), its icon and its component in `web`; the «A new Settings section» workflow of `docs/dev-standards/web-standards.md` says so. The ids change: `device` becomes `appearance`, and `claude` and `about` are new. Nothing stores a `SettingsTab`, so nothing migrates.

`sectionValue` compares `latest` with `version` itself, so `newer` moves from `web/src/updates.ts` to `shared/versions.ts`, imported by `updates.ts`, `Extension.tsx` and `settings-sections.ts`, with no second copy (base-standards, «Reuse before invention»).

**Alternatives.** Keeping `SECTIONS` in `Settings.tsx`: untestable. Passing `sectionValue` the newer version already decided by the caller: it would leave the one real decision of the row values in untested `web` code.

### D2. `Sheet` gains a `screen` mode instead of a new full-screen component

**Context.** `Sheet` owns Escape for the top-most layer, the backdrop, `role="dialog"`, `inert` and the tap outside; the dialogs rendered after it stack over it. A separate full-screen component would copy all of that.

**Decision.** `Sheet` takes `screen?: boolean`. On a phone, a `screen` sheet fills the viewport (`100dvh`, no radius, no shadow, safe areas as padding), draws no `sheet-top` (no grip, no title, no drag to close) and lets its children draw their own header. On a computer, `screen` changes nothing. The title is still passed, for `aria-label`.

**Consequences.** Every other sheet keeps its look. The `stacked` and `inert` props keep working with `screen`.

**Alternatives.** A `SettingsScreen` component with its own backdrop and Escape listener: two places to keep the top-most-layer rule in step.

### D3. The list stays mounted under the page, and the page leaves through a local state

**Context.** Swapping the list for the section, as today, loses the list's scroll and leaves no element to slide out: `settingsTab` becomes null at once whether the back button, Escape or the phone's back button (`closeTop()`) closes the section.

**Decision.** On the phone, `Settings` always renders the list page and, over it, the section page. A local `shown` state follows `settingsTab`: when it turns null, the page keeps rendering `shown` with a `leaving` class for the slide out (200 ms), then `shown` clears. The list is `inert` while a page covers it. The slide is a CSS animation (`translateX(100%)` to `0`, and back), dropped under `prefers-reduced-motion: reduce`, where `shown` clears at once. The `Sheet`'s `onClose` (Escape, the tap outside) goes back to the list while a section shows, and closes «Ajustes» from the list, as web-standards says for a screen over another of the same flow.

**Consequences.** `backButton.ts` needs no change: it still counts a section by `settingsTab`. Shortcuts into a section (`openFolderSettings`, «Cambiarlo en Atajos») set `settingsTab` and get the page with the list under it, so back shows the list.

**Alternatives.** Two stacked `Sheet`s, as the explorer of «Tareas» does: they would each answer Escape and each need their own `screen` header, and the leaving animation would still need the same local state.

### D4. The large title collapses with an `IntersectionObserver`

**Decision.** Each page (the list and a section) has a top bar (the round button and a small title, hidden) and, as the first thing in its scrolling body, the large title. An `IntersectionObserver` rooted on the body, which starts under the bar, shows the small title once the large one has scrolled out of the body. One small component, `ScreenPage`, holds the bar, the large title and the body, used by both pages.

**Alternatives.** A `scroll` listener comparing `scrollTop`: runs on every frame of the scroll; the observer fires twice.

### D5. Settings become cards through `.setting`, scope labels through one component

**Decision.** `.setting` becomes a card (background `--base` over the page's `--crust`, a 14 px radius, inner padding, no border between cards, a gap between them) on both layouts, so every section's settings, including those in other files, change at once. The `settings-scope` paragraphs become `ScopeLabel`, a small label in `--subtext0` above its cards, «En este dispositivo» or «En todos los dispositivos», with an optional note under it. A section that mixes both kinds shows both, this device's first. A section of switches and choices that all apply to every device («Teclas», «Claude Code», «Dictado», «Acerca de twb») shows «En todos los dispositivos» once at its top. A section that lists what the hub keeps (machines, folders, automations, the connectors with their accounts, tokens and prompts, the login) shows none: nothing in it belongs to one device. Blocks inside a section that are not `.setting` (the keybar's editor, the automations' list) keep their own look on the page background; each is checked by hand on both layouts.

**Alternatives.** Wrapping each section's content in a card container: a long section (Dictado) would be one tall card, unlike the reference.

### D6. Settings move by splitting the section components, not their parts

**Decision.** `DeviceSettings` splits into `AppearanceSettings` (theme, list view; then, under «En todos los dispositivos», `soloSpaces` and the load's checkboxes and interval, moved out of `MachineWideSettings`) and `NotificationSettings` (push and presence, then `QuietHoursSettings` under «En todos los dispositivos»). `MachineSettings` keeps `MachinesList` and `HubConnection`. A new `ClaudeCodeSettings` holds `AccountRotationSettings`, «Límites en la status line» and «Título de las ventanas…». A new `AboutSettings` shows the hub's version (`updateInfo.current`, the branch when deployed from one, and a link to the release notes when `updateInfo.released` has them) and the update switch. Its row's «Nueva: …» comes from `latestRelease` (`updates.ts`), which is empty while the check is off, as the notice's is. `MachineWideSettings` goes. The JSX of each setting moves as is: its texts and what it sends to the hub do not change.

**Consequences.** `AccountRotationSettings` no longer hides while a machine is edited: it is in another section.

### D7. «Cerrar sesión» asks with the `dialog` signal

**Decision.** The red row (phone) and the red button at the foot of the column (computer) open a `confirm` dialog («¿Cerrar sesión en este dispositivo?», `danger`), which closes the settings and calls `logout()`. The buttons of «Cuenta › Sesión» stay as they are.

**Alternatives.** Logging out on the tap: a row in a scrolled list is easier to hit by mistake than a button in «Cuenta».

### D8. Icons per section in `icons.tsx`

**Decision.** One `Icon…` per section (24 px grid, `currentColor`, `aria-hidden`), as web-standards' «A new icon» says; the row's value is a `span` inside the button, so a screen reader reads «Apariencia, Oscuro».

## Risks / Trade-offs

- [Blocks of other sections that are not `.setting` look out of place on the new background] → check every section by hand on a phone-sized and a wide viewport and adjust their CSS in this change.
- [A dialog over the full-screen settings] → dialogs are `Sheet`s rendered after `Settings` in `App.tsx`, so they stack over it; checked by hand with «Cerrar sesión» and a machine's removal.
- [The phone's own back gesture during the slide out] → `closeTop()` acts on `settingsTab`, which is already null while the page leaves, so a second back closes «Ajustes», as it should.
- [Safe areas on a phone with a notch] → the page bar pads by `--safe-top` and the body by `--safe-bottom`.

## Migration Plan

None: no stored data or contract changes. A page with the old panel reloads onto the new build as `web/src/panelBuild.ts` does, unless «Ajustes» is open (`unsavedWork` counts an open `sheet`).
