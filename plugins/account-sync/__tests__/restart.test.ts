/**
 * Account Sync after a restart (#765): a plugin update restarts PluginHost, and the next pass must
 * make no task again on either side and read Todoist only for what changed. On 2026-12-09 a pass
 * after an update made duplicates in a real Todoist Inbox, as the links and the cache were memory only.
 */
import type {CapabilityStatus} from '@ink-tools/sn-adapter';
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {defaultSettings, setModule, setProvider, type BridgeSettings} from '@ink-tools/sync-core/settings';
import {memoryFiles} from '../../../packages/plugin-files/testing/durableFiles';
import {fakeTodoist} from '../../../packages/sync-core/testing/todoist';
import {createDeviceStores} from '../src/deviceStores';
import {createSyncRunner, type SyncDevice} from '../src/sync';
import {freeBridgeStorage} from '../src/storage';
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

function todoSettings(over: Partial<BridgeSettings> = {}): BridgeSettings {
  const s = setProvider(setModule(defaultSettings(), 'todo', true), 'todoist', true);
  return {...s, sendTabletOnly: {...s.sendTabletOnly, todo: true}, ...over};
}

/** One tablet, one Todoist account and one private folder, which every plugin host shares. */
function world(settings = todoSettings()) {
  const disk = memoryFiles();
  const todoist = fakeTodoist({items: [{id: 't1', content: 'Buy milk'}]});
  const table = provider();
  const lines: string[] = [];
  const stores = createDeviceStores(table.rows, () => NOW);
  /** A new plugin host: a new runner over the same tablet, account and files. */
  const host = (over: Partial<SyncDevice> = {}) =>
    createSyncRunner({
      loadSettings: async () => ({ok: true, value: settings}),
      secrets: {read: async p => (p === 'todoist' ? 'token' : null), remove: async () => {}, write: async () => {}},
      stores,
      probe: async capabilities => ON.filter(status => capabilities.includes(status.capability)),
      fetch: todoist.fetch,
      now: () => NOW,
      log: line => lines.push(line),
      syncState: syncStateFiles(disk.port, async () => ok(DIR)),
      ...over,
    });
  const tabletTasks = () => table.tables[TASKS].filter(r => !r.deleted);
  return {disk, todoist, table, stores, host, lines, tabletTasks};
}

test('a pass after a restart makes no task on either side and reads Todoist only for the changes', async () => {
  const w = world();
  await w.stores.tasks.create({title: 'Call the bank', detail: '', due: null, completed: false});

  const first = await w.host().syncNow();
  expect(first.runs.todo?.errors).toEqual([]);
  expect(w.todoist.open().map(i => i.content).sort()).toEqual(['Buy milk', 'Call the bank']);
  expect(w.tabletTasks()).toHaveLength(2);
  expect([...w.disk.files.keys()].sort()).toEqual([`${DIR}/${CACHE_FILE_PREFIX}normal.json`, `${DIR}/${STATE_FILE_PREFIX}normal.json`]);

  // The first pass reads in full once; its list read then asks from the token it got.
  const firstReads = w.todoist.log.reads.length;
  expect(w.todoist.log.reads[0]).toBe('*');

  // A plugin update restarts the host: a new runner over the same files.
  const second = await w.host().syncNow();
  expect(second.runs.todo?.errors).toEqual([]);
  expect(second.runs.todo?.counts).toEqual({added: 0, changed: 0, removed: 0});
  expect(w.todoist.log.commands.filter(c => c.type === 'item_add')).toHaveLength(1);
  expect(w.todoist.open()).toHaveLength(2);
  expect(w.tabletTasks()).toHaveLength(2);
  // The restarted host starts from the saved token, never from `*`.
  const restarted = w.todoist.log.reads.slice(firstReads);
  expect(restarted.length).toBeGreaterThan(0);
  expect(restarted).not.toContain('*');
});

