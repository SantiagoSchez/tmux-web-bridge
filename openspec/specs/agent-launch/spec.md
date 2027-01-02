# agent-launch Specification

## Purpose
Lets an agent launch another agent on any of the owner's machines with one command, as a task of the board that follows the owner's folders, limits and queue.

## Requirements

### Requirement: An agent launches another agent

`twb-agent.sh launch <machine> '<folder>' '<title>'`, with the prompt on its standard input, SHALL ask the hub for a new agent in that folder of that machine. It SHALL take, in this order, `--worktree '<name>'` with `--base '<branch>'` for a new worktree, and `--agent <agent>`; without it the machine's default agent runs. The launching pane SHALL be the one that runs the command, and its machine the one of its agent token.

#### Scenario: A launch in a new worktree

- **GIVEN** `mac` has the folder «shop» among the owner's folders
- **WHEN** an agent runs `twb-agent.sh launch mac 'shop' 'Pagos' --worktree 'feature/pagos' --base 'develop'` with a prompt and the launch is accepted
- **THEN** a window opens in «shop» of `mac`, in the new worktree «feature/pagos» from «develop», and its agent gets the prompt

#### Scenario: The same machine

- **GIVEN** the agent runs on `linux-box`
- **WHEN** it launches another one on `linux-box`
- **THEN** the launch follows the same rules as on another machine

#### Scenario: An agent the machine does not have

- **GIVEN** `mac` has no Copilot CLI
- **WHEN** an agent runs `launch mac 'shop' 'Pagos' --agent copilot`
- **THEN** the hub answers 409 naming the agents `mac` has, and nothing waits for the owner

### Requirement: An agent launches only in the owner's folders

A launch SHALL name a folder the owner added on that machine, or a subfolder the panel offers for one, by the name `twb-agent.sh machines` prints. Any other folder SHALL be refused with 404, and a name that two folders share with 409, before anything waits for the owner.

#### Scenario: A folder outside the list

- **WHEN** an agent launches on `mac` in `../other`, or in a path the owner did not add
- **THEN** the hub answers 404 and keeps no launch

#### Scenario: A machine that does not answer

- **GIVEN** `mac` is not connected
- **WHEN** an agent launches there
- **THEN** the hub answers 409 saying that the machine is not connected

### Requirement: An agent launches in a space by its number

`twb-agent.sh launch --space <number> '<title>'`, with the options and the prompt of any launch, SHALL open the new agent in a window of the space with that number in the side list, in the added folder that opens that space or, with none of its name, the one its windows work in. The hub SHALL answer 404 when no open space has that number, and 409 when it has no such folder or several. If that space is closed or renamed by then, it SHALL open in the folder's own, which the command SHALL name.

#### Scenario: A launch in a space

- **GIVEN** the space number 3 is «shop», on `mac`, whose folder «shop» the owner added
- **WHEN** the owner writes to an agent «Lanza un agente en el espacio 3 que revise los pagos», it runs `twb-agent.sh launch --space 3 'Pagos'` with a prompt and the launch is accepted
- **THEN** a window opens in «shop» of `mac`, in that folder, and its agent gets the prompt
- **AND** the command says the machine, the space and the folder

#### Scenario: A space named differently from its folder

- **GIVEN** the space number 3 is «pagos», whose windows work in the added folder «shop»
- **WHEN** an agent launches in the space 3
- **THEN** the window opens in «pagos», in the folder «shop»

#### Scenario: A space outside the owner's folders

- **GIVEN** the space number 6 works in a folder the owner did not add
- **WHEN** an agent launches there
- **THEN** the hub answers 409 saying so, and nothing waits for the owner

#### Scenario: The space closes while the launch waits

- **GIVEN** a launch in the space 3, «pagos», in the folder «shop», waiting for the owner
- **WHEN** «pagos» closes, the owner accepts and the agent runs `twb-agent.sh status <id>`
- **THEN** the window opened in the space «shop», and the command names «shop»

