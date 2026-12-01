import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { EventEmitter } from 'node:events';
import { mock, test } from 'node:test';
import { ALL_STATS_SHOWN, diskText, NO_STATS_SHOWN, diskUse, formatGB, formatPct, memUse, memUsedText, statsItems, visibleStats } from '../../shared/machine-stats.js';
import type { HostInfo, MachineStats } from '../../shared/types.js';
import { computeStats, MachineStatsReader, parseStats, STATS_TIMEOUT_MS, statsScript } from './machine-stats.js';

const GiB = 1024 ** 3;

test('the memory use counts what the system cannot hand out', () => {
  assert.equal(memUse({ at: 0, memTotal: 16 * GiB, memAvailable: 6 * GiB }), 62.5);
});

test('the memory use is unknown without both the total and the available memory', () => {
  assert.equal(memUse({ at: 0, memTotal: 16 * GiB }), undefined);
  assert.equal(memUse({ at: 0, memAvailable: 6 * GiB }), undefined);
});

test('the load line reads CPU, memory and temperature in that order, rounded', () => {
  const items = statsItems({ at: 0, cpu: 23.4, memTotal: 1000, memAvailable: 388, temp: 54.3 });
  assert.deepEqual(
    items.map((i) => i.text),
    ['CPU 23 %', 'Mem 61 %', '54 °C'],
  );
});

test('a value the machine cannot give is left out alone', () => {
  assert.deepEqual(
    statsItems({ at: 0, cpu: 12, memTotal: 100, memAvailable: 30 }).map((i) => i.text),
    ['CPU 12 %', 'Mem 70 %'],
  );
  assert.deepEqual(
    statsItems({ at: 0, memTotal: 100, memAvailable: 30, temp: 40 }).map((i) => i.text),
    ['Mem 70 %', '40 °C'],
  );
  assert.deepEqual(statsItems({ at: 0 }), []);
});

test('CPU or memory above 90 % and a temperature above 80 °C are high', () => {
  const items = statsItems({ at: 0, cpu: 95, memTotal: 100, memAvailable: 60, temp: 85 });
  assert.deepEqual(
    items.map((i) => [i.key, i.high]),
    [['cpu', true], ['mem', false], ['temp', true]],
  );
});

test('a value exactly at its threshold, as shown, is not high', () => {
  const items = statsItems({ at: 0, cpu: 90.4, memTotal: 100, memAvailable: 10, temp: 80 });
  assert.deepEqual(
    items.map((i) => i.high),
    [false, false, false],
  );
  assert.equal(statsItems({ at: 0, memTotal: 100, memAvailable: 9 })[0].high, true);
});

test('sizes are in GB with one decimal and a decimal comma', () => {
  assert.equal(formatGB(1.3 * GiB), '1,3 GB');
  assert.equal(formatGB(16 * GiB), '16,0 GB');
  assert.equal(formatGB(0), '0,0 GB');
});

test("the detail's memory is the part in use over the total", () => {
  assert.equal(memUsedText({ at: 0, memTotal: 16 * GiB, memAvailable: 6.2 * GiB }), '9,8 GB usados de 16,0 GB');
});

test("the detail's memory is left out without both the total and the available memory", () => {
  assert.equal(memUsedText({ at: 0, memTotal: 16 * GiB }), undefined);
  assert.equal(memUsedText({ at: 0, memAvailable: 6 * GiB }), undefined);
});

test('percentages are whole numbers with a space before the sign', () => {
  assert.equal(formatPct(12.5), '13 %');
  assert.equal(formatPct(0.2), '0 %');
});

// ---- The disk

const mainDisk = (used: number, avail: number, total = used + avail) => ({ mount: '/', total: total * GiB, used: used * GiB, avail: avail * GiB, main: true });

test("a disk's use is the used space over the used and the available, as df counts it", () => {
  assert.equal(Math.round(diskUse(mainDisk(60, 35, 100))!), 63);
  assert.equal(diskUse(mainDisk(0, 0)), undefined);
});

test("the load line ends with the main disk's use, after the temperature", () => {
  const items = statsItems({
    at: 0,
    cpu: 23.4,
    memTotal: 1000,
    memAvailable: 388,
    temp: 54.3,
    disks: [{ ...mainDisk(1, 1), mount: '/mnt/data', main: false }, mainDisk(72.4, 27.6)],
  });
  assert.deepEqual(
    items.map((i) => i.text),
    ['CPU 23 %', 'Mem 61 %', '54 °C', 'Disco 72 %'],
  );
});

test('a disk above 90 % is high, and one at 90 % as shown is not', () => {
  assert.equal(statsItems({ at: 0, disks: [mainDisk(95, 5)] })[0].high, true);
  assert.equal(statsItems({ at: 0, disks: [mainDisk(90.4, 9.6)] })[0].high, false);
});

test('without a main disk the line has no disk', () => {
  assert.deepEqual(statsItems({ at: 0, disks: [{ ...mainDisk(1, 1), main: false }] }), []);
  assert.deepEqual(statsItems({ at: 0, disks: [] }), []);
});

test("a disk's row in the detail reads the used space over the total and its use", () => {
  assert.equal(diskText({ mount: '/', total: 78.2 * GiB, used: 45 * GiB, avail: 28.8 * GiB, main: true }), '45,0 GB usados de 78,2 GB · 61 %');
});

// ---- The values the owner chose to show

const full: MachineStats = {
  at: 7,
  cpu: 23,
  memTotal: 16 * GiB,
  memAvailable: 6 * GiB,
  temp: 54,
  cores: 8,
  topCpu: [{ name: 'node', cpu: 13 }],
  topMem: [{ name: 'postgres', bytes: GiB }],
  disks: [{ mount: '/', total: 100 * GiB, used: 60 * GiB, avail: 35 * GiB, main: true }],
};

