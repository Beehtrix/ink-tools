/**
 * The host's picture copies (#641): each plugin read of a picture element (`getLassoElements`,
 * `getElement`) makes the host write a copy of the picture at the root of `.data/plugin/`, named
 * by a time in ms, and names it in the element's `picture.picturePath`. No note refers to such a
 * copy: a saved note holds its pictures' data itself, and a note still showed its picture after the
 * copy was deleted [measured, Manta, 2026-11-29, #641]. So the plugin that read an element removes
 * the copies that read named, and only those: never a file it did not get from its own read.
 *
 * The delete needs FILE:DELETE on Allow: with «Ask Every Time» the host showed no question and the
 * call gave no answer in 20 s [measured, #641]. So nothing is deleted unless the permission is held
 * now, and a press never waits on a question it cannot show.
 */
import {FileUtils} from 'sn-plugin-lib';
import {REGISTRY} from '../registry.generated';
import {PICTURE_TYPE} from './page';
import {hasPermission, PERMISSION_FILE_DELETE} from './plugin';
import {attempt, ok, Result} from './result';
import {SHARED_ROOT} from './storage';

/** Where the host writes its copies: the root of the hidden plugin folder, never a plugin's own. */
export const HOST_COPY_FOLDER = `${SHARED_ROOT}/${REGISTRY.pluginhostFileSandbox.hiddenFolder}/`;

/** A copy's name: the ms time of the read and `.png`, nothing else (`1795941339642.png`). */
const COPY_NAME = /^\d{10,16}\.png$/;

/** Whether `path` is a host copy: a ms-named PNG straight in {@link HOST_COPY_FOLDER}. */
export function isHostCopy(path: unknown): path is string {
  return (
    typeof path === 'string' &&
    path.startsWith(HOST_COPY_FOLDER) &&
    COPY_NAME.test(path.slice(HOST_COPY_FOLDER.length))
  );
}

/** The host copies the picture elements of one read name, each once. */
export function hostCopiesOf(elements: readonly unknown[]): string[] {
  const paths = new Set<string>();
  for (const element of elements) {
    const each = element as {type?: unknown; picture?: {picturePath?: unknown}} | null;
    const path = each?.type === PICTURE_TYPE ? each.picture?.picturePath : undefined;
    if (isHostCopy(path)) {
      paths.add(path);
    }
  }
  return [...paths];
}

export type HostCopyDeps = {
  has: (permission: string) => Promise<Result<boolean>>;
  remove: (path: string) => Promise<Result<boolean>>;
};

const DEVICE: HostCopyDeps = {
  has: hasPermission,
  remove: path => attempt(() => FileUtils.deleteFile(path), raw => ok(raw === true)),
};

/** What a removal did, for the plugin's log line. */
export type HostCopyRemoval = {removed: number; of: number; kept?: string};

/**
 * Removes `paths` that are host copies, when FILE:DELETE is held now; any other path is never
 * touched. A failed delete is counted as kept, never thrown, so the press that read goes on.
 */
export async function removeHostCopies(
  paths: readonly string[],
  deps: HostCopyDeps = DEVICE,
): Promise<HostCopyRemoval> {
  const copies = [...new Set(paths.filter(isHostCopy))];
  if (copies.length === 0) {
    return {removed: 0, of: 0};
  }
  const held = await deps.has(PERMISSION_FILE_DELETE);
  if (!held.ok || !held.value) {
    return {removed: 0, of: copies.length, kept: 'FILE:DELETE is not on Allow'};
  }
  let removed = 0;
  for (const path of copies) {
    const gone = await deps.remove(path);
    if (gone.ok && gone.value) {
      removed += 1;
    }
  }
  return removed === copies.length
    ? {removed, of: copies.length}
    : {removed, of: copies.length, kept: 'a delete failed'};
}
