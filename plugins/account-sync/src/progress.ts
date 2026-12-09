/**
 * How far a sync pass got, how long each step took, and where it last failed (#675). sync-core
 * reports the Calendar's and the To-Do's steps with their totals.
 * The view redraws at most once a second, or when the step changes: each frame costs an e-ink
 * refresh.
 */
import {refusalOf} from '@ink-tools/sync-core';
import type {ModuleId, ProgressSink, RefusalReason, SyncStep} from '@ink-tools/sync-core';

/** Where a step happens: the module, what it does and the service, absent for the tablet alone. */
export type StepPlace = Pick<SyncStep, 'module' | 'action' | 'provider'>;

/** The last failure of a pass, shown until a pass ends with no error (#675). */
export interface LastError {
  at: number;
  module: ModuleId;
  /** The step whose call failed; absent when the run holds an error no call threw, such as a missing calendar. */
  place?: StepPlace;
  /** Why the service refused the call, when the person can act on it (#676). */
  reason?: RefusalReason;
}

/** The shortest gap between two redraws of the same step. */
export const PROGRESS_REDRAW_MS = 1000;

const keyOf = (p: StepPlace) => [p.module, p.provider, p.action].filter(Boolean).join(' ');

/** A failed call: when, at which step, and why when the person can act on it. */
export interface Failure {
  at: number;
  place: StepPlace;
  reason?: RefusalReason;
}

export interface PassTracker {
  /** Takes sync-core's steps (`CalendarModule.progress`, `TodoModule.progress`). */
  sink: ProgressSink;
  /** Times a part of the pass that is not a step of a module, such as reading the settings. */
  phase(name: string): void;
  /** Records a failed call at the step that runs now, with what it threw. */
  failed(error?: unknown): void;
  /** The failures of this pass, the last one last. */
  failures(): Failure[];
  /** Ends the timing and returns the log line: each step's time and items, in the order they ran. */
  finish(): string;
  /** The whole pass's time as `finish` measured it, for Test Mode's Last Sync (#768); 0 before it. */
  total(): number;
}

export function createPassTracker(now: () => number, publish: (step: SyncStep) => void): PassTracker {
  const started = now();
  let total = 0;
  const order: string[] = [];
  const ms = new Map<string, number>();
  const items = new Map<string, number>();
  let currentKey: string | undefined;
  let current: SyncStep | undefined;
  let since = started;
  let shownAt = -Infinity;
  const failures: Failure[] = [];

  const enter = (key: string) => {
    if (key === currentKey) {return;}
    const at = now();
    if (currentKey !== undefined) {ms.set(currentKey, (ms.get(currentKey) ?? 0) + at - since);}
    if (!ms.has(key)) {order.push(key);}
    ms.set(key, ms.get(key) ?? 0);
    currentKey = key;
    since = at;
  };

  return {
    sink(step) {
      const key = keyOf(step);
      const changed = key !== currentKey;
      enter(key);
      if (step.done > 0) {items.set(key, (items.get(key) ?? 0) + 1);}
      current = step;
      const at = now();
      if (changed || step.done === step.total || at - shownAt >= PROGRESS_REDRAW_MS) {
        shownAt = at;
        publish(step);
      }
    },
    phase(name) {
      enter(name);
      current = undefined;
    },
    failed(error) {
      if (current) {
        const reason = refusalOf(error);
        failures.push({at: now(), place: {module: current.module, action: current.action, provider: current.provider}, ...(reason ? {reason} : {})});
      }
    },
    failures: () => failures,
    finish() {
      enter('');
      const parts = order
        .filter(key => key !== '')
        .map(key => {
          const n = items.get(key);
          return `${key} ${ms.get(key)} ms${n ? `, ${n} item${n === 1 ? '' : 's'}` : ''}`;
        });
      total = now() - started;
      return `[Bridge] timing: ${[...parts, `total ${total} ms`].join('; ')}`;
    },
    total: () => total,
  };
}

/** `target` with each method recording a failure at the step that runs now; sync-core sets the step. */
export function watched<T extends object>(target: T, tracker: PassTracker): T {
  const out = {...target} as Record<string, unknown>;
  for (const [name, method] of Object.entries(target)) {
    if (typeof method !== 'function') {continue;}
    out[name] = (...args: unknown[]) => {
      try {
        const result = (method as (...a: unknown[]) => unknown).apply(target, args);
        return result instanceof Promise
          ? result.catch(e => {
              tracker.failed(e);
              throw e;
            })
          : result;
      } catch (e) {
        tracker.failed(e);
        throw e;
      }
    };
  }
  return out as T;
}

/**
 * The error a pass leaves: its last failed call, else the first module whose run holds an error;
 * none when every run is clean, which clears the one an earlier pass left.
 */
export function lastErrorOf(
  failures: Failure[],
  runs: {module: ModuleId; at: number; errors: string[]}[],
): LastError | undefined {
  const failedRun = runs.find(r => r.errors.length);
  if (!failedRun) {return undefined;}
  const last = failures[failures.length - 1];
  return last
    ? {at: last.at, module: last.place.module, place: last.place, ...(last.reason ? {reason: last.reason} : {})}
    : {at: failedRun.at, module: failedRun.module};
}
