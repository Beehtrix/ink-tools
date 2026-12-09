/** The pass tracker: when the view redraws, the timing line and where a pass failed (#675). */
import type {SyncStep} from '@ink-tools/sync-core';
import {ListFull} from '@ink-tools/sync-core';
import {createPassTracker, lastErrorOf, PROGRESS_REDRAW_MS, watched} from '../src/progress';

const step = (done: number, total?: number): SyncStep => ({module: 'calendar', action: 'write', provider: 'google', done, total});

test('the view redraws on a new step, at the last item, and otherwise at most once a second', () => {
  let clock = 0;
  const shown: number[] = [];
  const tracker = createPassTracker(() => clock, s => shown.push(s.done));
  tracker.sink(step(0, 40));
  for (let done = 1; done <= 40; done++) {
    clock += 100;
    tracker.sink(step(done, 40));
  }
  // 0 for the new step, every tenth item a second apart, and 40 at the end.
  expect(shown).toEqual([0, 10, 20, 30, 40]);
  expect(clock).toBe(40 * 100);
  expect(PROGRESS_REDRAW_MS).toBe(1000);
});

test('a failure is kept at the step that ran, and a sync method stays sync', async () => {
  const tracker = createPassTracker(() => 7, () => {});
  const target = watched(
    {take: () => ['note'], read: async () => Promise.reject(new Error('HTTP 503'))},
    tracker,
  );
  expect(target.take()).toEqual(['note']);
  tracker.sink(step(0, 1));
  await expect(target.read()).rejects.toThrow('HTTP 503');
  expect(tracker.failures()).toEqual([{at: 7, place: {module: 'calendar', action: 'write', provider: 'google'}}]);
});

test('a full project is kept as the reason of the failed call, and reaches the last error (#676)', async () => {
  const tracker = createPassTracker(() => 7, () => {});
  const target = watched({create: async () => Promise.reject(new ListFull('the project holds the most tasks Todoist allows'))}, tracker);
  tracker.sink({module: 'todo', action: 'send', provider: 'todoist', done: 0, total: 1});
  await expect(target.create()).rejects.toThrow('the project holds');
  const place = {module: 'todo', action: 'send', provider: 'todoist'};
  expect(tracker.failures()).toEqual([{at: 7, place, reason: 'listFull'}]);
  expect(lastErrorOf(tracker.failures(), [{module: 'todo', at: 7, errors: ['create on service l1: full']}])).toEqual({at: 7, module: 'todo', place, reason: 'listFull'});
});

test('a run error no call threw names the module alone; a clean pass has no last error', () => {
  const runs = [{module: 'todo' as const, at: 5, errors: []}, {module: 'calendar' as const, at: 6, errors: ['no default calendar']}];
  expect(lastErrorOf([], runs)).toEqual({at: 6, module: 'calendar'});
  expect(lastErrorOf([], [runs[0]])).toBeUndefined();
});
