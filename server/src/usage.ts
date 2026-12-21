import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GeminiBuckets, RateLimits, UsageSample } from '../../shared/types.js';

/** Long enough for the weekly forecast, which looks at the last 6 hours. */
const KEEP_SECONDS = 7 * 3600;

/**
 * Recent readings of Claude's usage limits, so the app can tell how fast they are
 * being used up. Kept in dataDir: the hub restarts on every deploy.
 */
export class UsageHistory {
  private readonly file: string;
  private samples: UsageSample[] = [];

  constructor(dataDir: string) {
    this.file = join(dataDir, 'usage.json');
    try {
      if (existsSync(this.file)) this.samples = JSON.parse(readFileSync(this.file, 'utf8'));
    } catch {
      /* unreadable: start over */
    }
  }

  get list(): UsageSample[] {
    return this.samples;
  }

  /** A reading from any host's statusline; false if it is not newer than the last of its account or changes nothing. */
  add(l: RateLimits): boolean {
    return this.push({ account: l.account, t: l.updatedAt, five: l.fiveHour.pct, fiveReset: l.fiveHour.resetsAt, seven: l.sevenDay.pct, sevenReset: l.sevenDay.resetsAt });
  }

  /**
   * A reading of a Gemini account's quota (`account`: `agy:<email>`, never the key of a Claude account of the
   * same email), `t` in epoch seconds. The sample carries the four buckets and, for the forecast that works on
   * Claude's 5-hour and weekly limits unchanged, the Gemini 5-hour and weekly ones as `five` and `seven`.
   * False if it is not newer than the last of the account or changes nothing.
   */
  addGemini(account: string, buckets: GeminiBuckets, t: number): boolean {
    return this.push({ account, t, five: buckets.g5?.used ?? 0, fiveReset: buckets.g5?.reset ?? 0, seven: buckets.gw?.used ?? 0, sevenReset: buckets.gw?.reset ?? 0, buckets });
  }

  private push(s: UsageSample): boolean {
    const last = this.samples.filter((x) => x.account === s.account).pop();
    if (last && s.t <= last.t) return false;
    if (last && s.five === last.five && s.seven === last.seven && s.fiveReset === last.fiveReset && s.sevenReset === last.sevenReset && JSON.stringify(s.buckets) === JSON.stringify(last.buckets)) return false;
    this.samples = [...this.samples.filter((x) => x.t > s.t - KEEP_SECONDS), s];
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.samples));
    renameSync(tmp, this.file);
    return true;
  }
}