#### Scenario: The list moves while the launch waits

- **GIVEN** a launch in the space 3, «shop» of `mac`, waiting for the owner or in the queue
- **WHEN** the owner moves that space to the first place and the launch opens
- **THEN** its window opens in «shop» of `mac`

### Requirement: An agent sees where it can launch

`twb-agent.sh machines` SHALL print each machine the best place first, with its folders and their repositories, its agents, its tasks running and waiting of its limit, its CPU and memory use when known, and why it cannot take a launch now, if so. `twb-agent.sh machines '<folder>'` SHALL print only the machines that have that folder.

#### Scenario: Three machines

- **GIVEN** `linux-box` runs 1 of 3 tasks, `dev-box` 2 of 3 and `mac` does not answer
- **WHEN** an agent runs `twb-agent.sh machines`
- **THEN** it prints `linux-box`, then `dev-box`, and last `mac` as not connected, the first two with their folders, agents, `1/3` and `2/3`, CPU and memory

#### Scenario: One folder

- **GIVEN** only `linux-box` and `mac` have the folder «shop»
- **WHEN** an agent runs `twb-agent.sh machines 'shop'`
- **THEN** it prints those two only

### Requirement: The best machine is the one with room and least load

The hub SHALL order the machines: first those that can start a task now, without 90 % or more of CPU or memory in use; then those that can, but are that loaded; then those where a launch would wait; last those that cannot take it. Within each group, the one with the fewest tasks, running and waiting, for its limit SHALL go first, and then the one with the lowest CPU use. A value not known SHALL count against no machine.

#### Scenario: A loaded machine with room

- **GIVEN** `mac` runs 0 of 3 tasks with 95 % of its CPU in use, and `linux-box` 2 of 3 with 20 %
- **WHEN** an agent asks for the machines
- **THEN** `linux-box` goes before `mac`

#### Scenario: An account with no usage left

- **GIVEN** the Claude account of `mac` is past its limit, so the queue starts nothing there
- **WHEN** an agent asks for the machines
- **THEN** `mac` goes after the machines that can start a task, with that reason

#### Scenario: Folders that could not be read

- **GIVEN** `mac` is connected and idle, but the hub could not read its folders
- **WHEN** an agent asks for the machines
- **THEN** `mac` goes last, with that reason

### Requirement: twb chooses the machine of a launch

`twb-agent.sh launch auto '<folder>' '<title>'` SHALL launch on the best machine that has that folder and the agent asked for, counting the launches already waiting. When folders of that name belong to different repositories, it SHALL be refused with 409 naming them. A machine where two folders share the name SHALL not be chosen. The command and the launch's card SHALL say which machine it is and why. With no machine that has the folder it SHALL be refused with 404.

#### Scenario: Three launches in a row

- **GIVEN** `linux-box`, `dev-box` and `mac` have «shop», no tasks, the same limit and little load
- **WHEN** an agent launches three agents with `launch auto 'shop'`
- **THEN** each one goes to a different machine

#### Scenario: Every machine is full

- **GIVEN** every machine with «shop» is at its limit
- **WHEN** an agent runs `launch auto 'shop' 'Pagos'` and the launch is accepted
- **THEN** it waits in «En cola» on the one with the fewest tasks for its limit, and the command says so

#### Scenario: The same name for two repositories

- **GIVEN** «api» is «acme/api» on `mac` and «other/api» on `linux-box`
- **WHEN** an agent runs `launch auto 'api' 'Pagos'`
- **THEN** the hub answers 409 naming both, and nothing waits for the owner

#### Scenario: Two folders of that name on one machine

- **GIVEN** `mac` has two folders «api», of «acme/api» and «other/api», and `linux-box` one of «acme/api»
- **WHEN** an agent runs `launch auto 'api' 'Pagos'`
- **THEN** the hub answers 409 naming both repositories, and nothing waits for the owner

### Requirement: A launch waits for the owner's decision

