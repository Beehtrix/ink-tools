/**
 * Test Mode (#768): a pass reads and writes only the test project, each mode keeps its own state and
 * links, a switch during a pass applies to the next one, and Fill, Clear and Forget Sync State stay
 * inside the mode they are pressed in.
 */
import type {CapabilityStatus} from '@ink-tools/sn-adapter';
import {ok} from '@ink-tools/sn-adapter/official';
import {defaultSettings, setModule, setProvider, setTestMode, type BridgeSettings} from '@ink-tools/sync-core/settings';
import {credentialText, TEST_FILL_TASKS, TEST_OBJECT_NAME, TODOIST_REQUESTS_PER_15_MINUTES} from '@ink-tools/sync-core';
import {TODOIST_CLIENT} from '@ink-tools/sync-core/todoistSignIn';
import {lastSyncLine} from '../src/TestMode';
import {shownTime} from '../src/statusText';
import {memoryFiles} from '../../../packages/plugin-files/testing/durableFiles';
import {fakeTodoist} from '../../../packages/sync-core/testing/todoist';
import {createDeviceStores} from '../src/deviceStores';
import {createSyncRunner, type SyncDevice} from '../src/sync';
import {CACHE_FILE_PREFIX, STATE_FILE_PREFIX, syncStateFiles} from '../src/syncState';
import {provider, TASKS} from '../testing/contentRows';

const NOW = new Date(2026, 11, 9, 18, 0).getTime();
const DIR = '/private/bridge';
const ON: CapabilityStatus[] = (['calendar', 'todo', 'digest'] as const).map(capability => ({
  capability,
  available: true,
  canWrite: true,
  problems: [],
  kinds: [],
}));
const stateFile = (mode: string) => `${DIR}/${STATE_FILE_PREFIX}${mode}.json`;

/** One tablet, one Todoist account with the person's task and the test project, one private folder. */
function world({testProject = true, secret = 'token', wrap = (f: SyncDevice['fetch']) => f} = {}) {
  let settings: BridgeSettings = setProvider(setModule(defaultSettings(), 'todo', true), 'todoist', true);
  const disk = memoryFiles();
  const todoist = fakeTodoist({
    projects: [{id: 'inbox', name: 'Inbox', inbox_project: true}, ...(testProject ? [{id: 'tp', name: TEST_OBJECT_NAME}] : [])],
    items: [{id: 't1', content: 'Buy milk'}, ...(testProject ? [{id: 't2', content: 'Test task 1', project_id: 'tp'}] : [])],
  });
  const table = provider();
  const lines: string[] = [];
  const stores = createDeviceStores(table.rows, () => NOW);
  const device: SyncDevice = {
    loadSettings: async () => ({ok: true, value: settings}),
    saveSettings: async next => {
      settings = next;
      return {ok: true};
    },
    secrets: {read: async p => (p === 'todoist' ? secret : null), remove: async () => {}, write: async () => {}},
    stores,
    probe: async capabilities => ON.filter(status => capabilities.includes(status.capability)),
    fetch: wrap(todoist.fetch),
    now: () => NOW,
    log: line => lines.push(line),
    syncState: syncStateFiles(disk.port, async () => ok(DIR)),
  };
  const runner = createSyncRunner(device);
  const titles = () => table.tables[TASKS].filter(r => !r.deleted).map(r => String(r.title)).sort();
  const switchTo = (on: boolean) => {
    settings = setTestMode(settings, on);
  };
  return {disk, todoist, runner, lines, titles, switchTo, stores, settings: () => settings};
}

test('with Test Mode on, a pass reads and writes only the test project', async () => {
  const w = world();
  await w.stores.tasks.create({title: 'Call the bank', detail: '', due: null, completed: false});
  w.switchTo(true);
  const done = await w.runner.syncNow();
  expect(done.runs.todo?.errors).toEqual([]);
  expect(w.titles()).toEqual(['Call the bank', 'Test task 1']);
  // The person's tablet task went nowhere, and their Todoist task never reached the tablet.
  expect(w.todoist.log.commands).toEqual([]);
  expect(w.lines).toContainEqual(expect.stringMatching(/Test Mode: only the Todoist project and the calendars named «teste ink-tools»/));
  expect([...w.disk.files.keys()]).toContain(stateFile('test'));
  expect([...w.disk.files.keys()]).not.toContain(stateFile('normal'));
});

