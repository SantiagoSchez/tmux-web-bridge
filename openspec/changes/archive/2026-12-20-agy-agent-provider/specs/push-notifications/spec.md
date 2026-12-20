## ADDED Requirements

### Requirement: agy's work and questions set its pane's state

When `agy` starts a turn or calls a tool, its pane SHALL show the working state (🔨) with no notice. When it calls `ask_question`, the pane SHALL show the question state (🙋), list it in «Pendientes» and send a notice; when the question is answered, it SHALL go back to working.

#### Scenario: A turn starts

- **GIVEN** an `agy` pane waiting
- **WHEN** the owner sends it a message and `agy` runs a tool
- **THEN** the pane shows 🔨 and the machine sends no notice

#### Scenario: agy asks

- **GIVEN** an `agy` pane at work
- **WHEN** `agy` calls `ask_question` with the question «¿Qué base de datos uso?»
- **THEN** the pane shows 🙋, it is listed in «Pendientes», and the hub sends a notice whose text is «¿Qué base de datos uso?»
- **AND** when the owner answers, the pane shows 🔨 again

### Requirement: agy asking to confirm a tool is a pane that needs attention

When `agy`'s status line says a tool waits for the owner's confirmation, its pane SHALL show the attention state (💬) and send a notice naming the tool. When the tool is confirmed or refused, the pane SHALL go back to working.

#### Scenario: A command to confirm

- **GIVEN** an `agy` pane at work
- **WHEN** `agy` asks to confirm `run_command` with `npm test`, and its status line reports the confirmation pending
- **THEN** the pane shows 💬 and the hub sends a notice that names `npm test`
- **AND** when the owner confirms it, the pane shows 🔨 again

### Requirement: agy finishing its turn is a finished pane

When `agy` ends its turn fully idle with no continuation pending, its pane SHALL show the finished mark (✅), or the idle mark (🤖) when a terminal shows the pane as for Claude Code, and the machine SHALL send a notice whose text is `agy`'s last message, cut to 200 characters.

#### Scenario: The turn ends

- **GIVEN** an `agy` pane at work that only the panel's web terminal shows
- **WHEN** `agy` ends its turn fully idle with the last message «Tests en verde.»
- **THEN** the pane shows ✅ and the hub sends a notice whose text is «Tests en verde.»

### Requirement: An agy pause is not the end of its turn

When `agy` stops while it is not fully idle or a continuation is pending, as when a command moves to the background, the pane SHALL keep the working mark (🔨) and send no notice, even if its status line then says it is idle, until `agy` starts or ends a turn again.

#### Scenario: A command moved to the background

- **GIVEN** an `agy` pane at work
- **WHEN** a command of `agy` runs longer than 5 seconds, `agy` stops with fully idle false, and its status line says idle
- **THEN** the pane shows 🔨 and the machine sends no notice
- **AND** when the command ends and `agy` ends its turn fully idle, the pane shows ✅ and the hub sends the notice

### Requirement: An interrupted agy goes idle without a notice

When the owner interrupts `agy`, which then reports no end of turn, and its status line says it is idle with no pause pending, its pane SHALL show the idle mark (🤖) and the machine SHALL send no notice.

#### Scenario: Esc during a turn

- **GIVEN** an `agy` pane at work
- **WHEN** the owner presses Esc and `agy`'s status line says idle
- **THEN** the pane shows 🤖 and the machine sends no notice

### Requirement: agy's notices offer the options on screen as buttons

A notice of an `agy` question or tool confirmation SHALL offer the numbered options `agy` shows as answer buttons, as for Claude Code, leaving out its free-text option «Write-in...». A button SHALL send the option's number key to the pane only while the same menu is on screen.

#### Scenario: Answering a question from the notice

- **GIVEN** an `agy` question with the options «1. PostgreSQL», «2. SQLite» and «3. Write-in...»
- **WHEN** the hub sends its notice
- **THEN** the notice offers «PostgreSQL» and «SQLite» and no «Write-in...»
- **AND** pressing «SQLite» types `2` into the pane, and `agy` picks SQLite

#### Scenario: A stale button

- **GIVEN** a notice of an `agy` question that the owner already answered in the terminal
- **WHEN** the owner presses one of its buttons
- **THEN** the hub types nothing into the pane

### Requirement: agy's hooks never block it

Every hook and status line command the kit gives `agy` SHALL end successfully, with an empty or valid answer, even when `jq`, tmux or the hub is missing, and SHALL not wait for the notice it sends.

#### Scenario: A machine without jq

- **GIVEN** a machine where the kit wired `agy` and `jq` is not on the PATH
- **WHEN** `agy` runs a hook of the kit
- **THEN** the hook ends successfully and `agy` goes on as if it had no hook
