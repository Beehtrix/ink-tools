/**
 * The shared folder's places, item by item, for every tool's Storage group (#645): the language
 * pack store and the files straight in the shared folder, such as the languages the person chose.
 * Free keeps both: another tool reads them, and a pack is removed through the store, so its
 * catalog stays true. The shape fits plugin-files' `StoragePlace`; each tool passes its own words.
 */
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {PACK_CONFIG, PACK_STORE_FOLDER} from './config';

export type SharedPlace = {
  label: string;
  folder: string;
  rebuildable: false;
  names?: (name: string) => boolean;
};

export type SharedPlaceLabels = {packs: string; files: string};

/** The pack store, then the shared folder's own files: its store folder is the first place, not a file. */
export function sharedFolderPlaces(labels: SharedPlaceLabels): SharedPlace[] {
  return [
    {label: labels.packs, folder: PACK_STORE_FOLDER, rebuildable: false},
    {
      label: labels.files,
      folder: REGISTRY.storageSharedFolder.folder,
      rebuildable: false,
      names: name => name !== PACK_CONFIG.storeFolder,
    },
  ];
}
