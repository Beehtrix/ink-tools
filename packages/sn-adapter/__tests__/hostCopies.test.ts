/** The host's picture copies a read makes, and their removal (#641). */
import {
  HOST_COPY_FOLDER,
  hostCopiesOf,
  isHostCopy,
  ok,
  PERMISSION_FILE_DELETE,
  removeHostCopies,
  type HostCopyDeps,
} from '../src/official';

const COPY = `${HOST_COPY_FOLDER}1795941339642.png`;
const OTHER = `${HOST_COPY_FOLDER}1795941339650.png`;

const picture = (picturePath: unknown) => ({type: 200, picture: {rect: {left: 0, top: 0, right: 1, bottom: 1}, picturePath}});

function deps(held: boolean, removed: boolean = true) {
  const has = jest.fn(async (_: string) => ok(held));
  const remove = jest.fn(async (_: string) => ok(removed));
  return {has, remove, deps: {has, remove} as HostCopyDeps};
}

test('only a ms-named PNG straight in the folder is a host copy', () => {
  expect(isHostCopy(COPY)).toBe(true);
  expect(isHostCopy(`${HOST_COPY_FOLDER}inktools-image-editing/1795941339642.png`)).toBe(false);
  expect(isHostCopy(`${HOST_COPY_FOLDER}1795941339642-invert.png`)).toBe(false);
  expect(isHostCopy(`${HOST_COPY_FOLDER}history.json`)).toBe(false);
  expect(isHostCopy('/storage/emulated/0/MyStyle/1795941339642.png')).toBe(false);
  expect(isHostCopy(undefined)).toBe(false);
});

test('a read names the copies of its pictures, each once, and nothing of a stroke', () => {
  const read = [picture(COPY), picture(COPY), picture(OTHER), {type: 0}, picture('/storage/emulated/0/MyStyle/a.png')];
  expect(hostCopiesOf(read)).toEqual([COPY, OTHER]);
});

test('with FILE:DELETE held, each copy is removed and nothing else', async () => {
  const fake = deps(true);
  const done = await removeHostCopies([COPY, OTHER, '/storage/emulated/0/Note/a.note'], fake.deps);
  expect(done).toEqual({removed: 2, of: 2});
  expect(fake.has).toHaveBeenCalledWith(PERMISSION_FILE_DELETE);
  expect(fake.remove.mock.calls.map(([path]) => path)).toEqual([COPY, OTHER]);
});

test('without FILE:DELETE on Allow nothing is deleted, so no press waits on a question', async () => {
  // «Ask Every Time» left the delete with no answer for 20 s on the Manta (#641).
  const fake = deps(false);
  expect(await removeHostCopies([COPY], fake.deps)).toEqual({removed: 0, of: 1, kept: 'FILE:DELETE is not on Allow'});
  expect(fake.remove).not.toHaveBeenCalled();
});

test('no copy asks for no permission', async () => {
  const fake = deps(true);
  expect(await removeHostCopies([], fake.deps)).toEqual({removed: 0, of: 0});
  expect(fake.has).not.toHaveBeenCalled();
});

test('a failed delete is counted as kept, never thrown', async () => {
  const fake = deps(true, false);
  expect(await removeHostCopies([COPY], fake.deps)).toEqual({removed: 0, of: 1, kept: 'a delete failed'});
});