test('with every value shown, a reading keeps all its fields', () => {
  assert.deepEqual(visibleStats(full, ALL_STATS_SHOWN), full);
});

test('the CPU hidden takes its use, its processes and the cores with it', () => {
  const { cpu, topCpu, cores, ...rest } = full;
  assert.deepEqual(visibleStats(full, { ...ALL_STATS_SHOWN, cpu: false }), rest);
});

test('the memory hidden takes its total, its available memory and its processes with it', () => {
  const { memTotal, memAvailable, topMem, ...rest } = full;
  assert.deepEqual(visibleStats(full, { ...ALL_STATS_SHOWN, mem: false }), rest);
});

test('the temperature hidden takes only the temperature', () => {
  const { temp, ...rest } = full;
  assert.deepEqual(visibleStats(full, { ...ALL_STATS_SHOWN, temp: false }), rest);
});

test('the disk hidden takes the disks', () => {
  const { disks, ...rest } = full;
  assert.deepEqual(visibleStats(full, { ...ALL_STATS_SHOWN, disk: false }), rest);
});

// ---- The hub's reading: parsing the script's output and diffing two samples

const lines = (...l: string[]) => l.join('\n') + '\n';

const linux1 = lines(
  'O\tLinux',
  'N\t8',
  'C\t1000\t10000',
  `M\t${16 * GiB}\t${6 * GiB}`,
  'T\t54.3',
  'T\t48.0',
  'P\t1\t500\t1000000\tsystemd',
  'P\t42\t2000\t2000000000\tnode',
  'P\t77\t300\t500000\tWeb Content (x)',
);
const linux2 = lines(
  'O\tLinux',
  'N\t8',
  'C\t1200\t10800',
  `M\t${16 * GiB}\t${6 * GiB}`,
  'T\t55.0',
  'P\t1\t500\t1000000\tsystemd',
  'P\t42\t2100\t2100000000\tnode',
  'P\t77\t310\t500000\tWeb Content (x)',
  'P\t99\t50\t3000000\tbash',
);

test('a Linux output parses into its values and processes', () => {
  const s = parseStats(linux1, 1000);
  assert.equal(s.at, 1000);
  assert.equal(s.os, 'Linux');
  assert.equal(s.cores, 8);
  assert.deepEqual(s.cpuTicks, { busy: 1000, total: 10000 });
  assert.equal(s.memTotal, 16 * GiB);
  assert.equal(s.memAvailable, 6 * GiB);
  assert.equal(s.temp, 54.3);
  assert.deepEqual(s.procs[2], { pid: 77, name: 'Web Content (x)', cpu: 300, rss: 500000 });
});

test('the first reading has no CPU use, for the machine or its processes', () => {
  const st = computeStats(null, parseStats(linux1, 1000));
  assert.equal(st.cpu, undefined);
  assert.equal(st.topCpu, undefined);
  assert.equal(st.cores, 8);
  assert.equal(st.temp, 54.3);
  assert.deepEqual(
    st.topMem?.map((p) => p.name),
    ['node', 'systemd', 'Web Content (x)'],
  );
});

test('on Linux the CPU use is the busy share of the ticks since the previous reading, and a process a share of the whole machine', () => {
  const st = computeStats(parseStats(linux1, 1000), parseStats(linux2, 6000));
  assert.equal(st.cpu, 25);
  assert.deepEqual(st.topCpu, [
    { name: 'node', cpu: 12.5 },
    { name: 'Web Content (x)', cpu: 1.25 },
    { name: 'systemd', cpu: 0 },
  ]);
});

test('a new process, or a reused pid whose counter went down, has no CPU use', () => {
  const reused = lines('O\tLinux', 'N\t8', 'C\t1200\t10800', 'P\t42\t10\t1000\tnode', 'P\t77\t400\t1000\tpython3');
  assert.deepEqual(computeStats(parseStats(linux1, 1000), parseStats(reused, 6000)).topCpu, []);
  const fresh = computeStats(parseStats(linux1, 1000), parseStats(linux2, 6000));
  assert.ok(!fresh.topCpu?.some((p) => p.name === 'bash'));
});

test('the top lists hold at most 5 processes, largest first', () => {
  const procs = (k: number) => Array.from({ length: 8 }, (_, i) => `P\t${i + 1}\t${(i + 1) * k}\t${(i + 1) * 1000}\tp${i + 1}`);
  const a = parseStats(lines('O\tLinux', 'N\t8', 'C\t0\t0', ...procs(1)), 0);
  const b = parseStats(lines('O\tLinux', 'N\t8', 'C\t100\t1000', ...procs(2)), 5000);
  const st = computeStats(a, b);
  assert.deepEqual(
    st.topCpu?.map((p) => p.name),
    ['p8', 'p7', 'p6', 'p5', 'p4'],
  );
  assert.deepEqual(
    st.topMem?.map((p) => [p.name, p.bytes]),
    [['p8', 8000], ['p7', 7000], ['p6', 6000], ['p5', 5000], ['p4', 4000]],
  );
});

const mac1 = lines(
  'O\tDarwin',
  'N\t4',
  `M\t${16 * GiB}\t${8 * GiB}`,
  'J\t{"temp":{"cpu_temp_avg":47.6,"gpu_temp_avg":40}}',
  'P\t1\t0:01.50\t1024000\t/sbin/launchd',
  'P\t300\t12:03.25\t2048000\t/Applications/Foo Bar.app/Contents/MacOS/Foo Bar',
  'P\t301\t1-02:03:04.00\t4096\tbash',
);

