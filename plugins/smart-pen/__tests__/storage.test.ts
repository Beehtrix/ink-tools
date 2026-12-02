/**
 * Smart Pen's Storage group (#645): the settings file and the pen recordings over a fake folder,
 * and the Free action, which empties the recordings and keeps the settings.
 */
import {fail, ok} from '@ink-tools/sn-adapter/official';
import type {StoragePort} from '@ink-tools/plugin-files';
import {ACTION_HOME} from '../src/actions';
import {freePenStorage, measurePenStorage} from '../src/storage';

const PRIVATE = '/private/smart-pen';

function fakeFolder(files: Record<string, Record<string, number>>): StoragePort & {files: typeof files} {
  return {
    files,
    listSizes: async folder =>
      ok(files[folder] ? Object.entries(files[folder]).map(([name, bytes]) => ({name, bytes})) : null),
    deleteFile: async path => {
      const at = path.lastIndexOf('/');
      delete files[path.slice(0, at)]?.[path.slice(at + 1)];
      return ok(true);
    },
  };
}

test('measures the settings and the pen recordings, item by item', async () => {
  const port = fakeFolder({[PRIVATE]: {'settings.json': 300}, [ACTION_HOME]: {'tape.json': 4000, 'action.json': 96}});
  const report = await measurePenStorage(async () => ok(PRIVATE), port);
  expect(report.items.map(item => [item.label, 'bytes' in item ? item.bytes : item.failure])).toEqual([
    ['Settings', 300],
    ['Pen recordings', 4096],
  ]);
  expect(report.total).toBe(4396);
});

test('a private folder the host does not name is reported as unread, never 0 KB', async () => {
  const port = fakeFolder({[ACTION_HOME]: {}});
  const report = await measurePenStorage(async () => fail(-1, 'no plugin folder'), port);
  expect(report.items[0]).toMatchObject({label: 'Settings', failure: 'no plugin folder'});
  expect(report.unread).toBe(1);
});

test('Free empties the pen recordings and keeps the settings file', async () => {
  const port = fakeFolder({[PRIVATE]: {'settings.json': 300}, [ACTION_HOME]: {'tape.json': 4000}});
  const freed = await freePenStorage(port);
  expect(freed).toEqual(ok({freedBytes: 4000, removed: 1}));
  expect(port.files[PRIVATE]).toEqual({'settings.json': 300});
  expect(port.files[ACTION_HOME]).toEqual({});
});
