// How a machine's load (MachineStats, read by server/src/machine-stats.ts) is written in the
// side list and its detail: the line's items in order, which of them are high, and the
// number formats. The panel only lays them out.

import type { MachineStats } from './types.js';

/** The seconds between two readings the owner can choose (5 by default). */
export const MACHINE_STATS_INTERVALS = [2, 5, 10, 30, 60] as const;

/** Above these, as shown (rounded), a value is set apart. */
export const HIGH = { cpu: 90, mem: 90, temp: 80 } as const;

const GiB = 1024 ** 3;

/** Share of the memory the system cannot hand out, 0–100; unknown without the total and the available memory. */
export function memUse(s: MachineStats): number | undefined {
  if (s.memTotal === undefined || s.memAvailable === undefined || s.memTotal <= 0) return undefined;
  return ((s.memTotal - s.memAvailable) / s.memTotal) * 100;
}

/** The detail's memory, the part in use (as memUse counts it) over the total: «9,8 GB usados de 16,0 GB»; unknown without both. */
export function memUsedText(s: MachineStats): string | undefined {
  if (s.memTotal === undefined || s.memAvailable === undefined) return undefined;
  return `${formatGB(s.memTotal - s.memAvailable)} usados de ${formatGB(s.memTotal)}`;
}

/** One value of the load line. */
export interface StatsItem {
  key: 'cpu' | 'mem' | 'temp';
  text: string;
  high: boolean;
}

/** The load line's values, in order (CPU, memory, temperature), leaving out each one the machine did not give. */
export function statsItems(s: MachineStats): StatsItem[] {
  const items: StatsItem[] = [];
  if (s.cpu !== undefined) items.push({ key: 'cpu', text: `CPU ${formatPct(s.cpu)}`, high: Math.round(s.cpu) > HIGH.cpu });
  const mem = memUse(s);
  if (mem !== undefined) items.push({ key: 'mem', text: `Mem ${formatPct(mem)}`, high: Math.round(mem) > HIGH.mem });
  if (s.temp !== undefined) items.push({ key: 'temp', text: `${Math.round(s.temp)} °C`, high: Math.round(s.temp) > HIGH.temp });
  return items;
}

/** Bytes as GB (1024³) with one decimal and a decimal comma: «1,3 GB». */
export function formatGB(bytes: number): string {
  return `${(bytes / GiB).toFixed(1).replace('.', ',')} GB`;
}

/** A whole percentage, Spanish style: «13 %». */
export function formatPct(n: number): string {
  return `${Math.round(n)} %`;
}
