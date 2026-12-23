import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dragAxis, sideReports, takeColumns, type WheelGesture, type WheelMove, wheelStep } from '../../shared/side-scroll.js';

test('a drag has no direction until the finger has moved 10px', () => {
  assert.equal(dragAxis(0, 0), null);
  assert.equal(dragAxis(9, 0), null);
  assert.equal(dragAxis(0, -9), null);
  assert.equal(dragAxis(-9, 9), null);
});

test('from 10px a drag takes the direction the finger has moved more in, either way', () => {
  assert.equal(dragAxis(10, 0), 'x');
  assert.equal(dragAxis(-10, 3), 'x');
  assert.equal(dragAxis(-30, 29), 'x');
  assert.equal(dragAxis(0, 10), 'y');
  assert.equal(dragAxis(4, -12), 'y');
});

test('a drag as much sideways as up and down scrolls up and down, as before', () => {
  assert.equal(dragAxis(10, 10), 'y');
  assert.equal(dragAxis(-12, 12), 'y');
});

test('a distance splits into whole columns, both ways, and the pixels left over', () => {
  assert.deepEqual(takeColumns(20, 8), { columns: 2, rest: 4 });
  assert.deepEqual(takeColumns(-20, 8), { columns: -2, rest: -4 });
  assert.deepEqual(takeColumns(7, 8), { columns: 0, rest: 7 });
  assert.deepEqual(takeColumns(-7, 8), { columns: 0, rest: -7 });
  assert.deepEqual(takeColumns(16, 8), { columns: 2, rest: 0 });
});

test('many small moves add up to the columns of the whole distance', () => {
  for (const step of [3, -3]) {
    let rest = 0;
    let columns = 0;
    for (let i = 0; i < 40; i++) {
      const taken = takeColumns(rest + step, 8);
      rest = taken.rest;
      columns += taken.columns;
    }
    assert.equal(columns, step * 5); // 40 moves of 3px are 120px, 15 columns of 8px
    assert.equal(rest, 0);
  }
});

test('pins the SGR reports of the sideways wheel: 67 to the right, at the 1-based cell', () => {
  assert.equal(sideReports(1, 0, 0), '\x1b[<67;1;1M');
});

test('pins the SGR reports of the sideways wheel: 66 to the left, one per column', () => {
  assert.equal(sideReports(-3, 9, 4), '\x1b[<66;10;5M\x1b[<66;10;5M\x1b[<66;10;5M');
});

test('no column sends no report', () => {
  assert.equal(sideReports(0, 9, 4), '');
});

const size = { column: 8, line: 17, page: 400 };
const still = { deltaX: 0, deltaY: 0, shiftKey: false, deltaMode: 0 };
type Event = Partial<WheelMove>;

/** Feeds wheel events to `wheelStep`, 16ms after the one before unless they say when. */
function play(events: Event[], from: WheelGesture | null = null, sizes = size) {
  let gesture = from;
  let time = from?.at ?? 1000;
  const steps = events.map((event) => {
    time = event.timeStamp ?? time + 16;
    const step = wheelStep(gesture, { ...still, ...event, timeStamp: time }, sizes);
    gesture = step.gesture;
    return step;
  });
  return {
    steps,
    gesture,
    time,
    columns: steps.reduce((sum, step) => sum + step.columns, 0),
    /** Which events are kept from xterm. */
    sideways: steps.map((step) => step.sideways),
  };
}

const times = (count: number, event: Event): Event[] => Array.from({ length: count }, () => event);

/** A slow gesture as a trackpad sends it: whole pixels, `px` a time along one axis and drifting `degrees` into the other. */
function slow(px: number, degrees: number): { along: number; drift: number }[] {
  const slope = Math.tan((degrees * Math.PI) / 180);
  return Array.from({ length: 100 / Math.abs(px) }, (_, i) => ({
    along: px,
    drift: Math.round((i + 1) * Math.abs(px) * slope) - Math.round(i * Math.abs(px) * slope),
  }));
}

test('a slow sideways gesture that drifts gives the columns of the whole gesture, and xterm sees none of it once its direction is known', () => {
  for (const px of [1, 2, -1, -2]) {
    for (const degrees of [10, 30]) {
      const got = play(slow(px, degrees).map((e) => ({ deltaX: e.along, deltaY: e.drift })));
      const known = got.steps.findIndex((step) => step.gesture.axis !== null);
      const what = `${px}px at ${degrees} degrees`;
      assert.equal(got.columns, Math.sign(px) * 12, what); // 100px are 12 columns of 8px, and 4px of the next
      assert.equal(known, 10 / Math.abs(px) - 1, what); // known from the tenth pixel
      assert.ok(got.sideways.slice(known).every((kept) => kept), what);
    }
  }
});

test('a slow gesture up or down that drifts to the side gives no column, and every event of it goes to xterm', () => {
  for (const px of [1, 2, -1, -2]) {
    for (const degrees of [10, 30]) {
      const got = play(slow(px, degrees).map((e) => ({ deltaX: e.drift, deltaY: e.along })));
      const what = `${px}px at ${degrees} degrees`;
      assert.equal(got.columns, 0, what);
      assert.ok(got.sideways.every((kept) => !kept), what);
    }
  }
});

