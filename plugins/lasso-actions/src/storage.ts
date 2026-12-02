/**
 * The space Lasso Actions keeps on the tablet, for its Settings' Storage group (#645). Its private
 * folder holds the settings and picks, the collection's pieces, the downloads of an insert, the
 * search cache, and the saved images and thumbnails in their subfolders; the stickers it makes sit in
 * shared storage and the developer tool's requests in `.data/plugin/`, and the shared folder's pack
 * store and files, item by item. Free empties what comes back by itself or by a download (the saved
 * images, downloads, thumbnails, search cache and requests); the settings, the collection, the
 * stickers the person made and the shared folder, which other tools read, stay.
 */
import {sharedFolderPlaces} from '@ink-tools/pack-store';
import type {Result} from '@ink-tools/sn-adapter/official';
import type {StoragePlaceLabel} from '@ink-tools/ui-kit';
import {PIECE_PREFIX, PIECE_SUFFIX} from './collection/collection';
import {ACTION_HOME} from './actions';
import {copy} from './copy';
import {PICTURES_FOLDER} from './library';
import {
  forgetStoredThumbs,
  freeRebuildable,
  measureWithPrivate,
  pluginFolder,
  SEARCH_CACHE_FILE,
  stickersDir,
  TEMPORARY_PREFIX,
  thumbDir,
  type StoragePlace,
  type StoragePort,
  type StorageReport,
} from './profile';

const isSettings = (name: string) => name.endsWith('.json') && name !== SEARCH_CACHE_FILE;
const isPiece = (name: string) => name.startsWith(PIECE_PREFIX) && name.endsWith(PIECE_SUFFIX);

/** The places in the private folder. */
function privatePlaces(privateDir: string): StoragePlace[] {
  return [
    {label: copy['storage.settings'], folder: privateDir, rebuildable: false, names: isSettings},
    {label: copy['storage.collection'], folder: privateDir, rebuildable: false, names: isPiece},
    {label: copy['settings.pictures'], folder: `${privateDir}/${PICTURES_FOLDER}`, rebuildable: true},
    {label: copy['storage.downloads'], folder: privateDir, rebuildable: true, names: name => name.startsWith(TEMPORARY_PREFIX)},
    {label: copy['storage.thumbnails'], folder: thumbDir(privateDir), rebuildable: true},
    {label: copy['storage.searchCache'], folder: privateDir, rebuildable: true, names: name => name === SEARCH_CACHE_FILE},
  ];
}

/** The places elsewhere: the stickers in shared storage, the developer tool's requests and the shared folder. */
function otherPlaces(): StoragePlace[] {
  const stickers = stickersDir();
  return [
    ...(stickers ? [{label: copy['storage.stickers'], folder: stickers, rebuildable: false}] : []),
    {label: copy['storage.requests'], folder: ACTION_HOME, rebuildable: true},
    ...sharedFolderPlaces({packs: copy['storage.packs'], files: copy['storage.shared']}),
  ];
}

/** Every place's name, for the rows the group holds while it measures. */
export const lassoPlaceLabels = (): StoragePlaceLabel[] =>
  [...privatePlaces(''), ...otherPlaces()].map(({label, rebuildable}) => ({label, rebuildable}));

/** Each place's size; a private folder the host does not name leaves each private place not measured, never 0 KB. */
export async function measureLassoStorage(
  privateDir: () => Promise<Result<string>> = pluginFolder,
  port?: StoragePort,
): Promise<StorageReport> {
  return measureWithPrivate(await privateDir(), privatePlaces, otherPlaces(), port);
}

/** Empties the rebuildable places; the settings, the collection, the stickers and the shared folder stay. */
export async function freeLassoStorage(
  privateDir: () => Promise<Result<string>> = pluginFolder,
  port?: StoragePort,
) {
  const dir = await privateDir();
  const freed = await freeRebuildable([...(dir.ok ? privatePlaces(dir.value) : []), ...otherPlaces()], port);
  // The thumbnails it remembers are gone: the next grid lists the folder again.
  forgetStoredThumbs();
  return freed;
}
