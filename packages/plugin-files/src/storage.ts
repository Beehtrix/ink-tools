/**
 * The space a plugin keeps on the tablet, item by item, and the one action that frees what can be
 * rebuilt (#645, the rule of docs/product.md › Constraints, #485). Only the plugin can read its own
 * private folder, so each plugin names its places and its Settings shows this report.
 *
 * shortcut: one folder level, as `listSizes` lists it; a place whose files sit in subfolders
 * names each subfolder as its own place, until a native recursive size call is needed.
 */
import {fail, MODULE_CODE, ok, Result} from '@ink-tools/sn-adapter/official';
import {deleteFile, FileSize, listSizes} from './files';

/**
 * One place a plugin keeps data in. `rebuildable` places (downloads, thumbnails, caches, logs,
 * debug files) are what the free action empties; the others (settings, secrets, the person's own
 * pictures) it never touches.
 */
export type StoragePlace = {label: string; folder: string; rebuildable: boolean};

/** A place's measure, or why it could not be read: a failed read is never shown as 0 bytes. */
export type StorageItem = StoragePlace &
  ({bytes: number; files: number} | {failure: string});

export type StorageReport = {
  items: StorageItem[];
  /** The bytes of the places that were read; `unread` counts the places that were not. */
  total: number;
  unread: number;
};

/** The calls the report needs, the plugin's files module by default; tests pass a fake folder. */
export type StoragePort = {
  listSizes: (folder: string) => Promise<Result<FileSize[] | null>>;
  deleteFile: (path: string) => Promise<Result<boolean>>;
};

const filesPort: StoragePort = {listSizes, deleteFile};

function joined(folder: string, name: string): string {
  return `${folder.replace(/\/+$/, '')}/${name}`;
}

/** Each place's size and file count; a folder that does not exist yet holds 0 bytes. */
export async function measureStorage(
  places: readonly StoragePlace[],
  port: StoragePort = filesPort,
): Promise<StorageReport> {
  const items: StorageItem[] = [];
  for (const place of places) {
    const listed = await port.listSizes(place.folder);
    if (!listed.ok) {
      items.push({...place, failure: listed.message});
      continue;
    }
    const files = listed.value ?? [];
    const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
    items.push({...place, bytes, files: files.length});
  }
  const read = items.filter(
    (item): item is StoragePlace & {bytes: number; files: number} =>
      'bytes' in item,
  );
  return {
    items,
    total: read.reduce((sum, item) => sum + item.bytes, 0),
    unread: items.length - read.length,
  };
}

export type FreeResult = {freedBytes: number; removed: number};

/**
 * Deletes every file of the rebuildable places and nothing else. The first failed listing or
 * delete stops it and is returned, with what was freed before it in the message.
 */
export async function freeRebuildable(
  places: readonly StoragePlace[],
  port: StoragePort = filesPort,
): Promise<Result<FreeResult>> {
  const done: FreeResult = {freedBytes: 0, removed: 0};
  for (const place of places.filter(candidate => candidate.rebuildable)) {
    const listed = await port.listSizes(place.folder);
    if (!listed.ok) {
      return fail(
        listed.code,
        `${place.label}: ${listed.message} (freed ${done.freedBytes} bytes before it)`,
        listed.moduleCode,
      );
    }
    for (const file of listed.value ?? []) {
      const removed = await port.deleteFile(joined(place.folder, file.name));
      if (!removed.ok || !removed.value) {
        const why = removed.ok ? 'the file is still there' : removed.message;
        return fail(
          removed.ok ? MODULE_CODE : removed.code,
          `${place.label}: ${file.name}: ${why} (freed ${done.freedBytes} bytes before it)`,
          removed.ok ? 'IO' : removed.moduleCode,
        );
      }
      done.freedBytes += file.bytes;
      done.removed += 1;
    }
  }
  return ok(done);
}
