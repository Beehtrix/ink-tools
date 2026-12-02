/**
 * Smart Pen's timers on its native ticks (#298): a `setTimeout` stops while no Smart Pen view
 * shows, which is always while the pen writes, so the shapes clock, Real-Time Text's idle timer and
 * the gestures' timers run on the `SmartPenTicks` module through sn-adapter's `nativeTimers`.
 */
import {nativeTimers, timerWait, type ActionTimers} from '@ink-tools/sn-adapter/official';
import {TICKS_MODULE} from './actions';

export type OneShot = {set(run: () => void, ms: number): unknown; clear(timer: unknown): void};

/** A one-shot timer over `timers`: it runs once, after `ms`, unless cleared first. */
export function oneShot(timers: ActionTimers): OneShot {
  return {
    set(run, ms) {
      const handle = timers.setInterval(() => {
        timers.clearInterval(handle);
        run();
      }, Math.max(1, ms));
      return handle;
    },
    clear: handle => timers.clearInterval(handle),
  };
}

/** The native ticks, read when first used, so a test that never starts a timer needs no module. */
const ticks = () => nativeTimers(TICKS_MODULE);

export const NATIVE_ONE_SHOT: OneShot = {
  set: (run, ms) => oneShot(ticks()).set(run, ms),
  clear: handle => oneShot(ticks()).clear(handle),
};

/** Resolves after `ms` on the native ticks. */
export const nativeSleep = (ms: number): Promise<void> => timerWait(ticks(), ms);
