/**
 * The space Account Sync keeps on the tablet, for its Settings' Storage group (#645): in the private
 * plugin folder its settings and sign-ins, its sync state and its Todoist cache (#765), and the
 * shared folder's pack store and files, item by item, as every tool shows them. Only the Todoist
 * cache is made again by itself, by a full read, so Free removes it alone; signing out removes a
 * sign-in. Account Sync reads its files through BridgeFiles, not plugin-files, so it sums each
 * listing here as plugin-files' `measureStorage` does.
 */
import {sharedFolderPlaces, type SharedPlace} from '@ink-tools/pack-store';
import type {StorageShownItem} from '@ink-tools/ui-kit';
import {fail, getPluginDirPath, MODULE_CODE, ok, type Result} from '@ink-tools/sn-adapter/official';
import {copy} from './copy';
import {callFiles} from './files';
import {CACHE_FILE_PREFIX, cacheFreed, STATE_FILE_PREFIX} from './syncState';

export type FileSizes = (folder: string) => Promise<Result<{name: string; bytes: number}[] | null>>;

const bridgeSizes: FileSizes = folder =>
  callFiles(files =>
    files.listSizes ? files.listSizes(folder) : Promise.reject(new Error('BridgeFiles has no listSizes')),
  );

const SHARED: SharedPlace[] = sharedFolderPlaces({packs: copy['storage.packs'], files: copy['storage.shared']});
const isState = (name: string) => name.startsWith(STATE_FILE_PREFIX);
const isCache = (name: string) => name.startsWith(CACHE_FILE_PREFIX);
/** The private folder's places: the sync files apart, and every other file as settings and sign-ins. */
const PRIVATE = [
  {label: copy['storage.private'], rebuildable: false, names: (name: string) => !isState(name) && !isCache(name)},
  {label: copy['storage.syncState'], rebuildable: false, names: isState},
  {label: copy['storage.todoistCache'], rebuildable: true, names: isCache},
];

/** Every place's name, for the rows the group holds while it measures. */
export const BRIDGE_PLACE_LABELS = [...PRIVATE, ...SHARED].map(({label, rebuildable}) => ({label, rebuildable}));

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
  const dir = await privateDir();
  const items: StorageShownItem[] = [];
  for (const place of PRIVATE) {
    items.push(await measured(place, dir, sizes));
  }
  for (const place of SHARED) {
    items.push(await measured(place, ok(place.folder), sizes));
  }
  return {items};
}

export type FileDelete = (path: string) => Promise<Result<unknown>>;

const bridgeDelete: FileDelete = path =>
  callFiles(files => (files.deleteFile ? files.deleteFile(path) : Promise.reject(new Error('BridgeFiles has no deleteFile'))));

/**
 * Removes the Todoist cache files, and nothing else: the next pass reads Todoist in full and writes
 * the cache again (#765). The first failed listing or delete stops it, with what was freed before.
 */
export async function freeBridgeStorage(
  privateDir: () => Promise<Result<string>> = getPluginDirPath,
  sizes: FileSizes = bridgeSizes,
  remove: FileDelete = bridgeDelete,
): Promise<Result<{freedBytes: number}>> {
  const dir = await privateDir();
  if (!dir.ok) {
    return dir;
  }
  const listed = await sizes(dir.value);
  if (!listed.ok) {
    return listed;
  }
  let freedBytes = 0;
  try {
    for (const file of (listed.value ?? []).filter(f => isCache(f.name))) {
      const removed = await remove(`${dir.value.replace(/\/+$/, '')}/${file.name}`);
      if (!removed.ok) {
        return fail(MODULE_CODE, `${file.name}: ${removed.message} (freed ${freedBytes} bytes before it)`);
      }
      freedBytes += file.bytes;
    }
    return ok({freedBytes});
  } finally {
    // Even a part freed leaves the cache incomplete, so the runner reads Todoist in full.
    cacheFreed();
  }
}
