import {
  FOREGROUND_PATH,
  FOREGROUND_POLL_MS,
  FOREGROUND_REASONS,
  inFront,
  parseForeground,
  readForeground,
  watchForeground,
  type ForegroundState,
} from '../src/official/foreground';
import {REGISTRY} from '../src/registry.generated';

const TODO = 'com.example.todo';
const on = (app?: {package: string; activity: string}) =>
  JSON.stringify({v: 1, state: 'on', ...(app ?? {}), at: 1000});

describe('the foreground file (#771)', () => {
  test('lives in the shared folder under the registry name', () => {
    expect(FOREGROUND_PATH).toBe(`${REGISTRY.storageSharedFolder.folder}/${REGISTRY.storageSharedFolder.foregroundFile}`);
  });

  test('an app in front is available with its package and activity', () => {
    expect(parseForeground(on({package: TODO, activity: `${TODO}.TaskActivity`}))).toEqual({
      status: 'available',
      app: {package: TODO, activity: `${TODO}.TaskActivity`},
      at: 1000,
    });
  });

  test('a service just started is available with no app yet', () => {
    expect(parseForeground(on())).toEqual({status: 'available', app: null, at: 1000});
  });

  test('no file, a service off and a broken file are not available, never an empty available', () => {
    expect(parseForeground(null)).toEqual({status: 'not-available', reason: FOREGROUND_REASONS.missing});
    expect(parseForeground(JSON.stringify({v: 1, state: 'off', at: 5}))).toEqual({status: 'not-available', reason: FOREGROUND_REASONS.off});
    for (const broken of ['{', '[]', 'null', JSON.stringify({v: 2, state: 'on', at: 1}), JSON.stringify({v: 1, state: 'x', at: 1}),
      JSON.stringify({v: 1, state: 'on', package: 'a b', activity: 'X', at: 1}), JSON.stringify({v: 1, state: 'on', package: TODO, at: 1})]) {
      const state = parseForeground(broken);
      expect(state.status).toBe('not-available');
    }
  });

  test('a read that throws, such as a missing permission, is not available with its reason', async () => {
    const state = await readForeground(async () => {
      throw new Error('has no READ permission');
    });
    expect(state).toEqual({status: 'not-available', reason: `${FOREGROUND_REASONS.unreadable}: has no READ permission`});
  });

  test('inFront is false without Helper', () => {
    expect(inFront({status: 'not-available', reason: 'x'}, TODO)).toBe(false);
    expect(inFront({status: 'available', app: null, at: 1}, TODO)).toBe(false);
    expect(inFront({status: 'available', app: {package: TODO, activity: 'A'}, at: 1}, TODO)).toBe(true);
  });
});

describe('watchForeground', () => {
  function setup(first: string | null) {
    let file = first;
    const changes: [ForegroundState, ForegroundState | null][] = [];
    const timers = {setInterval: jest.fn(() => 3), clearInterval: jest.fn()};
    const watch = watchForeground({read: async () => file, onChange: (next, previous) => changes.push([next, previous]), timers});
    return {watch, changes, timers, write: (text: string | null) => (file = text)};
  }

  test('reads at once and every poll on the timers it is given, and stops them', async () => {
    const {watch, timers, changes} = setup(null);
    await watch.check();
    expect(timers.setInterval).toHaveBeenCalledWith(expect.any(Function), FOREGROUND_POLL_MS);
    expect(changes).toEqual([[{status: 'not-available', reason: FOREGROUND_REASONS.missing}, null]]);
    watch.stop();
    expect(timers.clearInterval).toHaveBeenCalledWith(3);
  });

  test('reports one change when To-Do comes in front and one when it leaves', async () => {
    const {watch, changes, write} = setup(on());
    await watch.check();
    write(on({package: TODO, activity: 'TaskActivity'}));
    await watch.check();
    await watch.check();
    write(on({package: 'com.example.note', activity: 'PagesActivity'}));
    await watch.check();
    expect(changes.map(([next]) => inFront(next, TODO))).toEqual([false, true, false]);
  });

  test('without Helper, To-Do is never in front, so a plugin keeps its slower default', async () => {
    const {watch, changes} = setup(null);
    await watch.check();
    await watch.check();
    expect(changes).toHaveLength(1);
    expect(changes.some(([next]) => inFront(next, TODO))).toBe(false);
  });
});
