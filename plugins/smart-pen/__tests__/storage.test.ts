/**
 * Smart Pen's Storage group (#645): the settings file and the pen recordings over a fake folder,
 * the shared folder's pack store and files, and the Free action, which empties the recordings and
 * keeps the settings and the shared folder.
 */
import {PACK_CONFIG, PACK_STORE_FOLDER} from '@ink-tools/pack-store';
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {fakeStorageFolder as fakeFolder, type FakeFolders} from '../../../packages/plugin-files/testing/storage';
import {ACTION_HOME} from '../src/actions';
import {freePenStorage, measurePenStorage, PEN_PLACE_LABELS} from '../src/storage';

const PRIVATE = '/private/smart-pen';

/** The shared folder: one chosen-languages file beside the pack store, whose folder is listed too. */
const SHARED = REGISTRY.storageSharedFolder.folder;
const sharedDisk = (): FakeFolders => ({
  [SHARED]: {'languages.json': 200, [PACK_CONFIG.storeFolder]: 4096},
  [PACK_STORE_FOLDER]: {[PACK_CONFIG.catalogFile]: 500, 'de.pack': 9000},
});

test('measures the settings and the pen recordings, item by item', async () => {
  const port = fakeFolder({[PRIVATE]: {'settings.json': 300}, [ACTION_HOME]: {'tape.json': 4000, 'action.json': 96}, ...sharedDisk()});
  const report = await measurePenStorage(async () => ok(PRIVATE), port);
  expect(report.items.map(item => [item.label, 'bytes' in item ? item.bytes : item.failure])).toEqual([
    ['Settings', 300],
    ['Pen recordings', 4096],
    ['Language Packs', 9500],
    ['Shared Files', 200],
  ]);
  expect(report.total).toBe(14096);
  expect(PEN_PLACE_LABELS).toEqual(report.items.map(({label, rebuildable}) => ({label, rebuildable})));
});

test('a private folder the host does not name is reported as unread, never 0 KB', async () => {
  const port = fakeFolder({[ACTION_HOME]: {}});
  const report = await measurePenStorage(async () => fail(-1, 'no plugin folder'), port);
  expect(report.items[0]).toMatchObject({label: 'Settings', failure: 'no plugin folder'});
  expect(report.unread).toBe(1);
});

test('Free empties the pen recordings and keeps the settings file', async () => {
  const port = fakeFolder({[PRIVATE]: {'settings.json': 300}, [ACTION_HOME]: {'tape.json': 4000}, ...sharedDisk()});
  const freed = await freePenStorage(port);
  expect(freed).toEqual(ok({freedBytes: 4000, removed: 1}));
  expect(port.files[PRIVATE]).toEqual({'settings.json': 300});
  expect(port.files[ACTION_HOME]).toEqual({});
  expect({[SHARED]: port.files[SHARED], [PACK_STORE_FOLDER]: port.files[PACK_STORE_FOLDER]}).toEqual(sharedDisk());
});