test('a state file that does not read stops the sync with a line, and nothing is written over it', async () => {
  const w = world();
  const path = `${DIR}/${STATE_FILE_PREFIX}normal.json`;
  w.disk.files.set(path, '{"version": 1, "data": {"links": [');
  const snapshot = await w.host().syncNow();
  expect(snapshot.problem).toMatch(/^the saved sync state did not read, so nothing was synced: .*sync-state\.normal\.json does not read: it is not JSON$/);
  expect(snapshot.runs.todo).toBeUndefined();
  expect(w.todoist.log.requests).toEqual([]);
  expect(w.tabletTasks()).toEqual([]);
  expect(w.disk.files.get(path)).toBe('{"version": 1, "data": {"links": [');
});

test('a private folder the host does not name stops the sync, never runs with no links', async () => {
  const w = world();
  const snapshot = await w.host({syncState: syncStateFiles(w.disk.port, async () => fail(-1, 'no plugin folder'))}).syncNow();
  expect(snapshot.problem).toMatch(/the private plugin folder is not known: no plugin folder/);
  expect(w.todoist.log.requests).toEqual([]);
});

test('a cache that does not read is removed and Todoist is read in full; the links stay', async () => {
  const w = world();
  await w.host().syncNow();
  w.disk.files.set(`${DIR}/${CACHE_FILE_PREFIX}normal.json`, 'not json');
  const again = await w.host().syncNow();
  expect(again.problem).toBeUndefined();
  expect(again.runs.todo?.counts).toEqual({added: 0, changed: 0, removed: 0});
  // The removed cache leaves no token, so the restarted host reads in full once.
  expect(w.todoist.log.reads.filter(token => token === '*')).toHaveLength(2);
  expect(w.lines).toContainEqual(expect.stringMatching(/the Todoist cache did not read, so it is read in full/));
  expect(w.disk.files.get(`${DIR}/${CACHE_FILE_PREFIX}normal.json`)).toMatch(/^\{"version":1/);
});

test('Test Mode keeps its own files, so a device round never mixes its links with the person\'s', async () => {
  const w = world(todoSettings({todoistProject: 'Inbox'}));
  await w.host().syncNow();
  expect([...w.disk.files.keys()].sort()).toEqual([`${DIR}/${CACHE_FILE_PREFIX}test.json`, `${DIR}/${STATE_FILE_PREFIX}test.json`]);
});

test('no token is written to a file', async () => {
  const w = world();
  await w.host().syncNow();
  for (const text of w.disk.files.values()) {
    expect(text).not.toContain('token"');
    expect(text).not.toContain('"token');
  }
});

test('Free removes the cache while the host runs, and the next pass reads Todoist in full', async () => {
  const w = world();
  const host = w.host();
  await host.syncNow();
  const cachePath = `${DIR}/${CACHE_FILE_PREFIX}normal.json`;
  const sizes = async (dir: string) =>
    ok([...w.disk.files].filter(([path]) => path.startsWith(`${dir}/`)).map(([path, text]) => ({name: path.slice(dir.length + 1), bytes: text.length})));
  const freed = await freeBridgeStorage(async () => ok(DIR), sizes, async path => ok(await w.disk.port.deleteFile(path)));
  expect(freed.ok && freed.value.freedBytes).toBeGreaterThan(0);
  expect(w.disk.files.has(cachePath)).toBe(false);

  // Todoist changes, so the pass has a new token to write.
  w.todoist.edit({id: 't1', content: 'Buy oat milk'});
  const fullReads = w.todoist.log.reads.filter(token => token === '*').length;
  await host.syncNow();
  expect(w.todoist.log.reads.filter(token => token === '*')).toHaveLength(fullReads + 1);
  expect(w.disk.files.has(cachePath)).toBe(true);
});

test('Calendar and Digest state read back through the same store after a restart', async () => {
  const w = world();
  const state = {
    calendar: {lastSync: NOW, sourceSync: {google: NOW}, baseline: [{eventId: 'e1', calendarId: 'work', title: 'Standup', content: '', start: 10, end: 20, allDay: false, modified: 5}]},
    links: [],
    firstLinked: {calendar: NOW},
    digest: {links: [{remoteId: 'saved-1', localId: 'd1', fingerprint: '["A saved page"]'}]},
  };
  await syncStateFiles(w.disk.port, async () => ok(DIR)).state('normal').save(state);
  // A new host's files over the same folder.
  const loaded = await syncStateFiles(w.disk.port, async () => ok(DIR)).state('normal').load();
  expect(loaded).toEqual({ok: true, from: 'file', value: state});
});
