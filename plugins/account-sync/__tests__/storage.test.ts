/**
 * Account Sync's Storage group (#645): its private folder and the shared folder's places, item by
 * item, over a fake BridgeFiles, never 0 KB on a failure.
 */
import {PACK_CONFIG, PACK_STORE_FOLDER} from '@ink-tools/pack-store';
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {BRIDGE_PLACE_LABELS, measureBridgeStorage, type FileSizes} from '../src/storage';

const SHARED = REGISTRY.storageSharedFolder.folder;

const folders: Record<string, {name: string; bytes: number}[]> = {
  '/private/bridge': [{name: 'settings.json', bytes: 900}, {name: 'todoist.secret', bytes: 41}],
  [PACK_STORE_FOLDER]: [{name: 'catalog.json', bytes: 300}, {name: 'pt.pack', bytes: 7000}],
  [SHARED]: [{name: PACK_CONFIG.storeFolder, bytes: 4096}, {name: 'languages.json', bytes: 50}],
};

const sizes: FileSizes = async folder => ok(folders[folder] ?? null);

test('measures the private folder, then the pack store and the shared files without the store folder', async () => {
  const report = await measureBridgeStorage(async () => ok('/private/bridge'), sizes);
  expect(report.items).toEqual([
    {label: 'Settings and Sign-Ins', rebuildable: false, bytes: 941},
    {label: 'Language Packs', rebuildable: false, bytes: 7300},
    {label: 'Shared Files', rebuildable: false, bytes: 50},
  ]);
  expect(BRIDGE_PLACE_LABELS.map(place => place.label)).toEqual(report.items.map(item => item.label));
});

test('a shared folder not made yet holds 0 bytes', async () => {
  const report = await measureBridgeStorage(async () => ok('/private/bridge'), async folder =>
    ok(folder === '/private/bridge' ? folders[folder] : null),
  );
  expect(report.items.slice(1).map(item => ('bytes' in item ? item.bytes : item.failure))).toEqual([0, 0]);
});

test('a private folder the host does not name, or a refused listing, is unread, never 0 KB', async () => {
  const noDir = await measureBridgeStorage(async () => fail(-1, 'no plugin folder'), sizes);
  expect(noDir.items[0]).toEqual({label: 'Settings and Sign-Ins', rebuildable: false, failure: 'no plugin folder'});
  expect(noDir.items[1]).toMatchObject({bytes: 7300});
  const refused = await measureBridgeStorage(async () => ok('/private/bridge'), async () => fail(-1, 'IO: denied'));
  expect(refused.items.map(item => ('failure' in item ? item.failure : item.bytes))).toEqual([
    'IO: denied',
    'IO: denied',
    'IO: denied',
  ]);
});
