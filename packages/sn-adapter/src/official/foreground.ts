/**
 * Which app is in front, for every plugin (#771): Ink Tools Helper's accessibility service writes
 * the foreground file in the shared folder (the registry's `storage.shared-folder`, its
 * `foregroundFile`) each time the app in front changes, and a plugin reads it through its own text
 * reader, as the action channel reads `action.json`. A plugin needs only `FILE:READ`, which every
 * plugin that reads the shared folder holds. The Helper side is `Foreground.java` in
 * `apps/ink-tools-helper`, which owns the file's format, version 1:
 * `{"v":1,"state":"on"|"off","package"?:…,"activity"?:…,"at":<ms>}`.
 *
 * Without Helper, or with its service off, the state is «not available», never an empty
 * «available»: a plugin keeps its slower defaults then.
 */
import {ACTION_POLL_MS, type ActionTimers} from './actions';
import {SHARED_FOLDER} from './storage';
import {REGISTRY} from '../registry.generated';

/** Where Helper writes the app in front. */
export const FOREGROUND_PATH = `${SHARED_FOLDER}/${REGISTRY.storageSharedFolder.foregroundFile}`;
/** How often `watchForeground` reads the file: the action channel's idle read. */
export const FOREGROUND_POLL_MS = ACTION_POLL_MS;
/** The file format this reader knows. */
export const FOREGROUND_VERSION = 1;

/** An app in front: its package and the activity its window event named. */
export type ForegroundApp = {package: string; activity: string};

export type ForegroundState =
  /** Helper's service is on; `app` is null until the first change since it started. */
  | {status: 'available'; app: ForegroundApp | null; at: number}
  /** No Helper, its service off, or a file that does not read: `reason` says which, for the log. */
  | {status: 'not-available'; reason: string};

/** The reasons of «not available», so a caller tells them apart without matching text. */
export const FOREGROUND_REASONS = {
  missing: 'no foreground file: Ink Tools Helper is not installed or its service was never on',
  off: 'the Ink Tools Helper service is off',
  unreadable: 'the foreground file does not read',
} as const;

const notAvailable = (reason: string): ForegroundState => ({status: 'not-available', reason});
const NAME = /^[A-Za-z0-9_.$]{1,200}$/;

/** The state the file's text says; null text is no file. */
export function parseForeground(text: string | null): ForegroundState {
  if (text === null) {
    return notAvailable(FOREGROUND_REASONS.missing);
  }
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    return notAvailable(`${FOREGROUND_REASONS.unreadable}: not JSON`);
  }
  if (!raw || typeof raw !== 'object' || raw.v !== FOREGROUND_VERSION || typeof raw.at !== 'number') {
    return notAvailable(`${FOREGROUND_REASONS.unreadable}: not version ${FOREGROUND_VERSION}`);
  }
  if (raw.state === 'off') {
    return notAvailable(FOREGROUND_REASONS.off);
  }
  if (raw.state !== 'on') {
    return notAvailable(`${FOREGROUND_REASONS.unreadable}: no state`);
  }
  if (raw.package === undefined && raw.activity === undefined) {
    return {status: 'available', app: null, at: raw.at};
  }
  if (typeof raw.package !== 'string' || !NAME.test(raw.package) || typeof raw.activity !== 'string' || !NAME.test(raw.activity)) {
    return notAvailable(`${FOREGROUND_REASONS.unreadable}: no plain package and activity`);
  }
  return {status: 'available', app: {package: raw.package, activity: raw.activity}, at: raw.at};
}

/**
 * One read of the file through the plugin's reader, which answers null for no file. A read that
 * throws is «not available» with its reason, such as a missing `FILE:READ`.
 * shortcut: Helper uninstalled while its service is on leaves its last «on» file, read as available
 * until the file changes; upgrade with a check of the enabled services if a plugin ever acts wrongly on it.
 */
export async function readForeground(read: () => Promise<string | null>): Promise<ForegroundState> {
  try {
    return parseForeground(await read());
  } catch (error) {
    return notAvailable(`${FOREGROUND_REASONS.unreadable}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** The system apps a plugin may wait for in front, by package (the registry's `todo.app`, #764). */
export const SYSTEM_APPS = {todo: REGISTRY.todoApp.package} as const;

/** Whether `app` is in front in this state: false when Helper is not available. */
export function inFront(state: ForegroundState, app: string): boolean {
  return state.status === 'available' && state.app?.package === app;
}

const same = (a: ForegroundState, b: ForegroundState) =>
  a.status === 'available' && b.status === 'available'
    ? a.app?.package === b.app?.package && a.app?.activity === b.app?.activity
    : a.status === b.status;

export interface ForegroundWatch {
  /** One read now; calls `onChange` when the state changed. */
  check(): Promise<ForegroundState>;
  stop(): void;
}

export interface ForegroundWatchOptions {
  read: () => Promise<string | null>;
  /** Called with the first state read, then on each change, with the one before. */
  onChange: (next: ForegroundState, previous: ForegroundState | null) => void;
  /** The plugin's `nativeTimers`, which tick with no view open; JS timers stop then (#283). */
  timers: ActionTimers;
  pollMs?: number;
}

/** Reads the file every `pollMs` and reports each change of the app in front or of Helper's state. */
export function watchForeground({read, onChange, timers, pollMs = FOREGROUND_POLL_MS}: ForegroundWatchOptions): ForegroundWatch {
  let last: ForegroundState | null = null;
  let reading: Promise<ForegroundState> | null = null;
  const watch: ForegroundWatch = {
    check() {
      // One read at a time: a slow read is joined, never run twice.
      if (reading) {
        return reading;
      }
      reading = readForeground(read).then(next => {
        reading = null;
        if (last === null || !same(last, next)) {
          const previous = last;
          last = next;
          onChange(next, previous);
        }
        return next;
      });
      return reading;
    },
    stop() {
      timers.clearInterval(handle);
    },
  };
  const handle = timers.setInterval(() => {
    watch.check();
  }, pollMs);
  watch.check();
  return watch;
}
