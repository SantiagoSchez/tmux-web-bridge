# Spec Delta

## MODIFIED Requirements

### Requirement: A machine keeps the order of its spaces

On a machine with the host kit, the spaces SHALL be numbered 1…n in their current order, not in their creation order, whenever spaces are renumbered. A new space SHALL go last; closing a space SHALL move the ones after it up one place without changing their relative order. The kit's shortcuts to space N and to the next or previous space, and the panel's Ctrl+Shift+1…9, SHALL follow this order.

#### Scenario: A new space goes last

- **GIVEN** a machine whose spaces were reordered to «1 docs», «2 api», «3 web»
- **WHEN** a new space «tests» opens
- **THEN** the spaces are «1 docs», «2 api», «3 web», «4 tests»

#### Scenario: Closing a space keeps the others' order

- **GIVEN** a machine with the spaces «1 docs», «2 api», «3 web»
- **WHEN** «docs» is closed
- **THEN** the spaces are «1 api», «2 web»

#### Scenario: The shortcut follows the order

- **GIVEN** a machine whose spaces were reordered to «1 docs», «2 api»
- **WHEN** the owner presses prefix + Shift+1 in the machine's tmux, or Ctrl+Shift+1 in the panel
- **THEN** it goes to «docs»

#### Scenario: The next space on an older tmux

- **GIVEN** a machine with tmux 3.2 or 3.3 and the spaces «api», «web» and «docs» in this order, with the owner in «web»
- **WHEN** the owner presses the kit's shortcut for the next space
- **THEN** the owner is in «docs»
