/**
 * Account Sync's binding of sync-core's scheduler (#764): the pace from the saved Settings, a pass's
 * result, the network check and the To-Do app in front, with fake native timers and a fake
 * foreground file. The scheduler's own edges are in sync-core's `scheduler.test.ts`.
 */
import {defaultSettings, setModule, setTodoIntervals} from '@ink-tools/sync-core';
import {
  FOREGROUND_REASONS,
  SYSTEM_APPS,
  watchForeground,
  type ForegroundState,
} from '@ink-tools/sn-adapter/official';
import {deviceOnline, paceOf, passResult, readPace, startAutoSync, todoInFront} from '../src/autoSync';
import type {SyncRunner, SyncSnapshot} from '../src/sync';

jest.mock('@ink-tools/sn-adapter/official', () => ({
  ...jest.requireActual('@ink-tools/sn-adapter/official'),
  getPluginDirPath: jest.fn(),
}));

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const DONE: SyncSnapshot = {running: false, runs: {}, probe: {}};

/** Native-like interval timers on one clock: `advance` fires each due timer in time order. */
function fakeTimers() {
  let now = 0;
  let next = 1;
  const live = new Map<number, {fn: () => void; ms: number; due: number}>();
  return {
    live,
    now: () => now,
    setInterval: (fn: () => void, ms: number) => {
      live.set(next, {fn, ms, due: now + ms});
      return next++;
    },
    clearInterval: (h: unknown) => {
      live.delete(h as number);
    },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...live.values()].filter(t => t.due <= end).sort((a, b) => a.due - b.due)[0];
        if (!due) {
          break;
        }
        now = due.due;
        due.due += due.ms;
        due.fn();
      }
      now = end;
    },
  };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setImmediate(resolve));
  }
};

function runner(answer: SyncSnapshot = DONE) {
  const syncNow = jest.fn(async () => answer);
  const r: SyncRunner = {syncNow, snapshot: () => DONE, subscribe: () => () => {}, removeWritten: jest.fn(), testProject: jest.fn(), forgetState: jest.fn(), verify: jest.fn()};
  return {r, syncNow};
}

const TODO_ON = setModule(defaultSettings(), 'todo', true);
const file = (pkg?: string) => JSON.stringify({v: 1, state: 'on', ...(pkg ? {package: pkg, activity: 'TaskActivity'} : {}), at: 1});

test('the pace comes from the saved intervals, the fast one only while the To-Do module is on', async () => {
  expect(paceOf(defaultSettings())).toEqual({backgroundMs: 5 * MINUTE, fastMs: null});
  expect(paceOf(TODO_ON)).toEqual({backgroundMs: 5 * MINUTE, fastMs: 20 * SECOND});
  const saved = setTodoIntervals(TODO_ON, {backgroundMinutes: 7, openSeconds: 30});
  await expect(readPace(async () => ({ok: true, value: saved}))).resolves.toEqual({backgroundMs: 7 * MINUTE, fastMs: 30 * SECOND});
  await expect(readPace(async () => ({ok: false, message: 'unreadable'}))).rejects.toThrow('unreadable');
});

test('a pass that did not start or ended with an error is failed', () => {
  expect(passResult(DONE)).toBe('ok');
  expect(passResult({...DONE, problem: 'the saved settings are unreadable'})).toBe('failed');
  expect(passResult({...DONE, lastError: {at: 1, module: 'todo'}})).toBe('failed');
});

test('the network check reads BridgeFiles; a build without it throws, which the scheduler counts as online', async () => {
  const files = {readText: jest.fn(), writeText: jest.fn()};
  await expect(deviceOnline({...files, networkState: async () => ({online: false, metered: false})})).resolves.toBe(false);
  await expect(deviceOnline({...files, networkState: async () => ({online: true, metered: true})})).resolves.toBe(true);
  await expect(deviceOnline(files)).rejects.toThrow('networkState');
});

test('only the To-Do app in front reads as in front; without Helper it never does', () => {
  const available = (pkg: string): ForegroundState => ({status: 'available', app: {package: pkg, activity: 'A'}, at: 1});
  expect(todoInFront(available(SYSTEM_APPS.todo))).toBe(true);
  expect(todoInFront(available('com.example.notes'))).toBe(false);
  expect(todoInFront({status: 'not-available', reason: FOREGROUND_REASONS.missing})).toBe(false);
});

/** The automatic sync as `index.js` wires it, over a foreground file the test writes. */
async function wired(foreground: string | null, settings = TODO_ON) {
  const timers = fakeTimers();
  const {r, syncNow} = runner();
  const auto = startAutoSync({runner: r, timers, pace: async () => paceOf(settings), now: timers.now, log: () => {}});
  let text = foreground;
  const watch = watchForeground({read: async () => text, timers, onChange: next => auto.foreground(todoInFront(next))});
  await flush();
  return {timers, syncNow, auto, watch, write: (next: string | null) => (text = next)};
}

test('the load pass at start; without Helper, one pass every 5 minutes only', async () => {
  const {timers, syncNow, watch} = await wired(null);
  expect(syncNow).toHaveBeenCalledTimes(1);
  expect(syncNow).toHaveBeenLastCalledWith({load: true});
  for (let i = 0; i < 6; i++) {
    timers.advance(MINUTE);
    await flush();
  }
  expect(syncNow).toHaveBeenCalledTimes(2);
  expect(syncNow).toHaveBeenLastCalledWith(undefined);
  watch.stop();
});

test('the To-Do app coming in front starts a pass within 2 s, then one every 20 s until it leaves', async () => {
  const {timers, syncNow, watch, write} = await wired(file('com.example.launcher'));
  write(file(SYSTEM_APPS.todo));
  timers.advance(2 * SECOND);
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(2);
  for (let i = 0; i < 3; i++) {
    timers.advance(20 * SECOND);
    await flush();
  }
  expect(syncNow).toHaveBeenCalledTimes(5);
  write(file('com.example.launcher'));
  timers.advance(2 * SECOND);
  await flush();
  timers.advance(MINUTE);
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(5);
  watch.stop();
});

test('with the To-Do module off, the To-Do app in front changes nothing', async () => {
  const {timers, syncNow, watch} = await wired(file(SYSTEM_APPS.todo), defaultSettings());
  timers.advance(4 * MINUTE);
  await flush();
  expect(syncNow).toHaveBeenCalledTimes(1);
  watch.stop();
});