A launch that no team permission covers SHALL wait for the owner: in «Pendientes» on every device and in a push notification with «Aceptar» and «Rechazar», as a message does. Its card SHALL show who launches, the machine, the space it named, the folder, the worktree and its base, the agent, the title and the prompt, whole or behind «Ver todo». A space rule SHALL NOT accept a launch. An undecided launch SHALL expire as a message does. The push SHALL follow the rules of `push-notifications`.

#### Scenario: A launch from an agent with no permission

- **GIVEN** the agent in «plan» has no team permission
- **WHEN** it launches an agent
- **THEN** the command prints the launch's id and that it waits for the owner, and nothing opens
- **AND** the card in «Pendientes» offers «Aceptar», «Rechazar» and «Permitir a su equipo»

#### Scenario: A launch with long names and a long prompt

- **GIVEN** a launch whose names and prompt are all emojis, too long for a push notification
- **AND** nothing holds push notifications back
- **WHEN** it starts to wait
- **THEN** the notification arrives with the prompt cut, and says how much is missing

#### Scenario: Two spaces with a rule

- **GIVEN** a rule lets the spaces «shop» of `linux-box` and «shop» of `mac` message each other
- **WHEN** an agent of the first launches one in the second
- **THEN** the launch waits for the owner

#### Scenario: Accepting it

- **GIVEN** a launch waits for the owner
- **WHEN** the owner presses «Aceptar»
- **THEN** that launch becomes a task, and the next launch of the same agent waits for the owner

### Requirement: An accepted launch is a task of the board

An accepted launch SHALL enter the board as a task with the origin of an agent, and the queue SHALL launch it by the rules of any other: at once when there is room, or later when its machine is at its limit or the queue is paused. From the queue on, the board SHALL show it in the team of the agent that launched it, as `agent-families` says, and its detail SHALL name that agent. The owner SHALL be able to edit, launch or remove it while it waits in the queue.

#### Scenario: Room on the machine

- **GIVEN** the queue runs, `mac` is below its limit and the agent that asks for the launch works
- **WHEN** a launch on `mac` is accepted
- **THEN** its window opens and its row is in the team of the agent that launched it, at work, with no card of its own in «Trabajando»

#### Scenario: The agent that launched it rests

- **GIVEN** «plan» asked for a launch on `mac`, which is below its limit, and is in «En reposo»
- **WHEN** the launch is accepted and its agent starts to work
- **THEN** it has a card in «Trabajando», and the card of «plan» has its gap

#### Scenario: The machine is at its limit

- **GIVEN** `mac` runs 3 of 3 tasks
- **WHEN** a launch on `mac` is accepted
- **THEN** its row in that team says that it is in the queue, its place and the reason, and it launches by itself when a task of `mac` ends

#### Scenario: The owner removes it from the queue

- **GIVEN** a launch waits in the queue
- **WHEN** the owner presses its row and chooses «Quitar» in its detail
- **THEN** nothing opens, and the agent that launched it gets a notice that the owner removed it

#### Scenario: Its folder is gone and its space is open

- **GIVEN** an accepted launch in `shop`, whose folder is no longer on the machine, while the space `shop` is still open there
- **WHEN** the queue launches it
- **THEN** nothing opens, its card shows that the folder is not on the machine, and the launching agent gets a notice with the reason

### Requirement: The launching agent knows what became of its launch

`twb-agent.sh launch` SHALL print the launch's id and whether it waits for the owner, waits in the queue and why, or was launched. `twb-agent.sh status <id>` SHALL print the same, with the new agent's address once it has one. When a launch is rejected, expires, fails or is removed from the queue, the hub SHALL write the launching agent a notice with the reason. When a launch it was told had failed opens its window after all, the hub SHALL write it a notice with the new agent's address.

#### Scenario: Waiting for room

- **GIVEN** «plan» has the team permission and `mac` runs 3 of 3 tasks
- **WHEN** «plan» launches an agent on `mac`
- **THEN** the command prints the id, that it waits in the queue because the machine is at its limit, and that it will start by itself

