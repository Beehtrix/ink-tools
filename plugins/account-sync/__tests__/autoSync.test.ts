/**
 * The automatic pass's pace (#764): the background interval, and the open interval while the
 * tablet's To-Do app is open, with fake timers and a fake foreground signal.
 */
import {DEFAULT_TODO_INTERVALS, defaultSettings, setModule, setTodoIntervals} from '@ink-tools/sync-core';
import {Cadence, startAutoSync, SyncRunner} from '../src/sync';
import {todoCadence} from '../src/service';

jest.mock('@ink-tools/sn-adapter/official', () => ({getPluginDirPath: jest.fn()}));

const MINUTE = 60_000;

/** A clock of native-like interval timers: `advance` fires each due timer in time order. */
function fakeTimers() {
  let now = 0;
  let next = 1;
  const live = new Map<number, {fn: () => void; ms: number; due: number}>();
  return {
    live,
    setInterval: jest.fn((fn: () => void, ms: number) => {
      live.set(next, {fn, ms, due: now + ms});
      return next++;
    }),
    clearInterval: jest.fn((h: unknown) => {
      live.delete(h as number);
    }),
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...live.values()].filter(t => t.due <= end).sort((a, b) => a.due - b.due)[0];
        if (!due) break;
        now = due.due;
        due.due += due.ms;
        due.fn();
      }
      now = end;
    },
  };
}

function runner() {
  const syncNow = jest.fn(() => new Promise<never>(() => {}));
  const r: SyncRunner = {syncNow, snapshot: jest.fn(), subscribe: jest.fn(), removeWritten: jest.fn()};
  return {r, syncNow};
}

const flush = () => new Promise(resolve => setImmediate(resolve));
const cadence = (todoOn = true, intervals = DEFAULT_TODO_INTERVALS) => async (): Promise<Cadence> => ({intervals, todoOn});

test('the load pass at start, then one pass every 5 minutes in the background', async () => {
  const {r, syncNow} = runner();
  const timers = fakeTimers();
  startAutoSync(r, timers, cadence());
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(1);
  expect(syncNow).toHaveBeenLastCalledWith({load: true});
  timers.advance(5 * MINUTE - 1);
  expect(syncNow).toHaveBeenCalledTimes(1);
  timers.advance(1);
  expect(syncNow).toHaveBeenCalledTimes(2);
  expect(syncNow).toHaveBeenLastCalledWith();
  timers.advance(10 * MINUTE);
  expect(syncNow).toHaveBeenCalledTimes(4);
});

test('the To-Do opening runs a pass at once, then one every 20 s; closing goes back to 5 minutes', async () => {
  const {r, syncNow} = runner();
  const timers = fakeTimers();
  const auto = startAutoSync(r, timers, cadence());
  await flush();
  auto.foreground(true);
  expect(syncNow).toHaveBeenCalledTimes(2);
  await flush();
  timers.advance(60_000);
  expect(syncNow).toHaveBeenCalledTimes(5);
  auto.foreground(false);
  await flush();
  timers.advance(5 * MINUTE - 1);
  expect(syncNow).toHaveBeenCalledTimes(5);
  timers.advance(1);
  expect(syncNow).toHaveBeenCalledTimes(6);
});

test('repeated signals keep one timer and start no second pass', async () => {
  const {r, syncNow} = runner();
  const timers = fakeTimers();
  const auto = startAutoSync(r, timers, cadence());
  await flush();
  auto.foreground(true);
  auto.foreground(true);
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(2);
  expect(timers.live.size).toBe(1);
  auto.foreground(false);
  auto.foreground(false);
  await flush();
  expect(timers.live.size).toBe(1);
});

test('with the To-Do module off, the open app changes nothing', async () => {
  const {r, syncNow} = runner();
  const timers = fakeTimers();
  const auto = startAutoSync(r, timers, cadence(false));
  await flush();
  auto.foreground(true);
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(1);
  timers.advance(5 * MINUTE - 1);
  expect(syncNow).toHaveBeenCalledTimes(1);
});

test('a changed interval takes effect at the next tick; a failed read keeps the pace', async () => {
  const {r, syncNow} = runner();
  const timers = fakeTimers();
  let read: () => Promise<Cadence> = cadence(true, {backgroundMinutes: 10, openSeconds: 20});
  startAutoSync(r, timers, () => read());
  await flush();
  timers.advance(10 * MINUTE);
  expect(syncNow).toHaveBeenCalledTimes(2);
  read = cadence(true, {backgroundMinutes: 2, openSeconds: 20});
  timers.advance(10 * MINUTE);
  await flush();
  read = async () => {
    throw new Error('the saved settings are unreadable');
  };
  timers.advance(2 * MINUTE);
  await flush();
  timers.advance(2 * MINUTE);
  expect(syncNow).toHaveBeenCalledTimes(5);
  expect(timers.live.size).toBe(1);
});

test('stop clears the timer, and a signal after it starts nothing', async () => {
  const {r, syncNow} = runner();
  const timers = fakeTimers();
  const auto = startAutoSync(r, timers, cadence());
  await flush();
  auto.stop();
  expect(timers.live.size).toBe(0);
  auto.foreground(true);
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(1);
  expect(timers.live.size).toBe(0);
});

test('the pace comes from the saved Settings, and an unreadable file throws', async () => {
  const saved = setTodoIntervals(setModule(defaultSettings(), 'todo', true), {backgroundMinutes: 7, openSeconds: 30});
  await expect(todoCadence(async () => ({ok: true, value: saved}))).resolves.toEqual({
    intervals: {backgroundMinutes: 7, openSeconds: 30},
    todoOn: true,
  });
  await expect(todoCadence(async () => ({ok: true, value: defaultSettings()}))).resolves.toEqual({
    intervals: DEFAULT_TODO_INTERVALS,
    todoOn: false,
  });
  await expect(todoCadence(async () => ({ok: false, code: 'settings', message: 'unreadable'}) as never)).rejects.toThrow('unreadable');
});