test('a macOS output reads ps times, the macmon temperature and the executable names', () => {
  const s = parseStats(mac1, 0);
  assert.equal(s.os, 'Darwin');
  assert.equal(s.temp, 47.6);
  assert.equal(s.cpuTicks, undefined);
  assert.deepEqual(
    s.procs.map((p) => [p.name, p.cpu]),
    [['launchd', 1.5], ['Foo Bar', 723.25], ['bash', 93784]],
  );
});

test('on macOS a process share is its CPU time over the elapsed time of every core, and the machine the sum of its processes', () => {
  const mac2 = mac1.replace('0:01.50', '0:02.00').replace('12:03.25', '12:07.25');
  const st = computeStats(parseStats(mac1, 0), parseStats(mac2, 2000));
  assert.deepEqual(st.topCpu?.slice(0, 2), [
    { name: 'Foo Bar', cpu: 50 },
    { name: 'launchd', cpu: 6.25 },
  ]);
  assert.equal(st.cpu, 56.25);
});

test('on macOS the machine and each process are capped at 100 %', () => {
  const mac2 = mac1.replace('12:03.25', '12:23.25');
  const st = computeStats(parseStats(mac1, 0), parseStats(mac2, 2000));
  assert.equal(st.cpu, 100);
  assert.equal(st.topCpu?.[0].cpu, 100);
});

test('a missing line leaves only its value out', () => {
  const s = computeStats(null, parseStats(lines('O\tLinux', 'N\t2', 'P\t1\t5\t100\tinit'), 0));
  assert.equal(s.cores, 2);
  assert.equal(s.memTotal, undefined);
  assert.equal(s.memAvailable, undefined);
  assert.equal(s.temp, undefined);
  assert.equal(s.topMem?.length, 1);
});

test('a bad macmon line or a temperature outside 1–150 °C gives no temperature', () => {
  assert.equal(parseStats(lines('O\tDarwin', 'J\t{"temp":'), 0).temp, undefined);
  assert.equal(parseStats(lines('O\tDarwin', 'J\t{"temp":{"cpu_temp_avg":"hot"}}'), 0).temp, undefined);
  assert.equal(parseStats(lines('O\tLinux', 'T\t200'), 0).temp, undefined);
  assert.equal(parseStats(lines('O\tLinux', 'T\t0'), 0).temp, undefined);
  assert.equal(parseStats(lines('O\tLinux', 'T\t0', 'T\t61.5'), 0).temp, 61.5);
});

// ---- The disks: df's lines, and which of them the hub keeps

const KiB = 1024;
const disk = (mount: string, total: number, used: number, avail: number, main = false) => ({ mount, total: total * KiB, used: used * KiB, avail: avail * KiB, main });

test("on Linux the disks are / and each device-backed filesystem once, loops and memory filesystems left out", () => {
  const s = parseStats(
    lines(
      'O\tLinux',
      'D\t/dev/sda2 81987992 47170584 30606720 61% /',
      'D\ttmpfs 5730884 404 5730480 1% /run',
      'D\t/dev/loop3 56832 56832 0 100% /snap/core/123',
      'D\t/dev/sdb1 976762584 125829120 850933464 13% /mnt/data/www',
      'D\t/dev/sdb1 976762584 125829120 850933464 13% /mnt/data',
      'D\t/dev/sdc1 1000 500 500 50% /media/My Disk',
    ),
    0,
  );
  assert.deepEqual(s.disks, [
    disk('/', 81987992, 47170584, 30606720, true),
    disk('/media/My Disk', 1000, 500, 500),
    disk('/mnt/data', 976762584, 125829120, 850933464),
  ]);
});

test('on Linux a root that is not a device (a ZFS dataset) is still the main disk', () => {
  const s = parseStats(lines('O\tLinux', 'D\ttank/containers/dev 104857600 20971520 83886080 20% /', 'D\tnone 492 4 488 1% /dev'), 0);
  assert.deepEqual(s.disks, [disk('/', 104857600, 20971520, 83886080, true)]);
});

test("on macOS the disks are the data volume and those under /Volumes, without APFS's own volumes", () => {
  const s = parseStats(
    lines(
      'O\tDarwin',
      'D\t/dev/disk3s1s1 971350180 10983688 386537524 3% /',
      'D\tdevfs 205 205 0 100% /dev',
      'D\t/dev/disk3s6 971350180 2097172 386537524 1% /System/Volumes/VM',
      'D\t/dev/disk3s2 971350180 6276164 386537524 2% /System/Volumes/Preboot',
      'D\t/dev/disk3s5 971350180 563812532 386537524 60% /System/Volumes/Data',
      'D\tmap auto_home 0 0 0 100% /System/Volumes/Data/home',
      'D\t/dev/disk4s1 488245288 244122644 244122644 50% /Volumes/Backup',
      'D\t/dev/disk3s5 971350180 563812532 386537524 60% /Volumes/.timemachine/abc/2026-12-01-120000.backup',
      'D\t/dev/disk5s1 488245288 1000 244122644 1% /Volumes/com.apple.TimeMachine.localsnapshots/x',
    ),
    0,
  );
  assert.deepEqual(s.disks, [
    disk('/System/Volumes/Data', 971350180, 563812532, 386537524, true),
    disk('/Volumes/Backup', 488245288, 244122644, 244122644),
  ]);
});

test('a Mac without a data volume takes / as its main disk', () => {
  const s = parseStats(lines('O\tDarwin', 'D\t/dev/disk1s1 488245288 244122644 244122644 50% /'), 0);
  assert.deepEqual(s.disks, [disk('/', 488245288, 244122644, 244122644, true)]);
});

test('a df line that does not parse is skipped, and no line leaves no disks', () => {
  assert.equal(parseStats(lines('O\tLinux', 'D\tFilesystem 1024-blocks Used Available Capacity Mounted on'), 0).disks, undefined);
  assert.equal(parseStats(lines('O\tLinux'), 0).disks, undefined);
});

