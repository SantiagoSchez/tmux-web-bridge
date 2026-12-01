# machine-stats Specification

## Purpose

How loaded each of the owner's machines is (CPU, memory, temperature) and which processes load it, read by the hub and shown under the machine's name in the side list, with its detail on hover or tap.

## Requirements

### Requirement: The hub reads each connected machine's load at the chosen interval

While the machines' load is on and a machine is connected, the hub SHALL read its load at the interval of the hub's settings (5 seconds unless the owner chose another) and send it to every open panel as a `MachineStats`. The first reading after the machine connects SHALL be followed by another one 1 second later, so that the CPU use is known without waiting a whole interval. A machine that is not connected SHALL NOT be read.

#### Scenario: A connected machine

- **GIVEN** the machine «linux-box» connected to the hub, with the interval at 5 seconds
- **WHEN** 5 seconds pass after its last reading
- **THEN** the hub reads its load again and every open panel receives the new reading

#### Scenario: A longer interval

- **GIVEN** the machine «linux-box» connected to the hub, with the interval at 30 seconds
- **WHEN** 5 seconds pass after its last reading
- **THEN** the hub does not read it yet, and reads it once 30 seconds have passed

#### Scenario: A machine connects

- **GIVEN** the machine «linux-box» that has just connected
- **WHEN** the hub takes its first reading
- **THEN** it takes a second one 1 second later, and the panels receive the CPU use from that second reading

#### Scenario: A machine disconnects

- **GIVEN** the machine «mac» shown with its load
- **WHEN** the hub loses its connection to it
- **THEN** the hub stops reading it and every open panel stops showing its load

### Requirement: The CPU use is the whole machine's since the previous reading

A machine's CPU use SHALL be the share of the time of all its cores spent working between the previous reading and this one, from 0 % to 100 %. A process's CPU use SHALL be measured the same way, as a share of the whole machine, so that the processes never add up to more than the machine. Without a previous reading, the CPU use SHALL be unknown.

#### Scenario: A busy core on an 8-core machine

- **GIVEN** an 8-core machine where only the process `node` keeps one core busy between two readings
- **WHEN** the second reading arrives
- **THEN** the machine's CPU use is about 13 % and `node`'s is about 13 %

#### Scenario: The first reading

- **GIVEN** a machine read for the first time since it connected
- **WHEN** that reading arrives
- **THEN** its CPU use and its processes' CPU use are unknown

### Requirement: The memory use counts what the system cannot hand out

A machine's memory use SHALL be (total − available) / total, where available is the memory the system can give to a new program without swapping: `MemAvailable` on Linux, and the free, inactive and speculative pages on macOS.

#### Scenario: A Linux machine

- **GIVEN** a Linux machine with 16 GB of memory of which 6 GB are available
- **WHEN** its reading arrives
- **THEN** its memory use is 63 %, and its available memory is 6.0 GB of 16.0 GB

### Requirement: The temperature is the hottest CPU sensor the machine exposes

A Linux machine's temperature SHALL be the highest reading of its CPU sensors (the `coretemp`, `k10temp`, `zenpower`, `cpu_thermal` or `soc_thermal` hardware monitors, else the CPU thermal zones). A Mac's temperature SHALL be the average CPU temperature that `macmon` gives, when `macmon` is installed. A machine with neither SHALL have no temperature. Sensors of other parts (disks, GPUs, network cards) SHALL NOT count.

#### Scenario: A Linux machine with an AMD CPU

- **GIVEN** a Linux machine with a `k10temp` sensor at 54 °C and an `nvme` sensor at 61 °C
- **WHEN** its reading arrives
- **THEN** its temperature is 54 °C

#### Scenario: A Mac with macmon

- **GIVEN** a Mac with `macmon` installed, reporting an average CPU temperature of 47.6 °C
- **WHEN** its reading arrives
- **THEN** its temperature is 48 °C

#### Scenario: A Mac without macmon

- **GIVEN** a Mac without `macmon`
- **WHEN** its reading arrives
- **THEN** it has no temperature and the reading carries everything else