#### Scenario: Once it runs

- **GIVEN** that launch started in the pane `%7`
- **WHEN** «plan» runs `twb-agent.sh status <id>`
- **THEN** it prints that it was launched and the address `mac:%7`

#### Scenario: A launch that fails

- **GIVEN** an accepted launch whose worktree cannot be created
- **WHEN** the hub tries to launch it
- **THEN** its card shows the error as any failed launch, and the launching agent gets a notice with the reason

#### Scenario: A launch whose agent does not start

- **GIVEN** an accepted launch whose window opened and whose agent did not start
- **WHEN** the hub gives it up
- **THEN** `twb-agent.sh status <id>` says that it was not launched and why, and never that it was launched
- **AND** the launching agent gets a notice with the reason

#### Scenario: The owner retries a failed launch

- **GIVEN** the launching agent got the notice that its launch failed
- **WHEN** the owner presses «Reintentar» on its card and the window opens
- **THEN** the launching agent gets a notice that it was launched, with the new agent's address

### Requirement: An agent never launches without permissions

A launch from an agent SHALL never skip the new agent's permission prompts: the command SHALL have no option for it, the hub SHALL refuse with 400 a request that asks for it, and the task's card SHALL not have it on. Only the owner SHALL be able to turn it on, editing the task while it waits in «En cola».

#### Scenario: A request that asks for it

- **WHEN** a client with an agent token posts a launch with `skipPermissions`
- **THEN** the hub answers 400 and keeps no launch

#### Scenario: An agent edits the task

- **GIVEN** the launch of «plan» waits in «En cola»
- **WHEN** a client with an agent token asks the hub to edit that task
- **THEN** the hub refuses it, and the task keeps its options

### Requirement: Launches are bounded

The hub SHALL refuse with 400 a launch whose prompt breaks the limits of a message, or whose title, worktree or base breaks the rules of a task written by hand. It SHALL refuse with 409 a launch from an agent that already has 20 launches waiting for the owner or in the queue.

#### Scenario: Too many waiting

- **GIVEN** 5 launches of «plan» wait for the owner and 15 wait in the queue
- **WHEN** «plan» launches another agent
- **THEN** the hub answers 409 and keeps no launch

#### Scenario: A worktree name git refuses

- **WHEN** an agent launches with `--worktree 'a..b'`
- **THEN** the hub answers 400 and nothing waits for the owner

### Requirement: The launched agent knows who launched it

The prompt a launched agent gets SHALL start with lines marked `[twb]` that name the agent that launched it, by its machine, its space and its name, and say how to answer it with `twb-agent.sh reply <id>`. That reply SHALL reach the pane that launched it, under the rules of any message. The window SHALL be named after the launch's title, cut to 30 characters, also when it starts in a worktree, and keep that name.

#### Scenario: Answering the orchestrator

- **GIVEN** «plan» has the team permission and launched the agent of launch 57
- **WHEN** that agent runs `twb-agent.sh reply 57` with a text
- **THEN** «plan» gets the text without the owner being asked

#### Scenario: Another pane answers

- **WHEN** an agent in a pane other than the one launch 57 opened runs `twb-agent.sh reply 57`
- **THEN** the hub answers 409 and keeps no message

#### Scenario: A launch in a new worktree

- **GIVEN** «plan» launches an agent with the title «Página de pagos» and the worktree `feature/42-payments-page`
- **WHEN** its window opens and the agent works on its prompt
- **THEN** the window is named «Página de pagos» from the start and keeps that name, whichever of the three agents runs in it

#### Scenario: A title that does not fit

- **WHEN** an agent launches another with the title «Revisar la seguridad del módulo de pagos»
- **THEN** the window is named with the first 29 characters of the title and «…»

#### Scenario: Two launches with one title

