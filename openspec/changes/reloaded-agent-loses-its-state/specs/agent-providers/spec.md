# Spec Delta

## ADDED Requirements

### Requirement: The end of a replaced agent leaves the new one's state

When the session of a Claude Code or a Copilot CLI that no longer runs in a pane ends after the agent that replaced it has started there, the kit SHALL keep the pane's mark, state, session and folder. The end of the session of the agent that runs in the pane, and the one of an agent that left with no other in its place, SHALL clear them. When the new agent has reported nothing yet, the old one's SHALL go too.

#### Scenario: A reloaded Claude Code whose old session ends late

- **GIVEN** pane `%6` of `dev-box` with Claude Code on session `abc`, reloaded with «Recargar agente», and the resumed Claude Code already started in it
- **WHEN** the end of the old Claude Code's session reaches the kit
- **THEN** the pane keeps its mark, idle, with session `abc` and the folder the new Claude Code reported
- **AND** a message another agent sends to it is delivered without anyone typing in the pane

#### Scenario: A Copilot CLI replaced in its pane

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI, run again there with `tmux respawn-pane -k`, and the kit has marked the pane for the new one
- **WHEN** the end of the old Copilot CLI's session reaches the kit
- **THEN** the pane keeps Copilot CLI's mark and its state

#### Scenario: The agent ends its own session

- **GIVEN** Claude Code runs in pane `%6` of `dev-box`, with its mark and state
- **WHEN** the owner leaves it with `/exit`
- **THEN** the pane has no mark, state, session or folder of Claude Code

#### Scenario: An agent is killed and only a shell takes its place

- **GIVEN** pane `%6` of `dev-box` with Claude Code, and its pane restarted with a shell and no agent
- **WHEN** the end of the old Claude Code's session reaches the kit
- **THEN** the pane has no mark, state, session or folder of Claude Code

### Requirement: A Copilot CLI that replaces an agent is marked before its first message

When the end of a replaced agent clears a pane where a Copilot CLI with its title runs, the kit SHALL mark the pane with it at once. `respawn-pane` keeps the title of the old agent: that title SHALL NOT mark another program as Copilot CLI, and a Copilot CLI marked by it SHALL get the session it was resumed with when it sets its own.

#### Scenario: A Copilot CLI replaced before its first message

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI busy on session `abc`, run again there with `tmux respawn-pane -k` and `--resume=def`, and no message sent to the new one
- **WHEN** the end of the old Copilot CLI's session reaches the kit, before or after the new one sets its title
- **THEN** the pane ends marked with Copilot CLI, idle, with session `def`

#### Scenario: The old Copilot CLI's title is still up while the new one opens

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI on session `abc`, run again there with `tmux respawn-pane -k` and `--resume=def`, whose program is still opening
- **WHEN** the end of the old Copilot CLI's session reaches the kit, and the new one sets its title later
- **THEN** the pane ends marked with Copilot CLI, idle, with session `def`

#### Scenario: Another program takes the place of a Copilot CLI

- **GIVEN** pane `%7` of `dev-box` with Copilot CLI, run again there with `tmux respawn-pane -k` and a web server written in node, with the title «GitHub Copilot» still up
- **WHEN** the end of the old Copilot CLI's session reaches the kit
- **THEN** the pane has no mark, state or session
