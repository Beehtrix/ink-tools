/**
 * The space Device Link keeps on the tablet, for its Settings' Storage group (#645): in its private
 * folder, the settings, the pairing and its own identity, kept; in `tmp`, the items received and
 * not placed yet, the last picture placed and a send's PNG while it runs, kept, as a pending item is
 * the person's own; and Note Editor's requests in `.data/plugin/` (`EDITOR_FOLDER`), which Free
 * empties, as Note Editor writes each request again. Each folder is listed by `RelayLocalSend`'s
 * `listSizes`, files only, so `tmp` is never counted in the private folder.
 */
import {freeRebuildable, measureStorage, type StoragePlace, type StorageReport} from '@ink-tools/plugin-files';
import {getPluginDirPath, type Result} from '@ink-tools/sn-adapter/official';
import {copy} from './copy';
import {EDITOR_FOLDER} from './editor/operations';
import type {Relay} from './native';
import {tempDir} from './send/sendPng';

const EDITOR: StoragePlace = {label: copy.storageEditor, folder: EDITOR_FOLDER.replace(/\/+$/, ''), rebuildable: true};

/** Each place, the private ones only once the host names the private folder. */
export function linkPlaces(privateDir: string | null): StoragePlace[] {
  return privateDir
    ? [
        {label: copy.storageSettings, folder: privateDir, rebuildable: false},
        {label: copy.storageReceived, folder: tempDir(privateDir), rebuildable: false},
        EDITOR,
      ]
    : [EDITOR];
}

const portOf = (native: Relay) => ({listSizes: native.listSizes, deleteFile: native.remove});

/** Each place's size; a private folder the host does not name is a failure, never 0 KB. */
export async function measureLinkStorage(
  native: Relay,
  privateDir: () => Promise<Result<string>> = getPluginDirPath,
): Promise<StorageReport> {
  const dir = await privateDir();
  const report = await measureStorage(linkPlaces(dir.ok ? dir.value : null), portOf(native));
  if (dir.ok) {
    return report;
  }
  const unread = {label: copy.storageSettings, folder: '', rebuildable: false, failure: dir.message};
  return {...report, items: [unread, ...report.items], unread: report.unread + 1};
}

/** Empties Note Editor's requests; the settings, the pairing and the received items stay. */
export function freeLinkStorage(native: Relay) {
  return freeRebuildable([EDITOR], portOf(native));
}
