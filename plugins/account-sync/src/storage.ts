/**
 * The space Account Sync keeps on the tablet, for its Settings' Storage group (#645): its settings
 * and sign-in files in the private plugin folder, and the shared folder's pack store and files,
 * item by item, as every tool shows them. None of it is made again by itself, so the group shows no
 * Free row; signing out removes a sign-in. Account Sync reads its files through BridgeFiles, not
 * plugin-files, so it sums each listing here as plugin-files' `measureStorage` does.
 */
import {sharedFolderPlaces, type SharedPlace} from '@ink-tools/pack-store';
import type {StorageShownItem} from '@ink-tools/ui-kit';
import {fail, getPluginDirPath, MODULE_CODE, ok, type Result} from '@ink-tools/sn-adapter/official';
import {copy} from './copy';
import {callFiles} from './files';

export type FileSizes = (folder: string) => Promise<Result<{name: string; bytes: number}[] | null>>;

const bridgeSizes: FileSizes = folder =>
  callFiles(files =>
    files.listSizes ? files.listSizes(folder) : Promise.reject(new Error('BridgeFiles has no listSizes')),
  );

const SHARED: SharedPlace[] = sharedFolderPlaces({packs: copy['storage.packs'], files: copy['storage.shared']});
const PRIVATE = {label: copy['storage.private'], rebuildable: false};

/** Every place's name, for the rows the group holds while it measures. */
export const BRIDGE_PLACE_LABELS = [PRIVATE, ...SHARED.map(({label, rebuildable}) => ({label, rebuildable}))];

/** One place's size from its folder's listing; a folder not made yet holds 0 bytes. */
async function measured(
  place: {label: string; rebuildable: boolean; names?: (name: string) => boolean},
  folder: Result<string>,
  sizes: FileSizes,
): Promise<StorageShownItem> {
  const {label, rebuildable, names} = place;
  const listed = folder.ok ? await sizes(folder.value) : folder;
  if (!listed.ok) {
    return {label, rebuildable, failure: listed.message};
  }
  const files = (listed.value ?? []).filter(file => !names || names(file.name));
  return {label, rebuildable, bytes: files.reduce((sum, file) => sum + file.bytes, 0)};
}

/** Each place's size; a folder the host does not name or list is a failure, never 0 KB. */
export async function measureBridgeStorage(
  privateDir: () => Promise<Result<string>> = getPluginDirPath,
  sizes: FileSizes = bridgeSizes,
): Promise<{items: StorageShownItem[]}> {
  const items = [await measured(PRIVATE, await privateDir(), sizes)];
  for (const place of SHARED) {
    items.push(await measured(place, ok(place.folder), sizes));
  }
  return {items};
}

/** Nothing of Account Sync's is rebuildable, so the group never offers Free; this answers so. */
export async function freeBridgeStorage(): Promise<Result<{freedBytes: number}>> {
  return fail(MODULE_CODE, 'Account Sync keeps no rebuildable data');
}
