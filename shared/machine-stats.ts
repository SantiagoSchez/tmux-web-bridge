// How a machine's load (MachineStats, read by server/src/machine-stats.ts) is written in the
// side list and its detail: the line's items in order, which of them are high, and the
// number formats. The panel only lays them out.

import type { DiskUse, MachineStats, MachineStatsShow } from './types.js';

/** The seconds between two readings the owner can choose (5 by default). */
export const MACHINE_STATS_INTERVALS = [2, 5, 10, 30, 60] as const;

/** Every value of the load shown: a new hub, and one from before the choice. */
export const ALL_STATS_SHOWN: MachineStatsShow = { cpu: true, mem: true, temp: true, disk: true };

/** Nothing shown: the hub reads no machine. */
export const NO_STATS_SHOWN: MachineStatsShow = { cpu: false, mem: false, temp: false, disk: false };

/** `raw`'s keys that are booleans over `current`; anything else in it is ignored. */
export function sanitizeStatsShow(raw: unknown, current: MachineStatsShow): MachineStatsShow {
  if (!raw || typeof raw !== 'object') return current;
  const r = raw as Record<string, unknown>;
  const pick = (k: keyof MachineStatsShow) => (typeof r[k] === 'boolean' ? (r[k] as boolean) : current[k]);
  return { cpu: pick('cpu'), mem: pick('mem'), temp: pick('temp'), disk: pick('disk') };
}

/** Whether any value of the load shows, so that the hub reads the machines at all. */
export function anyStatsShown(show: MachineStatsShow): boolean {
  return show.cpu || show.mem || show.temp || show.disk;
}

/**
 * The reading without what the owner hid: the CPU takes its processes and the cores with it,
 * the memory its processes. The hub applies it before sending a reading, and the panel before
 * drawing one, so a value hides before the next reading arrives.
 */
export function visibleStats(s: MachineStats, show: MachineStatsShow): MachineStats {
  const { cpu, topCpu, cores, memTotal, memAvailable, topMem, temp, disks, ...rest } = s;
  const kept: MachineStats = {
    ...rest,
    ...(show.cpu && { cpu, topCpu, cores }),
    ...(show.mem && { memTotal, memAvailable, topMem }),
    ...(show.temp && { temp }),
    ...(show.disk && { disks }),
  };
  // A value the machine did not give stays absent, as in the reading.
  for (const k of Object.keys(kept) as (keyof MachineStats)[]) if (kept[k] === undefined) delete kept[k];
  return kept;
}

/** Above these, as shown (rounded), a value is set apart. */
export const HIGH = { cpu: 90, mem: 90, temp: 80, disk: 90 } as const;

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

/** Share of a disk in use, 0–100, as `df` counts it: used over used and available (the space reserved for root is neither). */
export function diskUse(d: DiskUse): number | undefined {
  const space = d.used + d.avail;
  return space > 0 ? (d.used / space) * 100 : undefined;
}

/** A disk's row in the detail: «45,0 GB usados de 78,2 GB · 61 %». */
export function diskText(d: DiskUse): string {
  const pct = diskUse(d);
  return `${formatGB(d.used)} usados de ${formatGB(d.total)}${pct === undefined ? '' : ` · ${formatPct(pct)}`}`;
}

/** Whether a disk's use, as shown, is above its threshold. */
export function diskHigh(d: DiskUse): boolean {
  const pct = diskUse(d);
  return pct !== undefined && Math.round(pct) > HIGH.disk;
}

/** One value of the load line. */
export interface StatsItem {
  key: 'cpu' | 'mem' | 'temp' | 'disk';
  text: string;
  high: boolean;
}

/** The load line's values, in order (CPU, memory, temperature, the main disk), leaving out each one the machine did not give. */
export function statsItems(s: MachineStats): StatsItem[] {
  const items: StatsItem[] = [];
  if (s.cpu !== undefined) items.push({ key: 'cpu', text: `CPU ${formatPct(s.cpu)}`, high: Math.round(s.cpu) > HIGH.cpu });
  const mem = memUse(s);
  if (mem !== undefined) items.push({ key: 'mem', text: `Mem ${formatPct(mem)}`, high: Math.round(mem) > HIGH.mem });
  if (s.temp !== undefined) items.push({ key: 'temp', text: `${Math.round(s.temp)} °C`, high: Math.round(s.temp) > HIGH.temp });
  const main = s.disks?.find((d) => d.main);
  const disk = main && diskUse(main);
  if (main && disk !== undefined) items.push({ key: 'disk', text: `Disco ${formatPct(disk)}`, high: diskHigh(main) });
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