- **GIVEN** «plan» launched two agents in «shop» with the title «Página de pagos», each in its own worktree
- **WHEN** an agent sends a message to «Página de pagos» of «shop» by its name
- **THEN** the hub answers 409 with the addresses of both, and a message to either address reaches that agent

#### Scenario: The task of a GitHub issue in a worktree

- **WHEN** the queue launches the task of a GitHub issue with the worktree `feature/42-payments-page`
- **THEN** its window is still named after the worktree, «feat/42-payments-page»

### Requirement: «Actividad» records each launch of an agent

«Actividad» SHALL record each launch of an agent when it opens its window, is rejected, expires or fails, with who launched it, where, whether the owner or the team permission accepted it, and why it failed, if so. These events SHALL never be grouped.

#### Scenario: A launch under the team permission

- **GIVEN** «plan» has the team permission
- **WHEN** it launches two agents
- **THEN** «Actividad» shows one event for each, saying that «plan» launched it with its team permission

### Requirement: Agents learn to open others through twb

On a machine that holds an agent token, the sentence that Claude Code, Antigravity and Copilot CLI get at start SHALL also say to open another agent with `twb-agent.sh launch` instead of `ssh` or `tmux`, so that the owner can follow it. `twb-agent.sh help` SHALL print how to launch an agent, what its title is for, how to list the machines and how to ask a launch's status.

#### Scenario: A session starts

- **GIVEN** the machine holds an agent token
- **WHEN** an agent of any of the three starts in one of its panes
- **THEN** its context names `twb-agent.sh launch` as the way to open another agent

#### Scenario: A machine without a token

- **GIVEN** the machine holds no agent token
- **WHEN** an agent starts in one of its panes
- **THEN** its context says nothing about launching agents

#### Scenario: The help says what the title is for

- **WHEN** an agent runs `twb-agent.sh help`
- **THEN** it reads that the title is the new agent's name in the panel, and that it shows up to 30 characters

### Requirement: The owner asks for an orchestrator in plain words

An agent SHALL become an orchestrator by launching others, with no mode to turn on. The kit SHALL install the skill `twb-orchestrate`, which an agent loads when its owner asks to share out work among agents or machines, or types its name. It SHALL say how to choose machines, launch, use the numbers of agents and spaces, give each agent its context and worktree, ask it for a report, and end the turn until twb writes. An agent with no skills SHALL read the same text in `twb-agent.sh help`.

#### Scenario: Three issues and no machine named

- **GIVEN** `linux-box`, `dev-box` and `mac` have «shop» and room for a task
- **WHEN** the owner writes to an agent in «shop» «Trabaja en los issues 41, 42 y 43 en paralelo»
- **THEN** the agent launches one agent per issue where twb sees best, each in a worktree whose branch starts with the issue's number, without asking where
- **AND** it tells the owner which issue went to which machine and why

#### Scenario: The owner names the machines

- **WHEN** the owner asks for the work «en linux-box y mac»
- **THEN** the agent launches on those two only

#### Scenario: After launching

- **GIVEN** an agent launched three others as the skill says
- **WHEN** it has nothing else to do
- **THEN** it ends its turn without asking for their state again and again, and goes on when twb writes that one finished or one of them answers

### Requirement: The orchestrator asks where only when in doubt

The skill SHALL tell the agent to launch without asking where, and to ask its owner first, offering the machines with their load and the one it recommends, only when: no machine that has the folder can start a task now, the ones that can are heavily loaded, the work needs something that only some machines may have, or folders of that name belong to different repositories.

#### Scenario: Every machine is full

- **GIVEN** every machine with «shop» is at its limit
- **WHEN** the owner asks for three issues in parallel
- **THEN** the agent asks whether to leave them in the queue or launch elsewhere, showing each machine's tasks and load, with its recommendation first

#### Scenario: Work that needs a Mac

- **GIVEN** one of the issues has to be checked in Safari
- **WHEN** the agent shares out the work
- **THEN** it launches that one on the Mac when it knows which machine it is, and asks when it does not

