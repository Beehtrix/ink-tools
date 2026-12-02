/**
 * A fake folder tree for the Storage report's tests (#645): each folder's files by name with their
 * bytes; `listSizes` lists a folder, null when it is not there, and `deleteFile` removes one file.
 * Synthetic data only.
 */
import {ok} from '@ink-tools/sn-adapter/official';
import type {StoragePort} from '../src/storage';

export type FakeFolders = Record<string, Record<string, number>>;

export function fakeStorageFolder(files: FakeFolders): StoragePort & {files: FakeFolders} {
  return {
    files,
    listSizes: async folder =>
      ok(files[folder] ? Object.entries(files[folder]).map(([name, bytes]) => ({name, bytes})) : null),
    deleteFile: async path => {
      const at = path.lastIndexOf('/');
      delete files[path.slice(0, at)]?.[path.slice(at + 1)];
      return ok(true);
    },
  };
}
