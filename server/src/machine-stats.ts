// A machine's load (CPU, memory, temperature, cores and heaviest processes), read by the hub
// at the interval of its settings (5 seconds by default) with one script over the machine's
// SSH connection, apart from the tmux poll. The script prints cumulative counters; the hub
// diffs two samples to get the CPU use of the last interval, for the machine and for each
// process, as a share of the whole machine.

import { ALL_STATS_SHOWN, anyStatsShown, visibleStats } from '../../shared/machine-stats.js';
import type { DiskUse, HostInfo, MachineStats, MachineStatsShow } from '../../shared/types.js';
import { EXTRA_PATH, shQuote } from './exec.js';

/** How often a connected machine is read unless the settings say otherwise, and how soon after its first reading (to know the CPU use). */
export const STATS_INTERVAL_MS = 5_000;
export const STATS_FOLLOW_UP_MS = 1_000;
/** One reading's time limit. */
export const STATS_TIMEOUT_MS = 4_000;
/** Without a successful reading for this long (or two intervals, if longer), the machine's load is no longer shown. */
export const STATS_STALE_MS = 30_000;

/** What the reader needs of a HostMonitor. */
export interface StatsHost {
  on(event: 'change', listener: (info: HostInfo) => void): unknown;
  exec: { shell(script: string, timeoutMs?: number): Promise<string> };
}

/** The hub's settings of the machines' load, as a reader takes them. */
export interface StatsConfig {
  /** The values the panels show; the reader reads only what they need, and nothing without any. */
  show: MachineStatsShow;
  intervalMs: number;
}

/**
 * Reads one machine's load while it is connected and some value of the load shows: at once, a
 * second later (the CPU use needs two samples), then at the configured interval, never two
 * readings at a time. Reports each reading without the hidden values, and null when the machine
 * stops being connected, the last value is hidden, or no reading has succeeded for 30 seconds or
 * two intervals, whichever is longer. The hub stops it when the machine leaves; nothing is
 * reported after that.
 */
export class MachineStatsReader {
  private connected = false;
  private show: MachineStatsShow = ALL_STATS_SHOWN;
  private intervalMs = STATS_INTERVAL_MS;
  private stopped = false;
  private reading = false;
  /** Bumped when the reading stops or starts over (disconnection, values hidden or shown, stopped): a reading of before is dropped. */
  private generation = 0;
  private timer: NodeJS.Timeout | null = null;
  /** Whether the waiting reading is the follow-up 1 s after the first one, which a new interval leaves alone. */
  private followUp = false;
  private prev: StatsSample | null = null;
  private lastOk = 0;
  /** When the last reading ended, successful or not: a new interval counts from there. */
  private lastEnd = 0;
  /** Whether the panels show a reading of it (so null is said once). */
  private shown = false;
  private script = statsScript();

  constructor(
    private readonly host: StatsHost,
    private readonly report: (stats: MachineStats | null) => void,
  ) {
    host.on('change', (info) => this.onChange(info));
  }

  stop(): void {
    this.stopped = true;
    this.halt();
  }

  /**
   * The hub's settings, at the start and on every change of any setting. Every value hidden
   * stops the reading like a disconnection; a value shown again reads a connected machine at
   * once, keeping what the panels show, with the CPU use when the CPU already showed (from the
   * last sample) and otherwise with the follow-up of a connection; a value hidden only leaves
   * its commands out of the next reading; a new interval reschedules the waiting reading from
   * the end of the last one.
   */
  configure(config: StatsConfig): void {
    const keys = Object.keys(config.show) as (keyof MachineStatsShow)[];
    const changed = keys.some((k) => config.show[k] !== this.show[k]);
    if (!changed && config.intervalMs === this.intervalMs) return;
    const added = keys.some((k) => config.show[k] && !this.show[k]);
    // The last sample holds the CPU counters only if the CPU showed; then the next reading still gives its use.
    const keepPrev = this.show.cpu && config.show.cpu;
    const wasActive = this.active;
    this.intervalMs = config.intervalMs;
    if (changed) {
      this.show = { ...config.show };
      this.script = statsScript('', this.show);
    }
    if (wasActive && !this.active) this.goneOut();
    else if (!wasActive && this.active) this.start();
    else if (this.active && added) {
      const prev = keepPrev ? this.prev : null;
      this.halt();
      this.prev = prev;
      this.start();
    } else if (this.active && this.timer && !this.followUp) {
      clearTimeout(this.timer);
      this.schedule(Math.max(0, this.lastEnd + this.intervalMs - Date.now()), false);
    }
  }