test('the disks are carried from the first reading on', () => {
  const st = computeStats(null, parseStats(lines('O\tLinux', 'D\t/dev/sda2 100 60 35 64% /'), 0));
  assert.deepEqual(st.disks, [disk('/', 100, 60, 35, true)]);
});

// ---- The script itself, run for real with /bin/sh

/** Runs `script` with /bin/sh, `bin` (stub commands) first in PATH. */
function sh(script: string, bin?: string, env: Record<string, string> = {}): Promise<string> {
  const PATH = bin ? `${bin}:${process.env.PATH}` : process.env.PATH;
  return new Promise((resolve, reject) =>
    execFile('/bin/sh', ['-c', script], { env: { PATH, ...env }, timeout: 10_000 }, (err, out) => (err ? reject(err) : resolve(out))),
  );
}

function withDir(fn: (dir: string) => Promise<void>): () => Promise<void> {
  return async () => {
    const dir = mkdtempSync(join(tmpdir(), 'twb-stats-'));
    try {
      await fn(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

/** Writes each file under `dir`, making its folders; a file whose text starts with #! is made executable. */
function tree(dir: string, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    const full = join(dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
    if (text.startsWith('#!')) chmodSync(full, 0o755);
  }
}

test('on this Linux machine the script reads the cores, the memory and the processes', async () => {
  const s = parseStats(await sh(statsScript()), 0);
  assert.equal(s.os, 'Linux');
  assert.ok(s.cores && s.cores > 0);
  assert.ok(s.memTotal && s.memTotal > 0);
  assert.ok(s.memAvailable !== undefined);
  assert.ok(s.procs.length > 0);
  assert.equal(s.disks?.[0]?.mount, '/');
  assert.equal(s.disks?.[0]?.main, true);
});

const fakeProc = {
  'proc/stat': 'cpu  100 5 50 1000 20 3 2 1 7 0\ncpu0 1 2 3 4 5 6 7 8 0 0\n',
  'proc/meminfo': 'MemTotal:       16384 kB\nMemFree:         1000 kB\nMemAvailable:    6144 kB\n',
  'proc/4242/stat': '4242 (Web Content (x)) S 1 4242 4242 0 -1 4194560 100 0 0 0 150 25 0 0 20 0 3 0 100 123456789 300 18446744073709551615 0 0 0 0 0 0 0 0 0 0 0 0 17 3 0 0 0 0 0\n',
};

test(
  'on Linux the script reads /proc and only the CPU hardware monitors',
  withDir(async (root) => {
    tree(root, {
      ...fakeProc,
      'sys/class/hwmon/hwmon0/name': 'nvme\n',
      'sys/class/hwmon/hwmon0/temp1_input': '61000\n',
      'sys/class/hwmon/hwmon1/name': 'k10temp\n',
      'sys/class/hwmon/hwmon1/temp1_input': '54250\n',
      'sys/class/thermal/thermal_zone0/type': 'x86_pkg_temp\n',
      'sys/class/thermal/thermal_zone0/temp': '70000\n',
    });
    const page = Number(await sh('getconf PAGESIZE'));
    const s = parseStats(await sh(statsScript(root)), 0);
    // busy = everything but idle (1000) and iowait (20) of user..steal; guest (7) is inside user.
    assert.deepEqual(s.cpuTicks, { busy: 161, total: 1181 });
    assert.equal(s.memTotal, 16384 * 1024);
    assert.equal(s.memAvailable, 6144 * 1024);
    assert.equal(s.temp, 54.25);
    assert.deepEqual(s.procs, [{ pid: 4242, name: 'Web Content (x)', cpu: 175, rss: 300 * page }]);
  }),
);

test(
  'the script writes its numbers with a decimal point whatever the machine locale (a Spanish one writes «54,250»)',
  withDir(async (root) => {
    tree(root, { ...fakeProc, 'sys/class/hwmon/hwmon1/name': 'k10temp\n', 'sys/class/hwmon/hwmon1/temp1_input': '54250\n' });
    const out = await sh(statsScript(root), undefined, { LANG: 'es_ES.UTF-8', LC_ALL: 'es_ES.UTF-8' });
    assert.equal(parseStats(out, 0).temp, 54.25);
  }),
);

test(
  'on Linux without a CPU hardware monitor the script reads the CPU thermal zone',
  withDir(async (root) => {
    tree(root, {
      ...fakeProc,
      'sys/class/hwmon/hwmon0/name': 'nvme\n',
      'sys/class/hwmon/hwmon0/temp1_input': '61000\n',
      'sys/class/thermal/thermal_zone0/type': 'acpitz\n',
      'sys/class/thermal/thermal_zone0/temp': '30000\n',
      'sys/class/thermal/thermal_zone1/type': 'x86_pkg_temp\n',
      'sys/class/thermal/thermal_zone1/temp': '47000\n',
    });
    assert.equal(parseStats(await sh(statsScript(root)), 0).temp, 47);
  }),
);

test(
  'on Linux with no CPU sensor at all the script gives no temperature and everything else',
  withDir(async (root) => {
    tree(root, fakeProc);
    const s = parseStats(await sh(statsScript(root)), 0);
    assert.equal(s.temp, undefined);
    assert.equal(s.procs.length, 1);
    assert.equal(s.memTotal, 16384 * 1024);
  }),
);

const macStubs = {
  'bin/uname': '#!/bin/sh\necho Darwin\n',
  'bin/sysctl': '#!/bin/sh\ncase "$2" in hw.ncpu) echo 10;; hw.memsize) echo 17179869184;; esac\n',
  'bin/vm_stat':
    '#!/bin/sh\ncat <<EOF\nMach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:                              100000.\nPages active:                            300000.\nPages inactive:                          150000.\nPages speculative:                        50000.\nPages throttled:                              0.\nEOF\n',
  'bin/ps':
    '#!/bin/sh\ncat <<EOF\n    1   0:12.34  20480 /sbin/launchd\n  612 123:01.50 1048576 /Applications/Foo Bar.app/Contents/MacOS/Foo Bar\nEOF\n',
  'bin/df': '#!/bin/sh\ncat <<EOF\nFilesystem    1024-blocks      Used Available Capacity  Mounted on\n/dev/disk3s5    971350180 563812532 386537524    60%    /System/Volumes/Data\nEOF\n',
};

test(
  'on macOS the script reads sysctl, vm_stat, ps and macmon',
  withDir(async (dir) => {
    tree(dir, { ...macStubs, 'bin/macmon': '#!/bin/sh\n[ "$1" = pipe ] && echo \'{"temp":{"cpu_temp_avg":47.6}}\'\n' });
    const out = await sh(statsScript(), join(dir, 'bin'));
    assert.deepEqual(out.trim().split('\n'), [
      'O\tDarwin',
      'N\t10',
      `M\t17179869184\t${(100000 + 150000 + 50000) * 16384}`,
      'J\t{"temp":{"cpu_temp_avg":47.6}}',
      'P\t1\t0:12.34\t20971520\t/sbin/launchd',
      'P\t612\t123:01.50\t1073741824\t/Applications/Foo Bar.app/Contents/MacOS/Foo Bar',
      'D\t/dev/disk3s5    971350180 563812532 386537524    60%    /System/Volumes/Data',
    ]);
  }),
);

test(
  'on macOS without macmon the script prints no temperature and still succeeds',
  withDir(async (dir) => {
    tree(dir, macStubs);
    const out = await sh(statsScript(), join(dir, 'bin'));
    assert.ok(!out.includes('\nJ\t'));
    assert.ok(out.includes('\nN\t10\n'));
  }),
);

/** A fake df that logs its arguments to `<dir>/calls` and prints a Linux table, or fails. */
function fakeDf(dir: string, fail = false): Record<string, string> {
  const out = fail
    ? 'echo "df: /mnt/x: Permission denied" >&2; exit 1'
    : "printf 'Filesystem     1024-blocks     Used Available Capacity Mounted on\\n/dev/sda2 100 60 35 64%% /\\n/dev/sdb1 200 20 180 10%% /mnt/My Data\\n'";
  return { 'bin/df': `#!/bin/sh\necho "df $*" >> '${dir}/calls'\n${out}\n` };
}

/** A fake timeout that logs its arguments to `<dir>/calls` and runs the command. */
const fakeTimeout = (dir: string) => ({ 'bin/timeout': `#!/bin/sh\necho "timeout $*" >> '${dir}/calls'\nshift\nexec "$@"\n` });

const calls = (dir: string) => (existsSync(join(dir, 'calls')) ? readFileSync(join(dir, 'calls'), 'utf8').trim().split('\n') : []);
const dLines = (out: string) => out.split('\n').filter((l) => l.startsWith('D\t'));

test(
  "on Linux the script prints df's rows of local filesystems, through a 2 s timeout",
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...fakeDf(dir), ...fakeTimeout(dir) });
    const out = await sh(statsScript(dir), join(dir, 'bin'));
    assert.deepEqual(calls(dir), ['timeout 2 df -P -k -l', 'df -P -k -l']);
    assert.deepEqual(dLines(out), ['D\t/dev/sda2 100 60 35 64% /', 'D\t/dev/sdb1 200 20 180 10% /mnt/My Data']);
  }),
);

