/**
 * Account Sync's Storage group (#645): its private folder and the shared folder's places, item by
 * item, over a fake BridgeFiles, never 0 KB on a failure.
 */
import {PACK_CONFIG, PACK_STORE_FOLDER} from '@ink-tools/pack-store';
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {BRIDGE_PLACE_LABELS, freeBridgeStorage, measureBridgeStorage, type FileSizes} from '../src/storage';

const SHARED = REGISTRY.storageSharedFolder.folder;

const folders: Record<string, {name: string; bytes: number}[]> = {
  '/private/bridge': [
    {name: 'settings.json', bytes: 900},
    {name: 'todoist.secret', bytes: 41},
    {name: 'sync-state.normal.json', bytes: 3000},
    {name: 'sync-state.test.json', bytes: 200},
    {name: 'sync-cache.normal.json', bytes: 50000},
    {name: 'sync-cache.normal.json.tmp', bytes: 49000},
  ],
  [PACK_STORE_FOLDER]: [{name: 'catalog.json', bytes: 300}, {name: 'pt.pack', bytes: 7000}],
  [SHARED]: [{name: PACK_CONFIG.storeFolder, bytes: 4096}, {name: 'languages.json', bytes: 50}],
};

const sizes: FileSizes = async folder => ok(folders[folder] ?? null);

test('measures the private folder, then the pack store and the shared files without the store folder', async () => {
  const report = await measureBridgeStorage(async () => ok('/private/bridge'), sizes);
  expect(report.items).toEqual([
    {label: 'Settings and Sign-Ins', rebuildable: false, bytes: 941},
    // The sync state of each mode (#765), kept; the Todoist cache, which a full read rebuilds.
    {label: 'Sync State', rebuildable: false, bytes: 3200},
    {label: 'Todoist Cache', rebuildable: true, bytes: 99000},
    {label: 'Language Packs', rebuildable: false, bytes: 7300},
    {label: 'Shared Files', rebuildable: false, bytes: 50},
  ]);
  expect(BRIDGE_PLACE_LABELS.map(place => place.label)).toEqual(report.items.map(item => item.label));
});

test('a shared folder not made yet holds 0 bytes', async () => {
  const report = await measureBridgeStorage(async () => ok('/private/bridge'), async folder =>
    ok(folder === '/private/bridge' ? folders[folder] : null),
  );
  expect(report.items.slice(3).map(item => ('bytes' in item ? item.bytes : item.failure))).toEqual([0, 0]);
});

test('a private folder the host does not name, or a refused listing, is unread, never 0 KB', async () => {
  const noDir = await measureBridgeStorage(async () => fail(-1, 'no plugin folder'), sizes);
  expect(noDir.items[0]).toEqual({label: 'Settings and Sign-Ins', rebuildable: false, failure: 'no plugin folder'});
  expect(noDir.items[2]).toEqual({label: 'Todoist Cache', rebuildable: true, failure: 'no plugin folder'});
  expect(noDir.items[3]).toMatchObject({bytes: 7300});
  const refused = await measureBridgeStorage(async () => ok('/private/bridge'), async () => fail(-1, 'IO: denied'));
  expect(refused.items.map(item => ('failure' in item ? item.failure : item.bytes))).toEqual(Array(5).fill('IO: denied'));
});

describe('Free (#765)', () => {
  test('removes only the Todoist cache files, never the sync state, settings or sign-ins', async () => {
    const removed: string[] = [];
    const freed = await freeBridgeStorage(async () => ok('/private/bridge'), sizes, async path => {
      removed.push(path);
      return ok(true);
    });
    expect(freed).toEqual({ok: true, value: {freedBytes: 99000}});
    expect(removed).toEqual(['/private/bridge/sync-cache.normal.json', '/private/bridge/sync-cache.normal.json.tmp']);
  });

  test('a failed delete stops it and says what was freed before it', async () => {
    let n = 0;
    const freed = await freeBridgeStorage(async () => ok('/private/bridge'), sizes, async () => (n++ ? fail(-1, 'IO: busy') : ok(true)));
    expect(freed).toMatchObject({ok: false, message: 'sync-cache.normal.json.tmp: IO: busy (freed 50000 bytes before it)'});
  });

  test('a private folder the host does not name frees nothing and says why', async () => {
    expect(await freeBridgeStorage(async () => fail(-1, 'no plugin folder'), sizes)).toMatchObject({ok: false, message: 'no plugin folder'});
  });
});
