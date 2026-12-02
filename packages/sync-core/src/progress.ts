/**
 * What a sync pass does now (#675): the step and how far it got, so Account Sync's view shows
 * «Sending to Google, 12 of 40» with a bar, and the log times each step. The pass calls the sink;
 * the plugin decides how often the screen redraws.
 */
import type {ModuleId, ProviderId} from './settings';

/**
 * Fix older tablet rows, read a service, send tablet edits to it, write its items to the tablet, or
 * remove what Account Sync wrote from the tablet (#685).
 */
export type SyncAction = 'repair' | 'read' | 'send' | 'write' | 'remove';

export interface SyncStep {
  module: ModuleId;
  action: SyncAction;
  /** The service read, sent to, or whose items are written; absent for the tablet's own repair. */
  provider?: ProviderId;
  done: number;
  /** How many items the step handles, known before it starts; absent while unknown. */
  total?: number;
}

export type ProgressSink = (step: SyncStep) => void;

/** Counts one more item of the step that `startStep` began. */
export type Tick = () => void;

/** Reports `step` at 0 of `total` and returns the tick that counts each item it finishes. */
export function startStep(
  sink: ProgressSink | undefined,
  step: Omit<SyncStep, 'done' | 'total'>,
  total?: number,
): Tick {
  if (!sink) return () => {};
  let done = 0;
  sink({...step, done, total});
  return () => sink({...step, done: ++done, total});
}
