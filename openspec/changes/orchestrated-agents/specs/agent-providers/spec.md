# Spec Delta

## MODIFIED Requirements

### Requirement: The kit wires Copilot CLI only where it is installed

When Copilot CLI is installed, installing or updating the kit SHALL write its hooks as a file of its own, `hooks/tmux-web-bridge.json`, in Copilot CLI's folder (`$COPILOT_HOME`, else `~/.copilot`), and SHALL touch nothing else there but its skill `twb-orchestrate`. Without Copilot CLI, or when the owner told the kit to leave the agents alone, the kit SHALL create nothing of it. Uninstalling SHALL remove that file, unless it is shared through the owner's dotfiles.

#### Scenario: A machine with Copilot CLI

- **GIVEN** a machine with `copilot` on the PATH and hooks of the owner's in `~/.copilot/hooks`
- **WHEN** the kit is installed or updated
- **THEN** `~/.copilot/hooks/tmux-web-bridge.json` holds the kit's hooks and the owner's files are unchanged

#### Scenario: A machine without Copilot CLI

- **GIVEN** a machine with no `copilot` and no `~/.copilot`
- **WHEN** the kit is installed or updated
- **THEN** no `~/.copilot` is created

#### Scenario: Uninstalling

- **GIVEN** a machine with the kit's hooks for Copilot CLI
- **WHEN** the owner uninstalls the kit from the panel
- **THEN** `tmux-web-bridge.json` is gone and the owner's other hooks stay

#### Scenario: The kit's skill

- **GIVEN** a machine with Copilot CLI and skills of the owner's
- **WHEN** the kit is installed
- **THEN** Copilot CLI's folder has the kit's hooks file and its skill `twb-orchestrate`, and the owner's skills are unchanged

### Requirement: The kit finds Copilot CLI's folder as its panes do

The kit SHALL take `COPILOT_HOME` from its own environment or, when the hub runs it, from the machine's tmux server. It SHALL remember a folder that is not `~/.copilot`, use it in later updates that do not have the variable, and remove its hooks file and its skill from it when it is uninstalled.

#### Scenario: A machine with COPILOT_HOME

- **GIVEN** a machine whose tmux server has `COPILOT_HOME=~/work/copilot`
- **WHEN** the owner installs the kit from the panel, and later uninstalls it
- **THEN** the hooks go to `~/work/copilot/hooks/tmux-web-bridge.json`, and that file is gone after the uninstall

#### Scenario: An update without the variable

- **GIVEN** a machine whose kit was installed with `COPILOT_HOME=~/work/copilot`
- **WHEN** a git hook updates the kit, with no `COPILOT_HOME` in its environment
- **THEN** the hooks in `~/work/copilot` are updated and `~/.copilot` is not created
