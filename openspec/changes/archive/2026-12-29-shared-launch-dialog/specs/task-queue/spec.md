# task-queue Delta

## MODIFIED Requirements

### Requirement: Choosing a machine shows its load

Every place of the panel where the owner chooses the machine of a launch SHALL show, for each one, its tasks in course against its limit («3/10 en curso»), counting the open sessions and what is being launched. When they reach the limit or pass it, the count of the chosen machine, and of every machine listed as a button, SHALL show in red and say so in words. The machine SHALL still be offered, and «Ejecutar ya» or opening a window there SHALL launch with no further question.

#### Scenario: In «Nueva tarea»

- **GIVEN** the folder «shop» on «linux-box», with 3 tasks in course and a limit of 10, and on «mac», with 1 of 4
- **WHEN** the owner chooses «shop» in «Nueva tarea» and opens its machine field
- **THEN** it offers «linux-box», with «3/10 en curso» at its right, and «mac», with «1/4 en curso»

#### Scenario: A machine at its limit

- **GIVEN** «mac» with 4 tasks in course and a limit of 4
- **WHEN** the owner chooses «mac» in «Nueva tarea»
- **THEN** «4/4 en curso» shows in red with a text that says that «mac» is at its limit, and both «A la cola» and «Ejecutar ya» can be pressed

#### Scenario: Running over the limit

- **GIVEN** «mac» with 5 tasks in course and a limit of 4, chosen in «Nueva tarea»
- **WHEN** the owner presses «Ejecutar ya»
- **THEN** the task launches on «mac» at once, which then has 6 of 4

#### Scenario: In «Nuevo espacio»

- **GIVEN** the folder «shop» on «linux-box» and on «mac»
- **WHEN** the owner picks «shop» in «Nuevo espacio»
- **THEN** the step «¿En qué máquina?» shows the path and the tasks in course of each one
