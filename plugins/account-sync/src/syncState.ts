/**
 * Where Account Sync keeps its sync state between restarts (#765): per mode, one state file (links,
 * deleted record, unconfirmed writes, the Calendar's times) and one Todoist cache file, in the
 * private plugin folder, through plugin-files' durable store over `BridgeFiles`. The names start
 * with the prefixes Settings › Storage counts them by.
 */
import {createDurableStore, type DurableCodec, type DurableFiles, type DurableStore} from '@ink-tools/plugin-files';
import {getPluginDirPath, type Result} from '@ink-tools/sn-adapter/official';
import {bridgeStateCodec, todoistCacheCodec, type BridgeState, type SyncMode, type TodoistCache} from '@ink-tools/sync-core';
import {callFiles} from './files';

/** The state files' names start with this: links and unconfirmed writes, never freed. */
export const STATE_FILE_PREFIX = 'sync-state.';
/** The cache files' names start with this: rebuilt by a full read, so Storage's Free empties them. */
export const CACHE_FILE_PREFIX = 'sync-cache.';

const fileName = (prefix: string, mode: SyncMode) => `${prefix}${mode}.json`;

/**
 * Who hears that Storage's Free removed the cache files: the runner, which drops the cache it holds
 * in memory, else its next write would put the freed cache back and no full read would run (#765).
 */
const cacheFreedListeners = new Set<() => void>();

/** Calls `listener` each time the cache files are freed; returns the call that stops it. */
export function onCacheFreed(listener: () => void): () => void {
  cacheFreedListeners.add(listener);
  return () => cacheFreedListeners.delete(listener);
}

/** Tells every listener the cache files were freed. */
export function cacheFreed(): void {
  cacheFreedListeners.forEach(listener => listener());
}

/** One file the runner reads once and writes after each change. */
export type StoredState<T> = Pick<DurableStore<T>, 'load' | 'save' | 'clear'>;

/** The two files of each mode. */
export interface SyncStateFiles {
  state(mode: SyncMode): StoredState<BridgeState>;
  cache(mode: SyncMode): StoredState<TodoistCache>;
}

/** A store whose folder is asked for at its first call; a folder the host does not name fails each call. */
function inPrivateFolder<T>(files: DurableFiles, privateDir: () => Promise<Result<string>>, name: string, codec: DurableCodec<T>): StoredState<T> {
  let store: DurableStore<T> | null = null;
  const get = async () => {
    if (!store) {
      const dir = await privateDir();
      if (!dir.ok) {
        throw new Error(`the private plugin folder is not known: ${dir.message}`);
      }
      store = createDurableStore(files, `${dir.value.replace(/\/+$/, '')}/${name}`, codec);
    }
    return store;
  };
  return {
    load: async () => {
      try {
        return await (await get()).load();
      } catch (e) {
        return {ok: false, message: (e as Error).message};
      }
    },
    save: async value => (await get()).save(value),
    clear: async () => (await get()).clear(),
  };
}

export function syncStateFiles(files: DurableFiles, privateDir: () => Promise<Result<string>>): SyncStateFiles {
  const states = new Map<SyncMode, StoredState<BridgeState>>();
  const caches = new Map<SyncMode, StoredState<TodoistCache>>();
  return {
    state: mode => states.get(mode) ?? states.set(mode, inPrivateFolder(files, privateDir, fileName(STATE_FILE_PREFIX, mode), bridgeStateCodec)).get(mode)!,
    cache: mode => caches.get(mode) ?? caches.set(mode, inPrivateFolder(files, privateDir, fileName(CACHE_FILE_PREFIX, mode), todoistCacheCodec)).get(mode)!,
  };
}

/** A `BridgeFiles` call as a promise that rejects with the module's reason. */
const bridge = <T>(run: Parameters<typeof callFiles<T>>[0]) =>
  callFiles(run).then(result => {
    if (!result.ok) {
      throw new Error(result.message);
    }
    return result.value;
  });

/** `BridgeFiles` as the durable store's port. */
export const bridgeDurableFiles: DurableFiles = {
  readText: path => bridge(files => files.readText(path)),
  writeText: (path, text) => bridge(files => files.writeText(path, text)),
  moveFile: (from, to) => bridge(files => (files.moveFile ? files.moveFile(from, to) : Promise.reject(new Error('BridgeFiles has no moveFile')))),
  deleteFile: path => bridge(files => (files.deleteFile ? files.deleteFile(path) : Promise.reject(new Error('BridgeFiles has no deleteFile')))),
};

/** The tablet's files: the private plugin folder through `BridgeFiles`. */
export const deviceSyncState = (): SyncStateFiles => syncStateFiles(bridgeDurableFiles, getPluginDirPath);
