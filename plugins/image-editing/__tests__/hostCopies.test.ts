/** The host copies Retouch's lasso reads make are removed when the press ends (#641). */
import {PluginCommAPI} from 'sn-plugin-lib';
import {HOST_COPY_FOLDER, ok} from '@ink-tools/sn-adapter/official';
import {dropHostCopies, noting} from '../src/hostCopies';

const COPY = `${HOST_COPY_FOLDER}1795941339642.png`;
const NEXT = `${HOST_COPY_FOLDER}1795941339700.png`;
const picture = (picturePath: string) => ({type: 200, picture: {rect: {left: 0, top: 0, right: 9, bottom: 9}, picturePath}});

const removeAll = () => jest.fn(async (paths: readonly string[]) => ({removed: paths.length, of: paths.length}));

afterEach(async () => {
  await dropHostCopies(() => {}, removeAll());
});

test('each read keeps the copies it names, and one drop removes them all once', async () => {
  const reads = [ok([picture(COPY), {type: 0}]), ok([picture(NEXT)]), ok([picture(COPY)])];
  const read = noting(async () => reads.shift()!);
  await read();
  await read();
  await read();
  const remove = removeAll();
  const lines: string[] = [];
  await dropHostCopies(line => lines.push(line), remove);
  expect(remove).toHaveBeenCalledWith([COPY, NEXT]);
  expect(lines).toEqual(['host copies: removed 2 of 2']);
  const again = removeAll();
  await dropHostCopies(() => {}, again);
  expect(again).not.toHaveBeenCalled();
});

test('a failed read keeps nothing, and the line says why copies stayed', async () => {
  await noting(async () => ({ok: false, code: 904, message: 'no lasso'}) as never)();
  const remove = removeAll();
  await dropHostCopies(() => {}, remove);
  expect(remove).not.toHaveBeenCalled();
  await noting(async () => ok([picture(COPY)]))();
  const lines: string[] = [];
  await dropHostCopies(line => lines.push(line), async () => ({removed: 0, of: 1, kept: 'FILE:DELETE is not on Allow'}));
  expect(lines).toEqual(['host copies: removed 0 of 1; kept: FILE:DELETE is not on Allow']);
});

test.each([
  ['the edit', () => require('../src/edit').DEVICE.lassoElements],
  ['the editor', () => require('../src/editor').EDITOR_DEVICE.lassoed],
  ['the guide', () => require('../src/guide').GUIDE_DEVICE.lassoed],
])('the device read of %s keeps its copy for the drop', async (_, reader) => {
  (PluginCommAPI.getLassoElements as jest.Mock).mockResolvedValueOnce({success: true, result: [picture(COPY)]});
  await reader()();
  const remove = removeAll();
  await dropHostCopies(() => {}, remove);
  expect(remove).toHaveBeenCalledWith([COPY]);
});
