/**
 * The space Account Sync keeps on the tablet, for its Settings' Storage group (#645): its settings
 * and sign-in files in the private plugin folder. None of it is made again by itself, so the group
 * shows no Free row; signing out removes a sign-in. Account Sync reads its files through BridgeFiles,
 * not plugin-files, so it sums the listing here as plugin-files' `measureStorage` does.
 */
import type {StorageShownItem} from '@ink-tools/ui-kit';
import {fail, getPluginDirPath, MODULE_CODE, type Result} from '@ink-tools/sn-adapter/official';
import {copy} from './copy';
import {callFiles} from './files';

export type FileSizes = (folder: string) => Promise<Result<{name: string; bytes: number}[] | null>>;

const bridgeSizes: FileSizes = folder =>
  callFiles(files =>
    files.listSizes ? files.listSizes(folder) : Promise.reject(new Error('BridgeFiles has no listSizes')),
  );

/** The one place's name, for the row the group holds while it measures. */
export const BRIDGE_PLACE_LABELS = [{label: copy['storage.private'], rebuildable: false}];

/** The private folder's size; a folder the host does not name or list is a failure, never 0 KB. */
export async function measureBridgeStorage(
  privateDir: () => Promise<Result<string>> = getPluginDirPath,
  sizes: FileSizes = bridgeSizes,
): Promise<{items: StorageShownItem[]}> {
  const place = {label: copy['storage.private'], rebuildable: false};
  const dir = await privateDir();
  const listed = dir.ok ? await sizes(dir.value) : dir;
  if (!listed.ok) {
    return {items: [{...place, failure: listed.message}]};
  }
  return {items: [{...place, bytes: (listed.value ?? []).reduce((sum, file) => sum + file.bytes, 0)}]};
}

/** Nothing of Account Sync's is rebuildable, so the group never offers Free; this answers so. */
export async function freeBridgeStorage(): Promise<Result<{freedBytes: number}>> {
  return fail(MODULE_CODE, 'Account Sync keeps no rebuildable data');
}
