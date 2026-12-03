/**
 * Device Link's Storage group (#645): its private folder, its received items and Note Editor's
 * requests over a fake folder, item by item, and Free, which empties the requests and keeps the
 * settings, the pairing, the identity and the received items.
 */
import {fail} from '@ink-tools/sn-adapter/official';
import {EDITOR_FOLDER} from '../src/editor/operations';
import {freeLinkStorage, LINK_PLACE_LABELS, measureLinkStorage} from '../src/storage';
import {fakeRelay} from '../test-support/fakeRelay';

type Folders = Record<string, Record<string, number>>;

const PRIVATE = '/private/relay';
const EDITOR = EDITOR_FOLDER.replace(/\/+$/, '');

const disk = (): Folders => ({
  [PRIVATE]: {'settings.json': 600, 'pairing.json': 200, 'relay-identity.p12': 2500},
  [`${PRIVATE}/tmp`]: {'pending.json': 100, 'received-1.png': 90000},
  [EDITOR]: {'action.json': 300, 'picture-1.png': 40000},
});

function folder(files: Folders) {
  return fakeRelay({
    listSizes: async path => (files[path] ? Object.entries(files[path]).map(([name, bytes]) => ({name, bytes})) : null),
    remove: async path => {
      const at = path.lastIndexOf('/');
      delete files[path.slice(0, at)]?.[path.slice(at + 1)];
      return true;
    },
  }).api;
}

test('measures the settings, the received items and the Note Editor requests, item by item', async () => {
  const report = await measureLinkStorage(folder(disk()), async () => ({ok: true, value: PRIVATE}));
  expect(report.items.map(item => [item.label, 'bytes' in item ? item.bytes : item.failure])).toEqual([
    ['Settings', 3300],
    ['Received Files', 90100],
    ['Note Editor Requests', 40300],
  ]);
  expect(report.total).toBe(133700);
});

test('a private folder the host does not name leaves each private place not measured, never 0 KB', async () => {
  const report = await measureLinkStorage(folder(disk()), async () => fail(-1, 'no plugin folder'));
  expect(report.items.map(item => [item.label, 'failure' in item ? item.failure : item.bytes])).toEqual([
    ['Settings', 'no plugin folder'],
    ['Received Files', 'no plugin folder'],
    ['Note Editor Requests', 40300],
  ]);
  expect(report.unread).toBe(2);
  expect(LINK_PLACE_LABELS.map(place => place.label)).toEqual(report.items.map(item => item.label));
});

test('Free empties the Note Editor requests; the settings, the identity and the received items stay', async () => {
  const files = disk();
  const freed = await freeLinkStorage(folder(files));
  expect(freed).toEqual({ok: true, value: {freedBytes: 40300, removed: 2}});
  expect(files[PRIVATE]).toEqual({'settings.json': 600, 'pairing.json': 200, 'relay-identity.p12': 2500});
  expect(files[`${PRIVATE}/tmp`]).toEqual({'pending.json': 100, 'received-1.png': 90000});
  expect(files[EDITOR]).toEqual({});
});
