/**
 * Account Sync's automatic sync (#28, #764): sync-core's one scheduler bound to this plugin. A pass
 * is the runner's (`sync.ts`); the pace is the saved `todoIntervals`, the fast one only while the
 * To-Do module is on; the network check is `BridgeFiles.networkState`, the call Lasso Actions uses
 * too. `index.js` feeds it three signals: the To-Do app in front, from Ink Tools Helper (#771); a
 * tablet edit (`providerWatch.ts`, #296); and each saved change of the settings. Without Helper the
 * To-Do never reads as in front, so the background interval alone runs.
 */
import {
  defaultSettings,
  startScheduler,
  todoIntervalsOf,
  type BridgeSettings,
  type PassResult,
  type SchedulerPace,
  type SchedulerTimers,
  type SyncScheduler,
} from '@ink-tools/sync-core';
import {inFront, SYSTEM_APPS, type ForegroundState} from '@ink-tools/sn-adapter/official';
import {callFiles, type TextFiles} from './files';
import type {SyncDevice, SyncRunner, SyncSnapshot} from './sync';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** The pace the saved settings set: the fast one only while the To-Do module is on. */
export function paceOf(settings: BridgeSettings): SchedulerPace {
  const intervals = todoIntervalsOf(settings);
  return {
    backgroundMs: intervals.backgroundMinutes * MINUTE,
    fastMs: settings.modules.todo ? intervals.openSeconds * SECOND : null,
  };
}

/** The pace from the settings file; an unreadable file throws, so the scheduler keeps its pace. */
export async function readPace(load: SyncDevice['loadSettings']): Promise<SchedulerPace> {
  const read = await load();
  if (!read.ok) {
    throw new Error(read.message);
  }
  return paceOf(read.value);
}

/** A pass that could not start or ended with an error is `failed`, so the next one waits longer. */
export const passResult = (snapshot: SyncSnapshot): PassResult =>
  snapshot.problem || snapshot.lastError ? 'failed' : 'ok';

/** Whether the tablet's network is up; a refused or missing call throws, which counts as online. */
export async function deviceOnline(files?: TextFiles): Promise<boolean> {
  const state = await callFiles(f => {
    if (!f.networkState) {
      throw new Error('this build has no networkState');
    }
    return f.networkState();
  }, files);
  if (!state.ok) {
    throw new Error(state.message);
  }
  return state.value.online;
}

/** Whether the tablet's To-Do app is in front: false without Ink Tools Helper. */
export const todoInFront = (state: ForegroundState): boolean => inFront(state, SYSTEM_APPS.todo);

export interface AutoSyncOptions {
  runner: SyncRunner;
  /** `nativeTimers`, which tick with no view open (#283). */
  timers: SchedulerTimers;
  pace: () => Promise<SchedulerPace>;
  online?: () => Promise<boolean>;
  now?: () => number;
  log?: (line: string) => void;
}

/**
 * Starts the automatic sync: the load pass now, which never probes (`PassOptions.load`), then the
 * pace of the saved settings, the defaults until they read.
 */
export function startAutoSync({runner, timers, pace, online, now = Date.now, log = console.log}: AutoSyncOptions): SyncScheduler {
  return startScheduler(
    {
      run: reason => runner.syncNow(reason === 'start' ? {load: true} : undefined).then(passResult),
      pace,
      timers,
      now,
      online,
      log: line => log(`[Bridge] auto sync: ${line}`),
    },
    paceOf(defaultSettings()),
  );
}
