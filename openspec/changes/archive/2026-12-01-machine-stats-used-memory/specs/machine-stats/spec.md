## MODIFIED Requirements

### Requirement: The load line's detail

When the mouse rests 0.2 seconds on a machine's load line, the panel SHALL show next to it a tooltip with: the 5 processes using the most CPU, each with its name and CPU use; the 5 processes using the most memory, each with its name and resident size in GB with one decimal; «X GB usados de Y GB», where X is the total minus the available memory, both with one decimal; and the number of cores. A list or a value that is unknown SHALL be left out.

#### Scenario: The mouse rests on the load line

- **GIVEN** an 8-core machine with 6.2 GB of 16.0 GB available, `node` at 13 % CPU and `postgres` using 1.3 GB
- **WHEN** the owner rests the mouse on its load line for 0.2 seconds
- **THEN** the tooltip lists the top 5 processes by CPU with «node» and «13 %», the top 5 by memory with «postgres» and «1,3 GB», «9,8 GB usados de 16,0 GB» and «8 núcleos»

#### Scenario: The first reading

- **GIVEN** a machine read only once since it connected
- **WHEN** its tooltip shows
- **THEN** it shows the processes by memory, the memory and the cores, and no CPU list

#### Scenario: A machine that gives no available memory

- **GIVEN** an 8-core machine whose reading carries its total memory but not its available memory
- **WHEN** its tooltip shows
- **THEN** it shows «8 núcleos» and no memory sentence