test(
  'on Linux without timeout the script runs df directly',
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...fakeDf(dir) });
    // A PATH with only what the script needs, so that the machine's own timeout is not found.
    for (const cmd of ['uname', 'getconf', 'awk', 'cat']) {
      const found = ['/usr/bin', '/bin'].map((d) => join(d, cmd)).find((f) => existsSync(f));
      if (found) symlinkSync(found, join(dir, 'bin', cmd));
    }
    const out = await sh(statsScript(dir), undefined, { PATH: join(dir, 'bin') });
    assert.deepEqual(calls(dir), ['df -P -k -l']);
    assert.equal(dLines(out).length, 2);
  }),
);

test(
  'on macOS the script runs df on local filesystems without a timeout',
  withDir(async (dir) => {
    tree(dir, { ...macStubs, ...fakeDf(dir), ...fakeTimeout(dir) });
    const out = await sh(statsScript(), join(dir, 'bin'));
    assert.deepEqual(calls(dir), ['df -P -k -l']);
    assert.equal(dLines(out).length, 2);
  }),
);

test(
  'a failing df leaves every other line of the reading',
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...fakeDf(dir, true) });
    const s = parseStats(await sh(statsScript(dir), join(dir, 'bin')), 0);
    assert.equal(s.disks, undefined);
    assert.equal(s.memTotal, 16384 * 1024);
    assert.equal(s.procs.length, 1);
  }),
);

// ---- The script holds only what the visible values need

const tags = (out: string) => [...new Set(out.split('\n').filter(Boolean).map((l) => l.split('\t')[0]))];
const linuxSensor = { 'sys/class/hwmon/hwmon1/name': 'k10temp\n', 'sys/class/hwmon/hwmon1/temp1_input': '54250\n' };
const loggedMacmon = (dir: string) => ({ 'bin/macmon': `#!/bin/sh\necho "macmon $*" >> '${dir}/calls'\necho '{"temp":{"cpu_temp_avg":47.6}}'\n` });

test(
  'with every value shown, the Linux script prints every tag',
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...linuxSensor, ...fakeDf(dir) });
    assert.deepEqual(tags(await sh(statsScript(dir, ALL_STATS_SHOWN), join(dir, 'bin'))), ['O', 'N', 'C', 'M', 'T', 'P', 'D']);
  }),
);