### Requirement: A value the machine cannot give is left out alone

Each value of a reading (CPU use, memory, temperature, cores, processes) that the machine cannot give SHALL be left out without dropping the others. A reading that fails as a whole (an error or more than its time limit) SHALL leave the last reading shown, and the load SHALL stop showing once no reading has succeeded for 30 seconds or for two intervals, whichever is longer.

#### Scenario: A container without sensors

- **GIVEN** a Linux container that exposes no CPU sensor
- **WHEN** its reading arrives
- **THEN** it carries the CPU use, the memory, the cores and the processes, and no temperature

#### Scenario: One reading times out

- **GIVEN** the machine «linux-box» shown with «CPU 23 %»
- **WHEN** its next reading takes longer than its time limit
- **THEN** «CPU 23 %» keeps showing, and the machine keeps working in the panel

#### Scenario: Readings fail for 30 seconds

- **GIVEN** the machine «linux-box», connected, read every 5 seconds, whose readings keep failing
- **WHEN** 30 seconds pass since its last successful reading
- **THEN** the panels stop showing its load

#### Scenario: One reading fails with a 60 second interval

- **GIVEN** the machine «linux-box», connected, read every 60 seconds
- **WHEN** the reading 60 seconds after its last successful one fails
- **THEN** its load keeps showing, and stops showing only when the reading 120 seconds after that last success fails too

### Requirement: The list shows a machine's load under its name

For each connected machine with a reading, the line the side list shows under its name SHALL go on, after the machine's state and « · », with the known values, in this order and joined by « · »: «CPU n %», «Mem n %» and «n °C», each rounded to a whole number. Under the «Espacios» title, when the list shows a single machine without its name, the line SHALL hold the values alone. A machine with no reading, or not connected, SHALL show no load values.

#### Scenario: A machine with every value

- **GIVEN** the machine «linux-box» with 3 spaces at 23.4 % CPU, 61.2 % memory and 54.3 °C, among several machines
- **WHEN** the side list shows it
- **THEN** under «linux-box» it shows «3 espacios · CPU 23 % · Mem 61 % · 54 °C»

#### Scenario: A value left out

- **GIVEN** a Mac without `macmon` with 2 spaces at 12 % CPU and 70 % memory
- **WHEN** the side list shows it
- **THEN** its line reads «2 espacios · CPU 12 % · Mem 70 %»

#### Scenario: A single machine

- **GIVEN** the hub with only the machine «linux-box», shown without its name under «Espacios»
- **WHEN** its reading arrives
- **THEN** its load values show alone under «Espacios»

#### Scenario: A machine without connection

- **GIVEN** the machine «mac» shown as «sin conexión»
- **WHEN** the side list shows it
- **THEN** its line reads «sin conexión», with no load values

### Requirement: High values are set apart

In the line and in its detail, a CPU or memory use above 90 % and a temperature above 80 °C SHALL be shown in the warning colour and in bold, so that colour is not the only sign.

#### Scenario: A hot, busy machine

- **GIVEN** the machine «linux-box» at 95 % CPU, 40 % memory and 85 °C
- **WHEN** the side list shows it
- **THEN** «CPU 95 %» and «85 °C» show in the warning colour and in bold, and «Mem 40 %» as usual

#### Scenario: A value exactly at its threshold

- **GIVEN** a machine at 90 % memory and 80 °C
- **WHEN** the side list shows it
- **THEN** neither value is set apart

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

### Requirement: The load line's detail stays current

While the detail of a machine's load shows, it SHALL reflect the latest reading the panel has, and it SHALL close when that machine's load stops showing.

#### Scenario: The machine disconnects while the detail shows

- **GIVEN** the tooltip of «linux-box» showing
- **WHEN** the machine shows «sin conexión»
- **THEN** the tooltip closes

#### Scenario: A new reading while the tooltip shows

- **GIVEN** the tooltip of «linux-box» showing «node» at 13 %
- **WHEN** a new reading puts `node` at 40 %
- **THEN** the tooltip shows «40 %» without the owner moving the mouse

### Requirement: A tap on the load line shows its detail on a touch screen

