# Spec Delta

## ADDED Requirements

### Requirement: copilot's work and questions set its pane's state

When Copilot CLI starts a turn or calls a tool, its pane SHALL show the working state (🔨) with no notice. When it asks the owner a question, the pane SHALL show the question state (🙋), list it in «Pendientes» and send a notice with the question; when the question is answered, it SHALL go back to working. When it asks for permission, the pane SHALL show the attention state (💬) and send a notice.

#### Scenario: A turn that uses a tool

- **GIVEN** a Copilot CLI pane waiting
- **WHEN** the owner sends it a message and it runs a tool
- **THEN** the pane shows 🔨 and no notice is sent

#### Scenario: Copilot CLI asks

- **GIVEN** a Copilot CLI pane at work
- **WHEN** it asks «¿Qué color?» with its question tool
- **THEN** the pane shows 🙋, «Pendientes» lists it and the notice carries «¿Qué color?»

#### Scenario: Copilot CLI asks for permission

- **GIVEN** a Copilot CLI pane at work
- **WHEN** it asks whether it may run a command
- **THEN** the pane shows 💬 and the hub sends a notice

### Requirement: copilot finishing its turn is a finished pane

When Copilot CLI ends its turn, its pane SHALL show the finished mark (✅), or the idle mark (🤖) when a terminal shows the pane as for Claude Code, and the machine SHALL send a notice whose text is Copilot CLI's last message, cut to 200 characters.

#### Scenario: A finished turn

- **GIVEN** a Copilot CLI pane at work that only the panel's web terminal shows
- **WHEN** it ends its turn with the last message «Tests en verde.»
- **THEN** the pane shows ✅ and the notice says «Tests en verde.»

### Requirement: copilot's notices offer the options on screen as buttons

A notice of a Copilot CLI question or permission SHALL offer the options on screen as answer buttons, as for Claude Code, leaving out its free-text option «Other». The hub SHALL answer a numbered menu with the option's number, and a question, whose options have no number, with the arrow keys from the option under the cursor and Enter. It SHALL send them only while the same menu is on screen.

#### Scenario: Answering a question from the notice

- **GIVEN** a Copilot CLI question with the options «rojo», «verde» and «Other (type your answer)», with the cursor on «rojo»
- **WHEN** the owner presses «verde» on the notice
- **THEN** the hub presses Down and Enter in the pane, and Copilot CLI goes on with «verde»

#### Scenario: Answering a permission from the notice

- **GIVEN** a Copilot CLI permission with the options «1. Yes» and «2. No»
- **WHEN** the owner presses «Yes» on the notice
- **THEN** the hub types `1` into the pane

#### Scenario: A stale button

- **GIVEN** a notice of a Copilot CLI question the owner already answered in the terminal
- **WHEN** the owner presses one of its buttons
- **THEN** the hub sends no key to the pane

### Requirement: copilot's hooks never block it

Every hook the kit gives Copilot CLI SHALL end successfully, with an empty or valid answer, even when `jq`, tmux or the hub is missing or the input is broken, and SHALL not wait for the notice it sends: Copilot CLI refuses a tool whose hook fails.

#### Scenario: A machine without jq

- **GIVEN** a machine where the kit wired Copilot CLI and `jq` is not on the PATH
- **WHEN** Copilot CLI runs a hook of the kit
- **THEN** the hook ends successfully and Copilot CLI goes on as if it had no hook
