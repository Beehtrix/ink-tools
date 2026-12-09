/**
 * A device round's limit on the To-Do module (owner D176 A, #423): the provider and the tablet store
 * seen through one Todoist project, so a round's sync and «Remove What Account Sync Wrote» reach
 * only that project, its subprojects and the tablet lists of their names, never the person's own
 * tasks. `BridgeSettings.todoistProject` names the project; the round's `settings` action sets it.
 */
import type {DeviceTaskStore, TaskProvider} from './tasks';
import {listNameOf} from './tasks';
import {PARENT_SEPARATOR} from './titles';

/** Whether a tablet list name is the project or one of its subprojects (`parent ❯ child`). */
export function inProject(project: string, list: string | null | undefined): boolean {
  return typeof list === 'string' && (list === project || list.startsWith(`${project}${PARENT_SEPARATOR}`));
}

/**
 * The provider limited to the project: its tasks and lists only. `get`, `update`, `remove` and `move`
 * stay as they are: the sync reaches them only for a task it listed, or a link made from one.
 */
export function scopedProvider(provider: TaskProvider, project: string): TaskProvider {
  const scoped: TaskProvider = {
    ...provider,
    list: async () => (await provider.list()).filter(t => inProject(project, listNameOf(t.list))),
  };
  if (provider.lists) {
    const lists = provider.lists;
    scoped.lists = async () => (await lists.call(provider)).filter(l => inProject(project, l.name));
  }
  return scoped;
}

/**
 * The tablet store limited to the project's lists. `repair` is left out: it reads every row of the
 * table to mend older builds' rows, and a round must not touch rows outside the project. Its read is
 * no longer the whole table, so a row it misses, such as one moved out of the project, is never a
 * purge (#676).
 */
export function scopedStore(store: DeviceTaskStore, project: string): DeviceTaskStore {
  const {repair: _whole, readsWholeTable: _all, ...rest} = store;
  const scoped: DeviceTaskStore = {
    ...rest,
    list: async () => (await store.list()).filter(t => inProject(project, t.list)),
  };
  if (store.lists) {
    const lists = store.lists;
    scoped.lists = async () => (await lists.call(store)).filter(l => inProject(project, l.name));
  }
  return scoped;
}