  private get active(): boolean {
    return this.connected && anyStatsShown(this.show) && !this.stopped;
  }

  private onChange(info: HostInfo): void {
    if (this.stopped) return;
    const ok = info.status === 'ok';
    if (ok === this.connected) return;
    const wasActive = this.active;
    this.connected = ok;
    if (this.active) this.start();
    else if (wasActive) this.goneOut();
  }

  /** A first reading, as on a connection. */
  private start(): void {
    this.lastOk = Date.now();
    void this.read();
  }

  /** The reading stops (disconnected or every value hidden): the panels stop showing the load. */
  private goneOut(): void {
    this.halt();
    if (this.shown) {
      this.shown = false;
      this.report(null);
    }
  }

  private halt(): void {
    this.generation++;
    this.prev = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(delay: number, followUp: boolean): void {
    this.followUp = followUp;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.read();
    }, delay);
  }

  private async read(): Promise<void> {
    if (this.reading || !this.active) return;
    this.reading = true;
    const generation = this.generation;
    let followUp = false;
    try {
      const out = await this.host.exec.shell(this.script, STATS_TIMEOUT_MS);
      if (generation !== this.generation) return;
      const sample = parseStats(out, Date.now());
      followUp = !this.prev;
      const stats = computeStats(this.prev, sample);
      this.prev = sample;
      this.lastOk = Date.now();
      this.shown = true;
      this.report(visibleStats(stats, this.show));
    } catch {
      if (generation !== this.generation) return;
      if (this.shown && Date.now() - this.lastOk >= Math.max(STATS_STALE_MS, 2 * this.intervalMs)) {
        this.shown = false;
        this.report(null);
      }
    } finally {
      this.reading = false;
      if (generation === this.generation) {
        this.lastEnd = Date.now();
        if (this.active) this.schedule(followUp ? STATS_FOLLOW_UP_MS : this.intervalMs, followUp);
      } else if (this.active) {
        // It started again (reconnected, or turned back on) while this reading of before ran,
        // and its own first reading waited for it.
        void this.read();
      }
    }
  }
}

/** A process as one sample saw it. `cpu` is cumulative: ticks on Linux, seconds on macOS. */
export interface ProcSample {
  pid: number;
  name: string;
  cpu: number;
  rss: number;
}

/** What one run of the script printed, with the hub's time of the reading. */
export interface StatsSample {
  at: number;
  os?: string;
  cores?: number;
  /** Linux only (/proc/stat): busy and total ticks of every core since boot. */
  cpuTicks?: { busy: number; total: number };
  memTotal?: number;
  memAvailable?: number;
  temp?: number;
  procs: ProcSample[];
  /** The local disks pickDisks keeps, the main one first; absent without any. */
  disks?: DiskUse[];
}

/** How many processes each top list holds. */
const TOP = 5;

const num = (s: string | undefined): number | undefined => {
  if (s === undefined || s.trim() === '') return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
};

/** A plausible CPU temperature: a sensor that reads 0 or 200 °C is broken, not hot. */
const sensible = (t: number | undefined): t is number => t !== undefined && t >= 1 && t <= 150;

/** macOS `ps -o time`: [[dd-]hh:]mm:ss.ss, in seconds. */
function psSeconds(s: string): number | undefined {
  const m = /^(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)$/.exec(s.trim());
  if (!m) return undefined;
  const [, d, h, min, sec] = m;
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(min) * 60 + Number(sec);
}

/** The average CPU temperature of a `macmon pipe` JSON line. */
function macmonTemp(json: string): number | undefined {
  try {
    const v: unknown = JSON.parse(json);
    const temp = typeof v === 'object' && v !== null ? (v as { temp?: unknown }).temp : undefined;
    const avg = typeof temp === 'object' && temp !== null ? (temp as { cpu_temp_avg?: unknown }).cpu_temp_avg : undefined;
    return typeof avg === 'number' && Number.isFinite(avg) ? avg : undefined;
  } catch {
    return undefined;
  }
}

