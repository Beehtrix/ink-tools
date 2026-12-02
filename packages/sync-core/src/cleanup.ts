/**
 * What happens to the rows Bridge wrote when a module is turned off (#89, owner decision D15 A).
 * Turning a module or a provider off keeps every row. The owner removes them only with the module's
 * «Remove what Bridge wrote» button in Settings, after a confirmation. The removal touches only rows
 * Bridge wrote: calendar rows tagged `task` (the store's `listOurs`) and To-Do tasks Bridge created
 * from the service. A task the owner wrote on the tablet stays, even when it was synced to the service.
 */
import {eventKey} from './calendar';
import type {CalendarEvent, DeviceCalendarStore, TimeWindow} from './calendar';
import type {DeviceTask, DeviceTaskStore, TaskLink} from './tasks';

/** Every time the device store can hold, so no row of ours is left outside the window. */
export const ALL_TIME: TimeWindow = {from: 0, to: Number.MAX_SAFE_INTEGER};

/** How many of the removal's rows are done, of how many, after each one (#685). */
export type RemovalProgress = (done: number, total: number) => void;

export interface CleanupResult {
  removed: number;
  /** One line per row that failed to go; the others are still removed. */
  errors: string[];
}

/**
 * Remove every calendar row Bridge wrote. Rows Bridge did not write are never listed, so never touched.
 * An event listed twice, as duplicated rows are (#218), is removed once: the store's remove takes every
 * row of the event.
 */
export async function removeCalendarRows(store: DeviceCalendarStore, progress?: RemovalProgress): Promise<CleanupResult> {
  const result: CleanupResult = {removed: 0, errors: []};
  // A row an older build wrote is listed only once it has its current shape (#28).
  if (store.repair) await store.repair();
  const events = [...new Map((await store.listOurs(ALL_TIME)).map(e => [eventKey(e), e])).values()];
  let done = 0;
  const removed = (e: CalendarEvent, err?: Error) => {
    if (err) result.errors.push(`remove ${e.title}: ${err.message}`);
    else result.removed++;
    progress?.(++done, events.length);
  };
  progress?.(0, events.length);
  if (store.removeAll) {
    await store.removeAll(events, removed);
    return result;
  }
  for (const e of events) {
    try {
      await store.remove(e.calendarId, e.eventId);
      removed(e);
    } catch (err) {
      removed(e, err as Error);
    }
  }
  return result;
}

export interface TaskCleanupResult extends CleanupResult {
  /** The links to store afterwards: the removed tasks' links are dropped, every other link stays. */
  links: TaskLink[];
}

/**
 * Soft-delete each To-Do task Bridge created from the service and drop its link. The proof is the
 * link's `origin: 'service'`, or the store's own mark on the row (`fromService`, #423), which a
 * restart keeps while the links in memory are lost. A task with neither, such as one the owner wrote
 * on the tablet or a link written before #89, stays with its link: without proof, nothing is
 * removed. The service is not touched: the module is off.
 */
export async function removeImportedTasks(store: DeviceTaskStore, links: TaskLink[], progress?: RemovalProgress): Promise<TaskCleanupResult> {
  const result: TaskCleanupResult = {removed: 0, errors: [], links: []};
  const tasks = await store.list();
  const byId = new Map(links.map(link => [link.localId, link]));
  const ours = (task: DeviceTask) => byId.get(task.localId)?.origin === 'service' || store.fromService?.(task) === true;
  const kept = new Set(tasks.filter(task => !ours(task)).map(task => task.localId));
  // A deleted task is already gone on the tablet; only its link is left to drop.
  const doomed = tasks.filter(task => !kept.has(task.localId) && !task.deleted);
  const titles = new Map(doomed.map(task => [task.localId, task.title]));
  let done = 0;
  const removed = (localId: string, err?: Error) => {
    if (err) {
      kept.add(localId);
      result.errors.push(`remove ${titles.get(localId)}: ${err.message}`);
    } else {
      result.removed++;
    }
    progress?.(++done, doomed.length);
  };
  progress?.(0, doomed.length);
  if (store.removeAll) {
    await store.removeAll(doomed.map(task => task.localId), removed);
  } else {
    for (const task of doomed) {
      try {
        await store.remove(task.localId);
        removed(task.localId);
      } catch (err) {
        removed(task.localId, err as Error);
      }
    }
  }
  // A link whose task the tablet no longer lists is kept, as before: nothing proves it is ours to drop.
  const live = new Set(tasks.map(task => task.localId));
  result.links = links.filter(link => kept.has(link.localId) || !live.has(link.localId));
  return result;
}
