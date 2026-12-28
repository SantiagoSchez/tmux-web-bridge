# github-issue-launch Specification Delta

## MODIFIED Requirements

### Requirement: An issue's task renames its window after the issue

When a task of the «Agentes» board on a GitHub issue is launched, the text typed into its new window SHALL start with an instruction, in Spanish, for the agent to rename its own tmux window before anything else. The instruction SHALL quote the issue's title, ask for a summary of it without its number and of at most 30 characters, and give the command that renames the window the agent runs in. The task's prompt SHALL follow it, unchanged, with no other instruction between them.

#### Scenario: An issue launched with its prompt

- **GIVEN** a task on the issue 42 «Arreglar el login en móvil» with the prompt «Haz el issue https://github.com/acme/shop/issues/42»
- **WHEN** it launches
- **THEN** the typed text starts with the instruction to rename the window with a summary of «Arreglar el login en móvil», and ends with «Haz el issue https://github.com/acme/shop/issues/42»

#### Scenario: An issue launched with the prompt emptied

- **GIVEN** a task on the issue 42 in a new worktree, with the prompt emptied
- **WHEN** it launches
- **THEN** the typed text is the instruction to rename the window, alone
