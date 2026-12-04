/** «Add Page to Note» (#710): the Document page on screen waits as a picture for the next open note. */
import {fail, ok} from '@ink-tools/sn-adapter/official';
import {copy} from '../src/copy';
import {addDocPage, AddDocPageDeps, docPagePath} from '../src/insert/addDocPage';
import {placePendingOnPenUp} from '../src/receive/background';
import {addPending, pendingPath, resetPendingForTests} from '../src/receive/pending';
import {resetPlacedForTests} from '../src/receive/receive';
import {fakeNote, FAKE_PAGE} from '../test-support/fakeNote';
import {fakeRelay} from '../test-support/fakeRelay';

beforeEach(() => {
  resetPlacedForTests();
  resetPendingForTests();
});

/** A relay whose text files live in `files`. */
function relayOver(files: Record<string, string>) {
  return fakeRelay({
    readText: jest.fn(async (path: string) => files[path] ?? null),
    writeText: jest.fn(async (path: string, body: string) => {
      files[path] = body;
      return null;
    }),
  }).api;
}

function deps(files: Record<string, string>, overrides: Partial<AddDocPageDeps> = {}): AddDocPageDeps & {render: jest.Mock} {
  const native = relayOver(files);
  return {
    page: jest.fn(async () => ok(4)),
    pluginDir: jest.fn(async () => ok('/plugin')),
    render: jest.fn(async (_page: number, path: string) => ok(path)),
    keep: (dir, item) => addPending(native, dir, item),
    stamp: () => '1',
    log: jest.fn(),
    ...overrides,
  } as AddDocPageDeps & {render: jest.Mock};
}

test('the page on screen is drawn into the temporary folder and waits as a picture', async () => {
  const files: Record<string, string> = {};
  const d = deps(files);
  await expect(addDocPage(d)).resolves.toBe(copy.pageKeptForNote(5));
  const path = docPagePath('/plugin', 4, '1');
  expect(path).toBe('/plugin/tmp/doc-page-1-5.png');
  expect(d.render).toHaveBeenCalledWith(4, path);
  expect(JSON.parse(files[pendingPath('/plugin')])).toEqual([{kind: 'image', path}]);
});

test.each([
  ['the page on screen', {page: jest.fn(async () => fail(-1, 'no document'))}],
  ['the plugin folder', {pluginDir: jest.fn(async () => fail(-1, 'denied'))}],
  ['the drawing', {render: jest.fn(async () => fail(-1, 'not generated'))}],
])('a failure of %s says so and keeps nothing', async (_what, overrides) => {
  const files: Record<string, string> = {};
  await expect(addDocPage(deps(files, overrides as Partial<AddDocPageDeps>))).resolves.toBe(copy.addPageFailed);
  expect(files[pendingPath('/plugin')]).toBeUndefined();
});

test('a list that cannot be written says so', async () => {
  await expect(addDocPage(deps({}, {keep: async () => false}))).resolves.toBe(copy.addPageFailed);
});

test('the next pen-up in an open note places the page once, never twice', async () => {
  const files: Record<string, string> = {};
  await addDocPage(deps(files));
  const host = fakeNote({pageSize: jest.fn(async () => ok(FAKE_PAGE))});
  const lines: string[] = [];
  const backgroundDeps = {native: relayOver(files), host, alias: 'Supernote', onItem: (line: string) => lines.push(line)};
  await expect(placePendingOnPenUp(backgroundDeps)).resolves.toBe(1);
  await expect(placePendingOnPenUp(backgroundDeps)).resolves.toBe(0);
  expect(host.insertImage).toHaveBeenCalledTimes(1);
  expect(host.insertImage).toHaveBeenCalledWith('/plugin/tmp/doc-page-1-5.png');
  expect(lines).toEqual([copy.receivedImage]);
});
