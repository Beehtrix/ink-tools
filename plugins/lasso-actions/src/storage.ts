/**
 * The space Lasso Actions keeps on the tablet, for its Settings' Storage group (#645). Its private
 * folder holds the settings and picks, the collection's pieces, the downloads of an insert, the
 * search cache, and the saved images and thumbnails in their subfolders; the stickers it makes sit in
 * shared storage and the action requests in `.data/plugin/`. Free empties what is made again when
 * needed (the saved images, downloads, thumbnails, search cache and requests); the settings, the
 * collection and the stickers the person made stay.
 */
import type {Result} from '@ink-tools/sn-adapter/official';
import {PIECE_PREFIX, PIECE_SUFFIX} from './collection/collection';
import {ACTION_HOME} from './actions';
import {copy} from './copy';
import {PICTURES_FOLDER} from './library';
import {
  forgetStoredThumbs,
  freeRebuildable,
  measureStorage,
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

/** Each place, the private ones only once the host names the private folder. */
export function lassoPlaces(privateDir: string | null): StoragePlace[] {
  const own: StoragePlace[] = privateDir
    ? [
        {label: copy['storage.settings'], folder: privateDir, rebuildable: false, names: isSettings},
        {label: copy['storage.collection'], folder: privateDir, rebuildable: false, names: isPiece},
        {label: copy['storage.pictures'], folder: `${privateDir}/${PICTURES_FOLDER}`, rebuildable: true},
        {label: copy['storage.downloads'], folder: privateDir, rebuildable: true, names: name => name.startsWith(TEMPORARY_PREFIX)},
        {label: copy['storage.thumbnails'], folder: thumbDir(privateDir), rebuildable: true},
        {label: copy['storage.searchCache'], folder: privateDir, rebuildable: true, names: name => name === SEARCH_CACHE_FILE},
      ]
    : [];
  const stickers = stickersDir();
  return [
    ...own,
    ...(stickers ? [{label: copy['storage.stickers'], folder: stickers, rebuildable: false}] : []),
    {label: copy['storage.requests'], folder: ACTION_HOME, rebuildable: true},
  ];
}

/** Each place's size; a private folder the host does not name is a failure, never 0 KB. */
export async function measureLassoStorage(
  privateDir: () => Promise<Result<string>> = pluginFolder,
  port?: StoragePort,
): Promise<StorageReport> {
  const dir = await privateDir();
  const report = await measureStorage(lassoPlaces(dir.ok ? dir.value : null), port);
  if (dir.ok) {
    return report;
  }
  const unread = {label: copy['storage.settings'], folder: '', rebuildable: false, failure: dir.message};
  return {...report, items: [unread, ...report.items], unread: report.unread + 1};
}

/** Empties the rebuildable places; the settings, the collection and the stickers stay. */
export async function freeLassoStorage(
  privateDir: () => Promise<Result<string>> = pluginFolder,
  port?: StoragePort,
) {
  const dir = await privateDir();
  const freed = await freeRebuildable(lassoPlaces(dir.ok ? dir.value : null), port);
  // The thumbnails it remembers are gone: the next grid lists the folder again.
  forgetStoredThumbs();
  return freed;
}
