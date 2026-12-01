/**
 * How far a sync pass got, how long each step took, and where it last failed (#675). sync-core
 * reports the Calendar's steps with their totals; the To-Do's come from `stepped`, around the
 * Todoist provider and the tablet's To-Do, without a total until sync-core counts them too.
 * The view redraws at most once a second, or when the step changes: each frame costs an e-ink
 * refresh.
 */
import type {ModuleId, ProgressSink, ProviderId, SyncAction, SyncStep} from '@ink-tools/sync-core';

/** Where a step happens: the module, what it does and the service, absent for the tablet alone. */
export type StepPlace = Pick<SyncStep, 'module' | 'action' | 'provider'>;

/** The last failure of a pass, shown until a pass ends with no error (#675). */
export interface LastError {
  at: number;
  module: ModuleId;
  /** The step whose call failed; absent when the run holds an error no call threw, such as a missing calendar. */
  place?: StepPlace;
}

/** The shortest gap between two redraws of the same step. */
export const PROGRESS_REDRAW_MS = 1000;

const keyOf = (p: StepPlace) => [p.module, p.provider, p.action].filter(Boolean).join(' ');

export interface PassTracker {
  /** Takes sync-core's steps (`CalendarModule.progress`). */
  sink: ProgressSink;
  /** Times a part of the pass that is not a step of a module, such as reading the settings. */
  phase(name: string): void;
  /** Records a failed call at the step that runs now. */
  failed(): void;
  /** The failures of this pass, the last one last. */
  failures(): {at: number; place: StepPlace}[];
  /** Ends the timing and returns the log line: each step's time and items, in the order they ran. */
  finish(): string;
}

export function createPassTracker(now: () => number, publish: (step: SyncStep) => void): PassTracker {
  const started = now();
  const order: string[] = [];
  const ms = new Map<string, number>();
  const items = new Map<string, number>();
  let currentKey: string | undefined;
  let current: SyncStep | undefined;
  let since = started;
  let shownAt = -Infinity;
  const failures: {at: number; place: StepPlace}[] = [];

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
    failed() {
      if (current) {
        failures.push({at: now(), place: {module: current.module, action: current.action, provider: current.provider}});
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
      return `[Bridge] timing: ${[...parts, `total ${now() - started} ms`].join('; ')}`;
    },
  };
}

type Async = (...args: never[]) => Promise<unknown>;

/**
 * `target` with each named method reporting its step to `tracker`: the step at the call, one item
 * more when it ends, and a failure when it throws. Every other property stays as it is.
 */
export function stepped<T extends object>(
  target: T,
  tracker: PassTracker,
  places: Partial<Record<keyof T, StepPlace>>,
): T {
  const done = new Map<string, number>();
  const out = {...target} as Record<string, unknown>;
  for (const [name, place] of Object.entries(places) as [string, StepPlace][]) {
    const method = (target as Record<string, unknown>)[name];
    if (typeof method !== 'function') {continue;}
    out[name] = async (...args: unknown[]) => {
      const key = keyOf(place);
      tracker.sink({...place, done: done.get(key) ?? 0});
      try {
        return await (method as Async).apply(target, args as never[]);
      } catch (e) {
        tracker.failed();
        throw e;
      } finally {
        done.set(key, (done.get(key) ?? 0) + 1);
        tracker.sink({...place, done: done.get(key)!});
      }
    };
  }
  return out as T;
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
              tracker.failed();
              throw e;
            })
          : result;
      } catch (e) {
        tracker.failed();
        throw e;
      }
    };
  }
  return out as T;
}

const place = (module: ModuleId, action: SyncAction, provider?: ProviderId): StepPlace => ({module, action, provider});

/** The To-Do's steps: Todoist's reads and sends, the tablet's reads, repair and writes. */
export const TODO_PROVIDER_STEPS = {
  list: place('todo', 'read', 'todoist'),
  get: place('todo', 'read', 'todoist'),
  create: place('todo', 'send', 'todoist'),
  update: place('todo', 'send', 'todoist'),
  remove: place('todo', 'send', 'todoist'),
};

export const TODO_STORE_STEPS = {
  list: place('todo', 'read'),
  repair: place('todo', 'repair'),
  create: place('todo', 'write', 'todoist'),
  update: place('todo', 'write', 'todoist'),
  remove: place('todo', 'write', 'todoist'),
};

/**
 * The error a pass leaves: its last failed call, else the first module whose run holds an error;
 * none when every run is clean, which clears the one an earlier pass left.
 */
export function lastErrorOf(
  failures: {at: number; place: StepPlace}[],
  runs: {module: ModuleId; at: number; errors: string[]}[],
): LastError | undefined {
  const failedRun = runs.find(r => r.errors.length);
  if (!failedRun) {return undefined;}
  const last = failures[failures.length - 1];
  return last ? {at: last.at, module: last.place.module, place: last.place} : {at: failedRun.at, module: failedRun.module};
}