/** One line of `df -P -k`: the filesystem's source, its mount point, and its sizes in bytes. */
interface DfRow {
  source: string;
  mount: string;
  total: number;
  used: number;
  avail: number;
}

/**
 * A `df -P -k` line: source, 1 KiB blocks of total, used and available, capacity, mount point.
 * Read from the numbers out, so a space inside the source (macOS's «map auto_home») or the mount
 * point survives. The header and anything else do not match.
 */
function dfRow(line: string): DfRow | null {
  const m = /^(.*?)\s+(\d+)\s+(\d+)\s+(\d+)\s+\d+%\s+(\/.*)$/.exec(line);
  if (!m) return null;
  const [, source, total, used, avail, mount] = m;
  return { source, mount, total: Number(total) * 1024, used: Number(used) * 1024, avail: Number(avail) * 1024 };
}

/** macOS's data volume, where the owner's files live; / is the read-only system volume. */
const MAC_DATA = '/System/Volumes/Data';

/**
 * The disks worth showing, the main one first and the others by mount point. Linux: / whatever
 * its source (a ZFS dataset, an overlay), and each filesystem on a device that is not a loop
 * (snaps), once per device, at its shortest mount point (bind mounts). macOS: the data volume
 * (else /) and the disks under /Volumes, without the hidden ones and Time Machine's snapshots;
 * the other APFS volumes share the data volume's container.
 */
function pickDisks(os: string | undefined, rows: DfRow[]): DiskUse[] {
  const use = (r: DfRow, main: boolean): DiskUse => ({ mount: r.mount, total: r.total, used: r.used, avail: r.avail, main });
  let main: DfRow | undefined;
  let others: DfRow[] = [];
  if (os === 'Darwin') {
    main = rows.find((r) => r.mount === MAC_DATA) ?? rows.find((r) => r.mount === '/');
    others = rows.filter((r) => r.mount.startsWith('/Volumes/') && !/^\/Volumes\/\./.test(r.mount) && !r.mount.includes('com.apple.TimeMachine'));
  } else {
    main = rows.find((r) => r.mount === '/');
    const seen = new Set(main ? [main.source] : []);
    for (const r of [...rows].sort((a, b) => a.mount.length - b.mount.length)) {
      if (r === main || !r.source.startsWith('/dev/') || r.source.startsWith('/dev/loop') || seen.has(r.source)) continue;
      seen.add(r.source);
      others.push(r);
    }
  }
  others = others.filter((r) => r !== main).sort((a, b) => (a.mount < b.mount ? -1 : a.mount > b.mount ? 1 : 0));
  return [...(main ? [use(main, true)] : []), ...others.map((r) => use(r, false))];
}

/** Reads the script's tagged lines (see statsScript); a line that does not parse is skipped. */
export function parseStats(out: string, at: number): StatsSample {
  const s: StatsSample = { at, procs: [] };
  const temps: number[] = [];
  const procLines: string[][] = [];
  const dfRows: DfRow[] = [];
  for (const line of out.split('\n')) {
    const f = line.split('\t');
    switch (f[0]) {
      case 'O':
        s.os = f[1]?.trim() || undefined;
        break;
      case 'N': {
        const n = num(f[1]);
        if (n && n > 0) s.cores = n;
        break;
      }
      case 'C': {
        const busy = num(f[1]);
        const total = num(f[2]);
        if (busy !== undefined && total !== undefined) s.cpuTicks = { busy, total };
        break;
      }
      case 'M': {
        const total = num(f[1]);
        const avail = num(f[2]);
        if (total && avail !== undefined) {
          s.memTotal = total;
          s.memAvailable = Math.min(avail, total);
        }
        break;
      }
      case 'T': {
        const t = num(f[1]);
        if (sensible(t)) temps.push(t);
        break;
      }
      case 'J': {
        const t = macmonTemp(f.slice(1).join('\t'));
        if (sensible(t)) temps.push(t);
        break;
      }
      case 'P':
        procLines.push(f);
        break;
      case 'D': {
        const row = dfRow(f.slice(1).join('\t'));
        if (row) dfRows.push(row);
        break;
      }
    }
  }
  if (temps.length) s.temp = Math.max(...temps);
  const disks = pickDisks(s.os, dfRows);
  if (disks.length) s.disks = disks;
  const mac = s.os === 'Darwin';
  for (const f of procLines) {
    const pid = num(f[1]);
    const cpu = mac ? psSeconds(f[2] ?? '') : num(f[2]);
    const rss = num(f[3]);
    let name = f.slice(4).join('\t');
    // macOS gives the executable's path; Linux's comm may hold a «/» of its own (kworker/0:1).
    if (mac) name = name.slice(name.lastIndexOf('/') + 1);
    if (pid === undefined || cpu === undefined || rss === undefined || !name) continue;
    s.procs.push({ pid, name, cpu, rss });
  }
  return s;
}

