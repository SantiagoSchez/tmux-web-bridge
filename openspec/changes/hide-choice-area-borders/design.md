# Design: hide the choice areas at rest

## Context

`ChoiceAreas` (`web/src/components/ChoiceAreas.tsx`) renders one transparent `<button class="choice-area …">` per option, «Submit»/«Next» row, tab and arrow. Its look lives in `web/src/styles.css`: `.choice-area` sets `border: 1px solid` lavender at 35 %, `:hover` adds a 12 % tint and a 60 % border, `:active` a 24 % tint, `:focus-visible` a 2 px outline. The `:hover` rule is not inside a hover media query. See proposal.md for why the border has to go.

## Goals / Non-Goals

Goals: the areas keep their size and position (the border is inside `box-sizing: border-box`, so removing it does not move the hit area), and only the look changes.

Non-goals: no change to `ChoiceAreas.tsx` or to the markup.

## Decisions

### D1. The choice areas have no border in any state

`.choice-area` sets `border: 0` and `background: transparent`, and `:hover` no longer sets a border colour. Removing the border, instead of making it transparent, is the simplest rule; the hit area is unchanged because the box size comes from the inline `width` and `height`. Keeping a border on hover only was rejected: the issue asks for no border at all.

### D2. The hover tint applies only under `@media (hover: hover)`

The `:hover` rule moves into `@media (hover: hover)`, as other rules of the stylesheet do (for example at the `.term-copy` rules). On a phone, `:hover` sticks to the last tapped element until the next tap elsewhere, so an ungated hover rule would leave the tapped option tinted. `:active` stays outside the media query: it lasts only while the finger is down, which is the press feedback the spec asks for.

### D3. The focus outline stays

`:focus-visible` keeps its 2 px lavender outline. It shows only for keyboard focus, never on a mouse click or a tap, so it does not bring back the boxes the issue reports.

### D4. The look is checked in a real browser, not with a test

The web layer has no test runner, and the behaviour is CSS only: a test that reads `styles.css` and checks the rule text would restate the stylesheet, a pattern the testing standards refuse. The check is a headless Chrome on the built panel with a choice menu on screen: the computed `border-top-width` and `background-color` of a `.choice-area` at rest, on hover (with hover emulation) and in a touch emulation after a tap, plus a screenshot. It runs against an isolated tmux (`-L`, `-f /dev/null`, its own `TMUX_TMPDIR`), never the owner's server.

## Risks / Trade-offs

- [A tap target that cannot be seen is harder to discover] → The options are numbered rows that Claude Code already draws as choices, and the hover tint shows them on a computer. The issue asks for this trade.

## Migration Plan

None: a stylesheet change shipped with the next deploy; reverting the commit restores the border.