test('outside Test Mode a task made on the tablet is always sent, with no switch on', async () => {
  const w = world();
  await w.stores.tasks.create({title: 'Call the bank', detail: '', due: null, completed: false});
  await w.runner.syncNow();
  expect(w.todoist.open().map(i => i.content)).toContain('Call the bank');
});

test('switching modes keeps each mode its state and links: back in the normal mode, its file is as it was', async () => {
  const w = world();
  await w.runner.syncNow();
  const normal = w.disk.files.get(stateFile('normal'));
  expect(normal).toBeDefined();
  w.switchTo(true);
  await w.runner.syncNow();
  expect(w.disk.files.get(stateFile('normal'))).toBe(normal);
  const test = w.disk.files.get(stateFile('test'));
  w.switchTo(false);
  const back = await w.runner.syncNow();
  expect(back.runs.todo?.errors).toEqual([]);
  expect(back.runs.todo?.counts).toEqual({added: 0, changed: 0, removed: 0});
  expect(w.disk.files.get(stateFile('test'))).toBe(test);
  // No task was made twice on either side.
  expect(w.todoist.log.commands.filter(c => c.type === 'item_add')).toEqual([]);
  expect(w.titles()).toEqual(['Buy milk', 'Test task 1']);
});

test('a switch during a pass applies to the next pass; the running one finishes in its own mode', async () => {
  const w = world();
  let release!: () => void;
  const held = new Promise<void>(resolve => (release = resolve));
  const fetch = w.todoist.fetch;
  let first = true;
  const slow: typeof fetch = async (url, init) => {
    if (first) {
      first = false;
      await held;
    }
    return fetch(url, init);
  };
  const runner = createSyncRunner({...deviceOf(w), fetch: slow});
  const running = runner.syncNow();
  await Promise.resolve();
  w.switchTo(true);
  release();
  const done = await running;
  expect(done.lastPass?.mode).toBe('normal');
  expect(w.titles()).toContain('Buy milk');
  const next = await runner.syncNow();
  expect(next.lastPass?.mode).toBe('test');
});

test('with no test project in Todoist, a Test Mode pass writes nothing and says how to make it', async () => {
  const w = world({testProject: false});
  w.switchTo(true);
  const done = await w.runner.syncNow();
  expect(done.runs.todo?.errors.join()).toMatch(/the test project «teste ink-tools» is not in Todoist; Fill Test Project makes it/);
  expect(w.titles()).toEqual([]);
  expect(w.todoist.log.commands).toEqual([]);
});

test('Fill makes the project when it is missing and adds the set number of tasks; the next pass brings them', async () => {
  const w = world({testProject: false});
  w.switchTo(true);
  const filled = await w.runner.testProject('fill');
  expect(filled).toEqual({done: TEST_FILL_TASKS, errors: []});
  expect([...w.todoist.projects.values()].map(p => p.name)).toContain(TEST_OBJECT_NAME);
  await w.runner.syncNow();
  expect(w.titles()).toHaveLength(TEST_FILL_TASKS);
  expect(w.titles()).not.toContain('Buy milk');
});

test('Fill with an OAuth sign-in sends its access token, never the stored sign-in text (#768, #770)', async () => {
  const signIn = credentialText({
    clientId: TODOIST_CLIENT.clientId,
    accessToken: 'synthetic-access',
    refreshToken: 'synthetic-refresh',
    expiresAt: NOW + 60 * 60 * 1000,
    scope: ['data:read_write', 'data:delete'],
    account: 'synthetic-grant',
  });
  const sent: string[] = [];
  const w = world({
    testProject: false,
    secret: signIn,
    wrap: fetch => (url, init) => {
      sent.push(String((init?.headers as Record<string, string> | undefined)?.Authorization));
      return fetch(url, init);
    },
  });
  w.switchTo(true);
  expect(await w.runner.testProject('fill')).toEqual({done: TEST_FILL_TASKS, errors: []});
  expect(sent.length).toBeGreaterThan(0);
  expect(new Set(sent)).toEqual(new Set(['Bearer synthetic-access']));
});