On a touch screen, a tap on a machine's load line SHALL show the same detail next to it, without folding the machine or opening anything else. The next tap anywhere SHALL close it.

#### Scenario: A tap on the phone

- **GIVEN** the panel on a phone, with «linux-box» and its load line
- **WHEN** the owner taps the load line
- **THEN** the detail shows next to it and the machine stays unfolded

#### Scenario: A second tap

- **GIVEN** the detail of «linux-box» showing on a phone
- **WHEN** the owner taps anywhere
- **THEN** the detail closes

### Requirement: The owner turns the machines' load on or off

The hub's settings SHALL hold whether the machines' load is on, on by default, the same for every device. While it is off, the hub SHALL NOT read any machine's load, every open panel SHALL stop showing every machine's load values and their detail, and a panel that opens SHALL receive no load. When it is turned on, the hub SHALL read each connected machine at once, as if it had just connected.

#### Scenario: The owner turns it off

- **GIVEN** the machines «linux-box» and «mac» shown with their load
- **WHEN** the owner turns «Carga de las máquinas» off in Ajustes › Máquinas
- **THEN** the hub reads neither machine any more, and every open panel stops showing the load values of both, leaving their state alone on the line under each name

#### Scenario: A panel opens while it is off

- **GIVEN** the machines' load turned off
- **WHEN** the owner opens the panel on another device
- **THEN** no machine shows load values, and «Carga de las máquinas» shows off

#### Scenario: A machine connects while it is off

- **GIVEN** the machines' load turned off and the machine «mac» without connection
- **WHEN** «mac» connects
- **THEN** the hub does not read its load

#### Scenario: The owner turns it on again

- **GIVEN** the machines' load turned off and «linux-box» connected
- **WHEN** the owner turns «Carga de las máquinas» on
- **THEN** the hub reads «linux-box» at once and again 1 second later, and its load values show on its line

#### Scenario: A hub from before

- **GIVEN** a hub whose saved settings say nothing about the machines' load
- **WHEN** it starts
- **THEN** the machines' load is on, read every 5 seconds

### Requirement: The owner chooses how often the load is read

The hub's settings SHALL hold the reading interval, one of 2, 5, 10, 30 or 60 seconds, 5 by default, the same for every device; any other value SHALL be ignored. Ajustes › Máquinas SHALL offer the five intervals while the machines' load is on.

#### Scenario: A value not offered

- **GIVEN** the interval at 5 seconds
- **WHEN** a device sends an interval of 7 seconds
- **THEN** the interval stays at 5 seconds

#### Scenario: The choice hides while the load is off

- **GIVEN** the machines' load turned off
- **WHEN** the owner opens Ajustes › Máquinas
- **THEN** «Carga de las máquinas» shows off and «Cada cuánto se lee» does not show

### Requirement: A new interval applies to the reading already waiting

When the interval changes, the reading already waiting SHALL become due the new interval after the end of the last reading, or at once when that moment has passed. The second reading 1 second after a machine connects SHALL keep its second, and a reading under way SHALL be followed by the next one at the new interval.

#### Scenario: A shorter interval

- **GIVEN** «linux-box» read every 60 seconds, its last reading ended 10 seconds ago
- **WHEN** the owner chooses 2 seconds
- **THEN** the hub reads it at once, and every 2 seconds after that reading

#### Scenario: A longer interval

- **GIVEN** «linux-box» read every 5 seconds, its last reading ended 1 second ago
- **WHEN** the owner chooses 30 seconds
- **THEN** the hub reads it 29 seconds later, not 4

#### Scenario: A new interval right after a machine connects

- **GIVEN** «linux-box» that has just connected, its first reading done and the second one due 1 second later
- **WHEN** the owner chooses 30 seconds
- **THEN** the hub still takes the second reading 1 second after the first, and the next one 30 seconds after that

#### Scenario: A new interval while a reading runs

- **GIVEN** «linux-box» read every 5 seconds, with a reading under way
- **WHEN** the owner chooses 30 seconds and that reading then ends
- **THEN** the hub reads it again 30 seconds later, not 5