test('before the direction is known, only an event that moves more sideways is kept from xterm', () => {
  assert.deepEqual(play([{ deltaX: 3, deltaY: 1 }]).sideways, [true]);
  assert.deepEqual(play([{ deltaX: -3, deltaY: 1 }]).sideways, [true]);
  assert.deepEqual(play([{ deltaX: 1, deltaY: 3 }]).sideways, [false]);
  assert.deepEqual(play([{ deltaX: 2, deltaY: -2 }]).sideways, [false]);
});

test('a gesture keeps the direction it took, whatever its later events do', () => {
  const sideways = play([{ deltaX: 40 }, { deltaY: 200 }, { deltaX: 8, deltaY: 30 }]);
  assert.deepEqual(sideways.steps.map((step) => step.columns), [5, 0, 1]);
  assert.deepEqual(sideways.sideways, [true, true, true]);
  const vertical = play([{ deltaY: 40 }, { deltaX: 200 }, { deltaX: 30, deltaY: 8 }]);
  assert.equal(vertical.columns, 0);
  assert.deepEqual(vertical.sideways, [false, false, false]);
});

test('a sideways gesture back and forth returns to where it started', () => {
  const right = play(times(25, { deltaX: 4 }));
  const left = play(times(25, { deltaX: -4 }), right.gesture);
  assert.equal(right.columns, 12);
  assert.equal(left.columns, -12);
  assert.equal(left.gesture?.rest, 0);
});

test('events less than 150ms apart are one gesture, however long it lasts', () => {
  const down = play([{ deltaY: 40 }]);
  const soon = play([{ deltaX: 40, timeStamp: down.time + 149 }], down.gesture);
  assert.equal(soon.columns, 0);
  const later = play([{ deltaX: 40, timeStamp: soon.time + 149 }], soon.gesture);
  assert.equal(later.columns, 0);
  assert.deepEqual(later.sideways, [false]);
});

test('a pause of 150ms starts another gesture, with its own direction and nothing left over', () => {
  const down = play([{ deltaY: 40 }]);
  const after = play([{ deltaX: 40, timeStamp: down.time + 150 }], down.gesture);
  assert.equal(after.columns, 5);
  assert.deepEqual(after.sideways, [true]);
  const first = play([{ deltaX: 12 }]);
  const second = play([{ deltaX: 12, timeStamp: first.time + 150 }], first.gesture);
  assert.equal(second.columns, 1); // the 4px left of the first would make it 2
});

test('pressing or releasing Shift starts another gesture', () => {
  const down = play([{ deltaY: 40 }]);
  const held = play([{ deltaX: 100, shiftKey: true }], down.gesture); // Chrome turns the wheel into deltaX
  assert.equal(held.columns, 12);
  assert.deepEqual(held.sideways, [true]);
  const released = play([{ deltaY: 100 }], held.gesture);
  assert.equal(released.columns, 0);
  assert.deepEqual(released.sideways, [false]);
});

test('a notch of a mouse wheel with Shift scrolls sideways, whether it comes in deltaY (Firefox) or in deltaX (Chrome)', () => {
  for (const notch of [{ deltaY: 100 }, { deltaX: 100 }]) {
    const got = play([{ ...notch, shiftKey: true }]);
    assert.equal(got.columns, 12);
    assert.deepEqual(got.sideways, [true]);
  }
  assert.equal(play([{ deltaY: -100, shiftKey: true }]).columns, -12);
  assert.equal(play([{ deltaX: -100, shiftKey: true }]).columns, -12);
});

test('with Shift a trackpad that moves mostly up and down scrolls sideways that distance, whatever deltaX it drifts', () => {
  assert.equal(play([{ deltaX: 2, deltaY: 40, shiftKey: true }]).columns, 5);
});

test('with Shift every event is kept from xterm, those too short to tell the direction included', () => {
  const got = play(times(50, { deltaY: 2, shiftKey: true }));
  assert.equal(got.columns, 12);
  assert.ok(got.sideways.every((kept) => kept));
});

test('a wheel in lines counts a row each, and one in pages the width of the terminal', () => {
  assert.equal(play([{ deltaX: 3, deltaMode: 1 }]).columns, 6); // 51px
  assert.equal(play([{ deltaY: -3, shiftKey: true, deltaMode: 1 }]).columns, -6);
  assert.equal(play([{ deltaX: -1, deltaMode: 2 }]).columns, -50); // 400px
});

test('the one-line events a vertical finger drag dispatches reach xterm, whatever the row height', () => {
  for (const line of [8, 9.5, 17, 40]) {
    const events = [1, 1, -1, -1, -1].map((deltaY) => ({ deltaY, deltaMode: 1 }));
    const got = play(events, null, { ...size, line });
    assert.equal(got.columns, 0);
    assert.deepEqual(got.sideways, [false, false, false, false, false], `rows of ${line}px`);
  }
});