test('Clear removes only the test project tasks, and Fill and Clear refuse outside Test Mode', async () => {
  const w = world();
  await expect(w.runner.testProject('clear')).rejects.toThrow('Test Mode is off');
  w.switchTo(true);
  expect(await w.runner.testProject('clear')).toEqual({done: 1, errors: []});
  expect(w.todoist.open().map(i => i.content)).toEqual(['Buy milk']);
});

test('Forget Sync State removes only the current mode files; the next pass reads in full and makes no copies', async () => {
  const w = world();
  w.switchTo(true);
  await w.runner.syncNow();
  w.switchTo(false);
  await w.runner.syncNow();
  const normal = w.disk.files.get(stateFile('normal'));
  w.switchTo(true);
  expect(await w.runner.forgetState()).toBe('test');
  expect(w.disk.files.has(stateFile('test'))).toBe(false);
  expect(w.disk.files.has(`${DIR}/${CACHE_FILE_PREFIX}test.json`)).toBe(false);
  expect(w.disk.files.get(stateFile('normal'))).toBe(normal);
  const reads = w.todoist.log.reads.length;
  const again = await w.runner.syncNow();
  expect(again.runs.todo?.errors).toEqual([]);
  expect(w.todoist.log.reads[reads]).toBe('*');
  expect(w.titles()).toEqual(['Buy milk', 'Test task 1']);
  expect(w.todoist.log.commands.filter(c => c.type === 'item_add')).toEqual([]);
});

test('Last Sync counts the Todoist requests and the time of the pass', async () => {
  const w = world();
  w.switchTo(true);
  const done = await w.runner.syncNow();
  expect(done.lastPass).toMatchObject({mode: 'test', ms: 0});
  expect(done.lastPass!.todoistRequests).toBeGreaterThan(0);
  expect(done.lastPass!.runs.map(r => r.module)).toEqual(['todo']);
});

test('Last Sync reads as one sentence, with the limit from services.json', () => {
  expect(lastSyncLine(undefined)).toBe('No sync since Account Sync started.');
  const run = (module: 'todo' | 'calendar', added: number, errors: string[]) => ({module, at: NOW, counts: {added, changed: 1, removed: 0}, errors, warnings: []});
  const runs = [run('todo', 3, []), run('calendar', 1, ['x'])];
  expect(lastSyncLine({mode: 'test', ms: 4200, todoistRequests: 6, runs}, NOW)).toBe(
    `Test Mode, ${shownTime(NOW, NOW)}: 4 added, 2 changed, 0 removed, 1 failed. It took 4.2 s and used 6 of the ${TODOIST_REQUESTS_PER_15_MINUTES} Todoist requests allowed per 15 minutes.`,
  );
  // After Test Mode is turned off, the line still names the mode its pass ran in.
  expect(lastSyncLine({mode: 'normal', ms: 4200, todoistRequests: 6, runs}, NOW)).toMatch(/^Your own accounts, /);
  // A pass with no module on synced nothing.
  expect(lastSyncLine({mode: 'normal', ms: 3, todoistRequests: 0, runs: []}, NOW)).toBe('No sync since Account Sync started.');
});

test('Test Mode removes no Calendar row, and says why', async () => {
  const w = world();
  w.switchTo(true);
  const removed = await w.runner.removeWritten('calendar');
  expect(removed).toEqual({removed: 0, errors: ['Test Mode is on: turn it off to remove the Calendar rows']});
});

/** The same device the world's runner has, for a runner with one part changed. */
function deviceOf(w: ReturnType<typeof world>): SyncDevice {
  return {
    loadSettings: async () => ({ok: true, value: w.settings()}),
    secrets: {read: async p => (p === 'todoist' ? 'token' : null), remove: async () => {}, write: async () => {}},
    stores: w.stores,
    probe: async capabilities => ON.filter(status => capabilities.includes(status.capability)),
    fetch: w.todoist.fetch,
    now: () => NOW,
    log: () => {},
    syncState: syncStateFiles(w.disk.port, async () => ok(DIR)),
  };
}