test(
  'with the disk hidden, the script never runs df, on Linux or macOS',
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...macStubs, ...fakeDf(dir) });
    const show = { ...ALL_STATS_SHOWN, disk: false };
    const mac = await sh(statsScript('', show), join(dir, 'bin'));
    assert.ok(!tags(mac).includes('D'));
    rmSync(join(dir, 'bin/uname'));
    const linux = await sh(statsScript(dir, show), join(dir, 'bin'));
    assert.ok(!tags(linux).includes('D'));
    assert.deepEqual(calls(dir), []);
  }),
);

test(
  'with the temperature hidden, the script reads no sensor and never runs macmon',
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...linuxSensor });
    const show = { ...ALL_STATS_SHOWN, temp: false };
    assert.ok(!tags(await sh(statsScript(dir, show))).includes('T'));
    tree(dir, { ...macStubs, ...loggedMacmon(dir) });
    assert.ok(!tags(await sh(statsScript('', show), join(dir, 'bin'))).includes('J'));
    assert.deepEqual(calls(dir), []);
  }),
);

test(
  'with the memory hidden, the script prints no memory, on Linux or macOS',
  withDir(async (dir) => {
    tree(dir, fakeProc);
    const show = { ...ALL_STATS_SHOWN, mem: false };
    assert.deepEqual(tags(await sh(statsScript(dir, show))).filter((t) => t !== 'D' && t !== 'T'), ['O', 'N', 'C', 'P']);
    tree(dir, macStubs);
    assert.ok(!tags(await sh(statsScript('', show), join(dir, 'bin'))).includes('M'));
  }),
);

test(
  'with the CPU hidden, the script prints neither the cores nor the CPU ticks',
  withDir(async (dir) => {
    tree(dir, fakeProc);
    const show = { ...ALL_STATS_SHOWN, cpu: false };
    assert.deepEqual(tags(await sh(statsScript(dir, show))).filter((t) => t !== 'D' && t !== 'T'), ['O', 'M', 'P']);
    tree(dir, macStubs);
    assert.ok(!tags(await sh(statsScript('', show), join(dir, 'bin'))).includes('N'));
  }),
);

test(
  'with the CPU and the memory hidden, the script lists no process',
  withDir(async (dir) => {
    tree(dir, { ...fakeProc, ...linuxSensor });
    const show = { cpu: false, mem: false, temp: true, disk: false };
    assert.deepEqual(tags(await sh(statsScript(dir, show))), ['O', 'T']);
    tree(dir, { ...macStubs, ...loggedMacmon(dir) });
    assert.deepEqual(tags(await sh(statsScript('', show), join(dir, 'bin'))), ['O', 'J']);
  }),
);

// ---- The reader: when a machine is read, and what it reports

/**
 * A host whose readings the test answers one by one: each `shell` call waits in `calls`
 * until the test resolves or rejects it.
 */
function statsHost() {
  const emitter = new EventEmitter();
  const calls: { script: string; timeout?: number; resolve: (out: string) => void; reject: (err: Error) => void }[] = [];
  const host = {
    on: (event: 'change', fn: (info: HostInfo) => void) => emitter.on(event, fn),
    exec: {
      shell: (script: string, timeout?: number) => new Promise<string>((resolve, reject) => calls.push({ script, timeout, resolve, reject })),
    },
  };
  const status = (s: HostInfo['status']) => emitter.emit('change', { id: 'h', name: 'h', status: s, sessions: [] } satisfies HostInfo);
  return { host, calls, status };
}

/** Lets the promises of a resolved reading run. */
const flush = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
};

function withClock(fn: () => Promise<void>): () => Promise<void> {
  return async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
    try {
      await fn();
    } finally {
      mock.timers.reset();
    }
  };
}

test(
  'a machine is read when it connects, again a second later, then every 5 seconds, each reading with a 4 s limit',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    const reports: (MachineStats | null)[] = [];
    new MachineStatsReader(host, (s) => reports.push(s));
    status('connecting');
    await flush();
    assert.equal(calls.length, 0);
    status('ok');
    await flush();
    assert.equal(calls.length, 1);
    calls[0].resolve(linux1);
    await flush();
    assert.equal(reports.length, 1);
    assert.equal(reports[0]?.cpu, undefined);
    assert.equal(reports[0]?.cores, 8);
    mock.timers.tick(999);
    await flush();
    assert.equal(calls.length, 1);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 2);
    calls[1].resolve(linux2);
    await flush();
    assert.equal(reports[1]?.cpu, 25);
    mock.timers.tick(4_999);
    await flush();
    assert.equal(calls.length, 2);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 3);
    assert.deepEqual(
      calls.map((c) => c.timeout),
      [STATS_TIMEOUT_MS, STATS_TIMEOUT_MS, STATS_TIMEOUT_MS],
    );
  }),
);

test(
  'a reading still running is never overlapped, whatever the machine does meanwhile',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    new MachineStatsReader(host, () => {});
    status('ok');
    status('ok');
    await flush();
    mock.timers.tick(60_000);
    status('ok');
    await flush();
    assert.equal(calls.length, 1);
  }),
);

test(
  'a failed reading keeps the last one, and after 30 s without success the load is no longer shown',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    const reports: (MachineStats | null)[] = [];
    new MachineStatsReader(host, (s) => reports.push(s));
    status('ok');
    await flush();
    calls[0].resolve(linux1);
    await flush();
    // The follow-up at 1 s, then one every 5 s: 6, 11, 16, 21, 26 s still inside the 30 s.
    for (const wait of [1_000, 5_000, 5_000, 5_000, 5_000, 5_000]) {
      mock.timers.tick(wait);
      await flush();
      calls.at(-1)!.reject(new Error('timeout'));
      await flush();
    }
    assert.equal(reports.length, 1);
    mock.timers.tick(5_000);
    await flush();
    calls.at(-1)!.reject(new Error('timeout'));
    await flush();
    assert.deepEqual(reports.slice(1), [null]);
    // It keeps trying, and says null only once.
    mock.timers.tick(5_000);
    await flush();
    assert.equal(calls.length, 9);
    calls.at(-1)!.reject(new Error('timeout'));
    await flush();
    assert.equal(reports.length, 2);
  }),
);

