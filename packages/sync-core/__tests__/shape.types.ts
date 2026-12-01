import type {DeviceEvent, TodoTask} from '@ink-tools/sn-adapter';
import type {CalendarEvent, DeviceTask} from '../src';

/**
 * The adapter and sync-core stay independent, so each keeps its own copy of two row types (#86).
 * A type check, not a Jest test (#302): `tsc` fails this file when a field is added to, removed from
 * or retyped on one side only, as each pair must be assignable both ways. A test-only import; no
 * source file of sync-core imports the adapter.
 */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

export const eventsMatch: Same<CalendarEvent, DeviceEvent> = true;
export const tasksMatch: Same<DeviceTask, TodoTask> = true;