/**
 * The load to show from this sample and the previous one (null on the first). On Linux the
 * shares come from /proc/stat's ticks; on macOS, which has no such counter in the shell, from
 * each process's CPU time over the hub's elapsed time × cores, and the machine's is the sum of
 * its processes': a little low when processes exited in between.
 */
export function computeStats(prev: StatsSample | null, cur: StatsSample): MachineStats {
  const stats: MachineStats = { at: cur.at };
  if (cur.cores) stats.cores = cur.cores;
  if (cur.memTotal !== undefined && cur.memAvailable !== undefined) {
    stats.memTotal = cur.memTotal;
    stats.memAvailable = cur.memAvailable;
  }
  if (cur.temp !== undefined) stats.temp = cur.temp;
  if (cur.disks) stats.disks = cur.disks;
  stats.topMem = [...cur.procs]
    .sort((a, b) => b.rss - a.rss)
    .slice(0, TOP)
    .map((p) => ({ name: p.name, bytes: p.rss }));

  if (!prev) return stats;
  // What 100 % of the machine is, in the processes' unit, between the two samples.
  let whole: number | undefined;
  if (cur.cpuTicks && prev.cpuTicks) {
    const total = cur.cpuTicks.total - prev.cpuTicks.total;
    if (total > 0) {
      whole = total;
      stats.cpu = clamp(((cur.cpuTicks.busy - prev.cpuTicks.busy) * 100) / total);
    }
  } else if (!cur.cpuTicks && cur.cores && cur.at > prev.at) {
    whole = ((cur.at - prev.at) / 1000) * cur.cores;
  }
  if (whole === undefined) return stats;

  const before = new Map(prev.procs.map((p) => [p.pid, p]));
  const shares: { name: string; cpu: number }[] = [];
  for (const p of cur.procs) {
    const old = before.get(p.pid);
    // A new process, or a pid taken by another one since, has no interval to measure.
    if (!old || old.name !== p.name || p.cpu < old.cpu) continue;
    shares.push({ name: p.name, cpu: clamp(((p.cpu - old.cpu) * 100) / whole) });
  }
  if (!cur.cpuTicks) stats.cpu = clamp(shares.reduce((sum, p) => sum + p.cpu, 0));
  stats.topCpu = shares.sort((a, b) => b.cpu - a.cpu).slice(0, TOP);
  return stats;
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));

/**
 * The script that reads a machine's load, one tagged value per line (parseStats reads them):
 * O os · N cores · C busy and total ticks (Linux) · M total and available bytes · T a CPU
 * sensor in °C (Linux) · J macmon's JSON line (macOS) · P pid, CPU counter, resident bytes, name ·
 * D a row of `df -P -k -l` (local filesystems only, so a hung network mount is never asked;
 * on Linux within 2 s, when `timeout` is there).
 * It holds only what the values in `show` need: N and C for the CPU, M for the memory, T and
 * J for the temperature, P for the CPU or the memory, D for the disk; O always.
 * Every command's errors are dropped, so what a machine lacks only leaves its line out.
 * `root` prefixes /proc and /sys for the tests; the hub always reads the real ones.
 */