test(
  'a machine that disconnects is no longer read nor shown, and reconnected it starts over',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    const reports: (MachineStats | null)[] = [];
    new MachineStatsReader(host, (s) => reports.push(s));
    status('ok');
    await flush();
    calls[0].resolve(linux1);
    await flush();
    status('error');
    await flush();
    assert.deepEqual(reports.slice(1), [null]);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 1);
    status('ok');
    await flush();
    assert.equal(calls.length, 2);
    calls[1].resolve(linux2);
    await flush();
    // A new start: the sample from before the disconnection is not compared with.
    assert.equal(reports[2]?.cpu, undefined);
  }),
);

test(
  'a reading that ends after the machine disconnected is dropped',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    const reports: (MachineStats | null)[] = [];
    new MachineStatsReader(host, (s) => reports.push(s));
    status('ok');
    await flush();
    status('error');
    calls[0].resolve(linux1);
    await flush();
    assert.deepEqual(reports, []);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 1);
  }),
);

test(
  'a machine that reconnects while a reading of before is running is read as soon as that one ends',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    const reports: (MachineStats | null)[] = [];
    new MachineStatsReader(host, (s) => reports.push(s));
    status('ok');
    await flush();
    status('error');
    status('ok');
    await flush();
    assert.equal(calls.length, 1);
    calls[0].resolve(linux1);
    await flush();
    assert.equal(calls.length, 2);
    assert.deepEqual(reports, []);
    calls[1].resolve(linux1);
    await flush();
    assert.equal(reports.length, 1);
  }),
);

test(
  'a stopped reader reads nothing more and reports nothing more',
  withClock(async () => {
    const { host, calls, status } = statsHost();
    const reports: (MachineStats | null)[] = [];
    const reader = new MachineStatsReader(host, (s) => reports.push(s));
    status('ok');
    await flush();
    calls[0].resolve(linux1);
    await flush();
    mock.timers.tick(1_000);
    await flush();
    reader.stop();
    calls[1].resolve(linux2);
    await flush();
    mock.timers.tick(60_000);
    status('ok');
    await flush();
    assert.equal(calls.length, 2);
    assert.equal(reports.length, 1);
  }),
);

/** A reader of a fresh fake host, with what it reported. */
function reader() {
  const { host, calls, status } = statsHost();
  const reports: (MachineStats | null)[] = [];
  const r = new MachineStatsReader(host, (s) => reports.push(s));
  return { r, calls, status, reports };
}

type Calls = ReturnType<typeof statsHost>['calls'];
type Status = ReturnType<typeof statsHost>['status'];

/** Connects the machine and answers its first reading and the follow-up 1 s later. */
async function twoReadings(calls: Calls, status: Status) {
  status('ok');
  await flush();
  calls[0].resolve(linux1);
  await flush();
  mock.timers.tick(1_000);
  await flush();
  calls[1].resolve(linux2);
  await flush();
}

test(
  'at a 30 s interval, the reading after the follow-up comes 30 s later',
  withClock(async () => {
    const { r, calls, status } = reader();
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 30_000 });
    await twoReadings(calls, status);
    mock.timers.tick(29_999);
    await flush();
    assert.equal(calls.length, 2);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 3);
  }),
);

test(
  'with every value hidden, a machine that connects is not read',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    r.configure({ show: NO_STATS_SHOWN, intervalMs: 5_000 });
    status('ok');
    await flush();
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 0);
    assert.deepEqual(reports, []);
  }),
);

test(
  'with the last value hidden, the load is reported gone once and the waiting reading never runs',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    await twoReadings(calls, status);
    r.configure({ show: NO_STATS_SHOWN, intervalMs: 5_000 });
    assert.equal(reports.length, 3);
    assert.equal(reports[2], null);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 2);
    assert.equal(reports.length, 3);
  }),
);

test(
  'with the last value hidden while a reading runs, that reading is dropped and none follows',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    status('ok');
    await flush();
    calls[0].resolve(linux1);
    await flush();
    mock.timers.tick(1_000);
    await flush();
    assert.equal(calls.length, 2);
    r.configure({ show: NO_STATS_SHOWN, intervalMs: 5_000 });
    calls[1].resolve(linux2);
    await flush();
    assert.deepEqual(reports.slice(1), [null]);
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 2);
  }),
);

test(
  'with a value shown again and the machine connected, it is read at once and again 1 s later',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    r.configure({ show: NO_STATS_SHOWN, intervalMs: 5_000 });
    status('ok');
    await flush();
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 5_000 });
    await flush();
    assert.equal(calls.length, 1);
    calls[0].resolve(linux1);
    await flush();
    mock.timers.tick(1_000);
    await flush();
    assert.equal(calls.length, 2);
    calls[1].resolve(linux2);
    await flush();
    assert.equal(reports[1]?.cpu, 25);
  }),
);

test(
  'with a value shown again and the machine disconnected, nothing is read',
  withClock(async () => {
    const { r, calls, status } = reader();
    r.configure({ show: NO_STATS_SHOWN, intervalMs: 5_000 });
    status('ok');
    status('error');
    await flush();
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 5_000 });
    mock.timers.tick(60_000);
    await flush();
    assert.equal(calls.length, 0);
  }),
);

