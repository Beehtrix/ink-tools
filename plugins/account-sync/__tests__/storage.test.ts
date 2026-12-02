/** Account Sync's Storage group (#645): its private folder over a fake BridgeFiles, never 0 KB on a failure. */
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {measureBridgeStorage, type FileSizes} from '../src/storage';

const sizes: FileSizes = async folder =>
  ok(folder === '/private/bridge' ? [{name: 'settings.json', bytes: 900}, {name: 'todoist.secret', bytes: 41}] : null);

test('measures the settings and sign-in files of the private folder', async () => {
  const report = await measureBridgeStorage(async () => ok('/private/bridge'), sizes);
  expect(report.items).toEqual([{label: 'Settings and sign-ins', rebuildable: false, bytes: 941}]);
});

test('a private folder the host does not name, or a refused listing, is unread, never 0 KB', async () => {
  const noDir = await measureBridgeStorage(async () => fail(-1, 'no plugin folder'), sizes);
  expect(noDir.items).toEqual([{label: 'Settings and sign-ins', rebuildable: false, failure: 'no plugin folder'}]);
  const refused = await measureBridgeStorage(async () => ok('/private/bridge'), async () => fail(-1, 'IO: denied'));
  expect(refused.items[0]).toMatchObject({failure: 'IO: denied'});
});