export function statsScript(root = '', show: MachineStatsShow = ALL_STATS_SHOWN): string {
  const procs = show.cpu || show.mem;
  const pick = (...parts: [boolean, string][]) => parts.filter(([on]) => on).map(([, text]) => text).join('\n');
  const linux = pick(
    [show.cpu, String.raw`  n=$(getconf _NPROCESSORS_ONLN 2>/dev/null) && printf 'N\t%s\n' "$n"
  awk '/^cpu /{t=0; for(i=2;i<=9&&i<=NF;i++) t+=$i; printf "C\t%.0f\t%.0f\n", t-$5-$6, t; exit}' "$R/proc/stat" 2>/dev/null`],
    [show.mem, String.raw`  awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2; f=1} END{if(t&&f) printf "M\t%.0f\t%.0f\n", t*1024, a*1024}' "$R/proc/meminfo" 2>/dev/null`],
    [show.temp, String.raw`  found=
  for h in "$R"/sys/class/hwmon/hwmon*; do
    case "$(cat "$h/name" 2>/dev/null)" in
    coretemp|k10temp|zenpower|cpu_thermal|soc_thermal)
      for f in "$h"/temp*_input; do [ -r "$f" ] && found=1 && awk '{printf "T\t%.3f\n", $1/1000}' "$f" 2>/dev/null; done ;;
    esac
  done
  if [ -z "$found" ]; then
    for z in "$R"/sys/class/thermal/thermal_zone*; do
      case "$(cat "$z/type" 2>/dev/null)" in
      x86_pkg_temp|cpu-thermal|cpu_thermal|soc_thermal) awk '{printf "T\t%.3f\n", $1/1000}' "$z/temp" 2>/dev/null ;;
      esac
    done
  fi`],
    [procs, String.raw`  pg=$(getconf PAGESIZE 2>/dev/null) || pg=4096
  cat "$R"/proc/[0-9]*/stat 2>/dev/null | awk -v pg="$pg" '{
    l=$0; o=index(l,"("); c=0
    for(i=length(l);i>o;i--) if(substr(l,i,1)==")"){c=i;break}
    if(!o||!c) next
    if(split(substr(l,c+2),f," ")<22) next
    printf "P\t%s\t%.0f\t%.0f\t%s\n", substr(l,1,o-2), f[12]+f[13], f[22]*pg, substr(l,o+1,c-o-1)
  }'`],
    [show.disk, String.raw`  if command -v timeout >/dev/null 2>&1; then timeout 2 df -P -k -l; else df -P -k -l; fi 2>/dev/null | awk 'NR>1{print "D\t" $0}'`],
  );
  const darwin = pick(
    [show.cpu, String.raw`  n=$(sysctl -n hw.ncpu 2>/dev/null) && printf 'N\t%s\n' "$n"`],
    [show.mem, String.raw`  mt=$(sysctl -n hw.memsize 2>/dev/null)
  vm_stat 2>/dev/null | awk -v mt="$mt" '
    /page size of/{for(i=1;i<NF;i++) if($i=="of") ps=$(i+1)}
    /^Pages free:/{fr=$3} /^Pages inactive:/{ina=$3} /^Pages speculative:/{sp=$3}
    END{if(mt>0&&ps>0) printf "M\t%.0f\t%.0f\n", mt, (fr+ina+sp)*ps}'`],
    [show.temp, String.raw`  if command -v macmon >/dev/null 2>&1; then
    j=$(macmon pipe -s 1 -i 200 2>/dev/null | head -n 1)
    [ -n "$j" ] && printf 'J\t%s\n' "$j"
  fi`],
    [procs, String.raw`  ps -A -o pid=,time=,rss=,comm= 2>/dev/null | awk '{
    pid=$1; t=$2; rss=$3; l=$0
    sub(/^ *[0-9]+ +[^ ]+ +[0-9]+ /, "", l)
    printf "P\t%s\t%s\t%.0f\t%s\n", pid, t, rss*1024, l
  }'`],
    [show.disk, String.raw`  df -P -k -l 2>/dev/null | awk 'NR>1{print "D\t" $0}'`],
  );
  // LC_ALL=C: awk's printf follows the locale, and a Spanish one writes 54,250.
  return String.raw`PATH="$PATH:${EXTRA_PATH}"; export PATH
LC_ALL=C; export LC_ALL
R=${shQuote(root)}
os=$(uname -s 2>/dev/null)
printf 'O\t%s\n' "$os"
case "$os" in
Linux)
${linux || '  :'}
  ;;
Darwin)
${darwin || '  :'}
  ;;
esac
true`;
}