test(
  'from 60 s to 2 s, a reading that ended 10 s ago is followed by one at once, then every 2 s',
  withClock(async () => {
    const { r, calls, status } = reader();
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 60_000 });
    await twoReadings(calls, status);
    mock.timers.tick(10_000);
    await flush();
    assert.equal(calls.length, 2);
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 2_000 });
    mock.timers.tick(0);
    await flush();
    assert.equal(calls.length, 3);
    calls[2].resolve(linux2);
    await flush();
    mock.timers.tick(1_999);
    await flush();
    assert.equal(calls.length, 3);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 4);
  }),
);

test(
  'from 5 s to 30 s, a reading that ended 1 s ago is followed by one 29 s later',
  withClock(async () => {
    const { r, calls, status } = reader();
    await twoReadings(calls, status);
    mock.timers.tick(1_000);
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 30_000 });
    mock.timers.tick(28_999);
    await flush();
    assert.equal(calls.length, 2);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 3);
  }),
);

test(
  'a new interval while a reading runs applies to the reading after it',
  withClock(async () => {
    const { r, calls, status } = reader();
    await twoReadings(calls, status);
    mock.timers.tick(5_000);
    await flush();
    assert.equal(calls.length, 3);
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 30_000 });
    calls[2].resolve(linux2);
    await flush();
    mock.timers.tick(29_999);
    await flush();
    assert.equal(calls.length, 3);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 4);
  }),
);

test(
  'a new interval leaves the follow-up 1 s after the first reading as it is',
  withClock(async () => {
    const { r, calls, status } = reader();
    status('ok');
    await flush();
    calls[0].resolve(linux1);
    await flush();
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 30_000 });
    mock.timers.tick(1_000);
    await flush();
    assert.equal(calls.length, 2);
    calls[1].resolve(linux2);
    await flush();
    mock.timers.tick(29_999);
    await flush();
    assert.equal(calls.length, 2);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 3);
  }),
);

test(
  'at a 60 s interval, one failed reading keeps the load, and it goes after two intervals without success',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 60_000 });
    await twoReadings(calls, status);
    mock.timers.tick(60_000);
    await flush();
    calls[2].reject(new Error('timeout'));
    await flush();
    assert.equal(reports.length, 2);
    mock.timers.tick(60_000);
    await flush();
    calls[3].reject(new Error('timeout'));
    await flush();
    assert.deepEqual(reports.slice(2), [null]);
  }),
);

test(
  'the same settings again change nothing',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    await twoReadings(calls, status);
    mock.timers.tick(2_000);
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 5_000 });
    await flush();
    mock.timers.tick(2_999);
    await flush();
    assert.equal(calls.length, 2);
    assert.equal(reports.length, 2);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 3);
  }),
);

test(
  'a reading never carries a hidden value, even the CPU a Mac computes from its processes',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    r.configure({ show: { ...ALL_STATS_SHOWN, cpu: false }, intervalMs: 5_000 });
    status('ok');
    await flush();
    calls[0].resolve(mac1);
    await flush();
    mock.timers.tick(1_000);
    await flush();
    calls[1].resolve(mac1.replace('12:03.25', '12:07.25'));
    await flush();
    assert.equal(reports.length, 2);
    for (const st of reports) {
      assert.equal(st?.cpu, undefined);
      assert.equal(st?.topCpu, undefined);
      assert.equal(st?.cores, undefined);
      assert.ok(st?.topMem?.length);
    }
  }),
);

test(
  'another value shown while the CPU shows is read at once with the CPU use, and needs no follow-up',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    r.configure({ show: { ...ALL_STATS_SHOWN, disk: false }, intervalMs: 30_000 });
    await twoReadings(calls, status);
    mock.timers.tick(5_000);
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 30_000 });
    await flush();
    assert.equal(calls.length, 3);
    assert.ok(calls[2].script.includes('df -P -k -l'));
    calls[2].resolve(
      linux2.replace('C\t1200\t10800', 'C\t1500\t11600') + 'D\t/dev/sda2 81987992 47170584 30606720 61% /\n',
    );
    await flush();
    const last = reports.at(-1);
    assert.equal(last?.cpu, 37.5);
    assert.equal(last?.disks?.length, 1);
    assert.ok(!reports.includes(null));
    mock.timers.tick(1_000);
    await flush();
    assert.equal(calls.length, 3);
  }),
);

test(
  'the CPU shown again has no sample to compare with: it is read at once and again 1 s later, which brings its use',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    r.configure({ show: { ...ALL_STATS_SHOWN, cpu: false }, intervalMs: 30_000 });
    await twoReadings(calls, status);
    mock.timers.tick(5_000);
    r.configure({ show: ALL_STATS_SHOWN, intervalMs: 30_000 });
    await flush();
    assert.equal(calls.length, 3);
    calls[2].resolve(linux1);
    await flush();
    assert.equal(reports.at(-1)?.cpu, undefined);
    mock.timers.tick(1_000);
    await flush();
    assert.equal(calls.length, 4);
    calls[3].resolve(linux2);
    await flush();
    assert.equal(reports.at(-1)?.cpu, 25);
    assert.ok(!reports.includes(null));
  }),
);

test(
  'a value hidden keeps the waiting reading at its time, and that reading leaves its command out',
  withClock(async () => {
    const { r, calls, status, reports } = reader();
    await twoReadings(calls, status);
    assert.ok(calls[1].script.includes('df -P -k -l'));
    mock.timers.tick(2_000);
    r.configure({ show: { ...ALL_STATS_SHOWN, disk: false }, intervalMs: 5_000 });
    await flush();
    mock.timers.tick(2_999);
    await flush();
    assert.equal(calls.length, 2);
    mock.timers.tick(1);
    await flush();
    assert.equal(calls.length, 3);
    assert.ok(!calls[2].script.includes('df -P -k -l'));
    assert.ok(!reports.includes(null));
  }),
);
