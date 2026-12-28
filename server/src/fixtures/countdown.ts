// The sentence Claude Code puts over the question of a permission it will refuse by itself, composed
// onto a captured one: no capture holds it, since its time is drawn again each second.

/** `text` in rows of `width` columns at most, broken at its blanks as Claude Code wraps a row of its box. */
function wrapped(text: string, width: number): string[] {
  const rows: string[] = [];
  for (const word of text.split(' ')) {
    const row = rows.at(-1);
    if (row !== undefined && row.length + 1 + word.length < width) rows[rows.length - 1] = `${row} ${word}`;
    else rows.push(word);
  }
  return rows;
}

/** `screen` with that sentence and `time` left over its question, in a pane of `width` columns. */
export function countingDown(screen: string, time: string, width = 120): string {
  const sentence = `⚠ Claude Code will automatically block this request in ${time}, to avoid holding up an unattended session`;
  const rows = wrapped(sentence, width - 1).map((row) => ` ${row}`);
  const asked = /^.*Do you want to proceed\?/m;
  if (!asked.test(screen)) throw new Error('the screen asks no permission');
  return screen.replace(asked, (question) => `${rows.join('\n')}\n\n${question}`);
}

/** A question's screen with the row Claude Code adds under its box while it counts to going on by itself. */
export const autoContinuing = (screen: string, seconds: number) => `${screen.replace(/\n+$/, '')}\n${' '.repeat(40)}auto-continue in ${seconds}s · any key to stay\n`;
