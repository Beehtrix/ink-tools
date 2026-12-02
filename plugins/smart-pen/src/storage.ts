/**
 * The space Smart Pen keeps on the tablet, for its Settings' Storage group (#645): its settings
 * file in the private plugin folder, kept, and its action folder of pen recordings and requests,
 * which the Free action empties, as inkctl makes them again (`docs/storage.md`).
 */
import {
  freeRebuildable,
  measureStorage,
  pluginFolder,
  type StoragePlace,
  type StoragePort,
  type StorageReport,
} from '@ink-tools/plugin-files';
import type {Result} from '@ink-tools/sn-adapter/official';
import {ACTION_HOME} from './actions';
import {copy} from './copy';

const RECORDINGS: StoragePlace = {label: copy['storage.recordings'], folder: ACTION_HOME, rebuildable: true};

/** Every place's name, for the rows the group holds while it measures. */
export const PEN_PLACE_LABELS = [
  {label: copy['storage.settings'], rebuildable: false},
  {label: RECORDINGS.label, rebuildable: true},
];

/** Each place's size; a private folder the host does not name is a failure, never 0 KB. */
export async function measurePenStorage(
  privateDir: () => Promise<Result<string>> = pluginFolder,
  port?: StoragePort,
): Promise<StorageReport> {
  const dir = await privateDir();
  const settings = {label: copy['storage.settings'], rebuildable: false};
  const report = await measureStorage(dir.ok ? [{...settings, folder: dir.value}, RECORDINGS] : [RECORDINGS], port);
  if (dir.ok) {
    return report;
  }
  return {...report, items: [{...settings, folder: '', failure: dir.message}, ...report.items], unread: report.unread + 1};
}

/** Empties the action folder only; the settings file stays. */
export function freePenStorage(port?: StoragePort) {
  return freeRebuildable([RECORDINGS], port);
}
