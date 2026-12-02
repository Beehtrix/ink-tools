/**
 * The space Image Editing keeps on the tablet, for its Settings' Storage group (#645): in its working
 * folder, the undo history (`history.json` and the states it names) and the style choices
 * (`styles.json`), kept, and every other picture there, the previews an edit or the Styles grid
 * made, which Free removes; and the saved edit input of the debug switch in `.data/plugin/`, which
 * Free removes too. A history that cannot be read names nothing for sure, so the working folder is
 * then shown as not measured and Free leaves it, as the session sweep does (`orphans.ts`).
 */
import {
  freeRebuildable,
  measureStorage,
  type StoragePlace,
  type StorageReport,
} from '@ink-tools/plugin-files';
import {fail, MODULE_CODE, type Result} from '@ink-tools/sn-adapter/official';
import {copy} from './copy';
import {DEBUG_DIR} from './debug';
import {DEVICE, historyPath} from './edit';
import type {RetouchNative} from './native';
import {namedIn} from './orphans';
import {stylesPath} from './styles';

export type StorageDeps = {
  workDir: () => Promise<Result<string>>;
  native: Pick<RetouchNative, 'readText' | 'listSizes' | 'deleteFile'>;
};

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);

const DEBUG: StoragePlace = {label: copy['storage.debug'], folder: DEBUG_DIR, rebuildable: true};

/** The working folder's places, split by the names the history keeps. */
function workPlaces(work: string, named: ReadonlySet<string>): StoragePlace[] {
  const history = nameOf(historyPath(work));
  const styles = nameOf(stylesPath(work));
  return [
    {label: copy['storage.history'], folder: work, rebuildable: false, names: name => name === history || named.has(name)},
    {label: copy['storage.styles'], folder: work, rebuildable: false, names: name => name === styles},
    {label: copy['storage.previews'], folder: work, rebuildable: true, names: name => name.endsWith('.png') && !named.has(name)},
  ];
}

/** The working folder's places, or why they cannot be told apart. */
async function places(deps: StorageDeps): Promise<{own: StoragePlace[]; problem: string | null}> {
  const work = await deps.workDir();
  if (!work.ok) {
    return {own: [], problem: work.message};
  }
  const named = await namedIn(work.value, deps.native);
  return named
    ? {own: workPlaces(work.value, named), problem: null}
    : {own: [], problem: `${historyPath(work.value)} cannot be read as a history; the working folder is kept`};
}

const portOf = (native: StorageDeps['native']) => ({listSizes: native.listSizes, deleteFile: native.deleteFile});

/** Each place's size; a working folder that cannot be read is one unread place, never 0 KB. */
export async function measureImageStorage(deps: StorageDeps = DEVICE): Promise<StorageReport> {
  const {own, problem} = await places(deps);
  const report = await measureStorage([...own, DEBUG], portOf(deps.native));
  if (problem === null) {
    return report;
  }
  const unread = {label: copy['storage.history'], folder: '', rebuildable: false, failure: problem};
  return {...report, items: [unread, ...report.items], unread: report.unread + 1};
}

/** Removes the previews and the saved edit input; the undo history and the style choices stay. */
export async function freeImageStorage(deps: StorageDeps = DEVICE) {
  const {own, problem} = await places(deps);
  const freed = await freeRebuildable([...own, DEBUG], portOf(deps.native));
  if (problem !== null && freed.ok) {
    return fail(MODULE_CODE, `${problem} (freed ${freed.value.freedBytes} bytes of saved edit input)`);
  }
  return freed;
}
