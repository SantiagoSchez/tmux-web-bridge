/**
 * Starts `launch` and answers once it has told `onTyped` that its line is typed, or has ended without
 * typing one, so that whoever launches in turn opens one window at a time and waits for no agent to
 * start. A launch goes on by itself once typed: `after` then runs when it ends, and what it throws
 * is only logged, under `label`. Before that, what it throws is the caller's.
 */
export function untilTyped(launch: (onTyped: () => void) => Promise<unknown>, label: string, after?: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    let typed = false;
    launch(() => {
      typed = true;
      resolve();
    }).then(
      () => (typed ? after?.() : resolve()),
      (err: Error) => (typed ? console.warn(`${label}: ${err.message}`) : reject(err)),
    );
  });
}