### Requirement: The kit keeps its skill up to date and touches no other

The kit's installer SHALL write the skill in the skills folder of each agent the machine has that reads one, and update it with each version of the kit. It SHALL leave any other skill as it is, also one of the same name that the kit did not write, and SHALL write none when it is told not to touch the agents' settings. A skill it cannot write SHALL stop no other step of the installation. Uninstalling the kit SHALL remove its own skill, but for one in a folder shared between machines.

#### Scenario: A first installation

- **GIVEN** a machine with Claude Code and skills of the owner's
- **WHEN** the kit is installed
- **THEN** `twb-orchestrate` is among the skills, and the owner's are unchanged

#### Scenario: A skill of the same name

- **GIVEN** the owner has a skill `twb-orchestrate` of their own
- **WHEN** the kit is installed or updated
- **THEN** that skill stays as it was, and the installer says so

#### Scenario: A skills folder that cannot be written

- **GIVEN** a machine whose skills folder is a link to a folder that is gone
- **WHEN** the kit is installed or updated
- **THEN** the installer warns that it could not write the skill, and does the rest as on any other machine

#### Scenario: Uninstalling the kit

- **GIVEN** the kit's skill in one agent's folder, and an owner's skill of that name in another's
- **WHEN** the owner uninstalls the kit
- **THEN** the kit's skill is gone and the owner's is unchanged

#### Scenario: A shared skills folder

- **GIVEN** the kit's skill in a folder of dotfiles shared between machines
- **WHEN** the owner uninstalls the kit of one of them
- **THEN** the skill stays, and the uninstall says so

### Requirement: The kit refuses an agent opened around twb

On a machine that holds an agent token, the kit's hook SHALL refuse a command of an agent that starts Claude Code, Antigravity or Copilot CLI in a window of the owner's tmux, or on another machine through `ssh`, and tell the agent to use `twb-agent.sh launch`. The owner SHALL NOT be asked. It SHALL leave alone a command that resumes a conversation, one that answers and ends without a window, one on a tmux server named with `-S` or `-L`, and one that only mentions these words in a text.

#### Scenario: A new window with an agent

- **WHEN** an agent runs `tmux new-window -n tests 'claude "Run the tests"'`, or types `claude` into a pane with `tmux send-keys`
- **THEN** the command does not run, and the agent reads that it has to use `twb-agent.sh launch`, with the path of its help

#### Scenario: Another machine through ssh

- **WHEN** an agent runs `ssh mac "tmux new-session -d -s tests claude"`
- **THEN** the command does not run, and the agent reads the same

#### Scenario: Resuming a conversation

- **WHEN** an agent runs `tmux send-keys -t '=shop:' 'claude --resume 1a2b' Enter`
- **THEN** the hook does not refuse it, and the agent's own permissions decide

#### Scenario: An isolated tmux server

- **WHEN** an agent runs `tmux -S /tmp/test.sock new-session -d claude`
- **THEN** the hook does not refuse it

#### Scenario: A text that names the command

- **WHEN** an agent sends a message with `twb-agent.sh send`, or writes a commit message, whose text holds `tmux new-window claude`
- **THEN** the hook does not refuse it

#### Scenario: A machine without a token

- **GIVEN** the machine holds no agent token, so `launch` does not work there
- **WHEN** an agent runs `tmux new-window claude`
- **THEN** the hook does not refuse it

### Requirement: An older kit launches nothing and keeps working

A machine whose kit has no `launch` SHALL keep listing, sending and replying as before, and its agents SHALL still form families through the windows their messages open. The sentence an agent gets at start SHALL name launching only on a kit that has the command.

#### Scenario: A machine with the kit of an earlier version

- **GIVEN** the hub is up to date and the kit of `mac` is not
- **WHEN** an agent of `mac` sends a message to a window that is not open and it is accepted
- **THEN** the window opens and its agent is in the team of the agent of `mac`
