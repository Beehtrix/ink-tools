/**
 * Test Mode's scope (#768, which replaced the device round's project of #423, owner D176 A): the
 * provider and the tablet store seen through the test project, so a sync and «Remove What Account
 * Sync Wrote» reach only that project, its subprojects and the tablet lists of their names, never
 * the person's own tasks; Calendar sees only the calendars of the test name. The test name is
 * `testObjectName` in `services.json`, the one inkctl's sandboxes also use (#297).
 */
import type {CalendarProvider} from './calendar';
import services from './services.json';
import type {DeviceTaskStore, RemoteList, TaskContent, TaskProvider} from './tasks';
import {listNameOf} from './tasks';
import {PARENT_SEPARATOR} from './titles';

/** The Todoist project and the calendars Test Mode syncs (`services.json`). */
export const TEST_OBJECT_NAME: string = services.testObjectName;
/** The most open tasks Todoist keeps in one project. */
export const TODOIST_PROJECT_TASKS_MAX: number = services.todoistProjectTasksMax;
/** The tasks «Fill Test Project» adds at each press. */
export const TEST_FILL_TASKS: number = services.testFillTasks;

/** Whether a tablet list name is the project or one of its subprojects (`parent ❯ child`). */
export function inProject(project: string, list: string | null | undefined): boolean {
  return typeof list === 'string' && (list === project || list.startsWith(`${project}${PARENT_SEPARATOR}`));
}

/** The service holds no project of the test name, so a Test Mode pass reads and writes nothing. */
export class TestProjectMissing extends Error {
  constructor(readonly project: string) {
    super(`the test project «${project}» is not in Todoist; Fill Test Project makes it`);
    this.name = 'TestProjectMissing';
  }
}

/** The project itself among the service's lists: a top-level list of that name. */
const projectOf = (lists: RemoteList[], project: string): RemoteList | undefined =>
  lists.find(l => !l.inbox && l.name === project && l.parent === undefined);

/**
 * The provider limited to the project: its tasks and lists only. A service whose lists hold no such
 * project fails the pass with `TestProjectMissing` before anything is read or written, so a test
 * pass never reads the person's empty scope as «every test task was deleted». `get`, `update`,
 * `remove` and `move` stay as they are: the sync reaches them only for a task it listed, or a link
 * made from one.
 */
export function scopedProvider(provider: TaskProvider, project: string): TaskProvider {
  const lists = provider.lists;
  const scoped: TaskProvider = {
    ...provider,
    list: async () => {
      if (lists && !projectOf(await lists.call(provider), project)) throw new TestProjectMissing(project);
      return (await provider.list()).filter(t => inProject(project, listNameOf(t.list)));
    },
  };
  if (lists) {
    scoped.lists = async () => (await lists.call(provider)).filter(l => inProject(project, l.name));
  }
  return scoped;
}

/**
 * The tablet store limited to the project's lists. `repair` is left out: it reads every row of the
 * table to mend older builds' rows, and a test pass must not touch rows outside the project. Its read
 * is no longer the whole table, so a row it misses, such as one moved out of the project, is never a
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

/**
 * A calendar service limited to the calendars of the test name (#768). The Calendar pass removes,
 * reads back and sends only for calendars its sources list, so an event of another calendar, or a
 * new tablet event whose default calendar is not a test one, is never written.
 */
export function scopedCalendarProvider(provider: CalendarProvider, name: string): CalendarProvider {
  return {
    listCalendars: async () => (await provider.listCalendars()).filter(c => c.name === name),
    listEvents: (calendarId, window) => provider.listEvents(calendarId, window),
  };
}

/** Fill would pass Todoist's tasks per project; nothing was written. */
export class TestProjectFull extends Error {
  constructor(readonly held: number, readonly adding: number, readonly max: number) {
    super(`the test project holds ${held} tasks, and ${adding} more would pass Todoist's ${max} per project`);
    this.name = 'TestProjectFull';
  }
}

/** A synthetic task's title, numbered after the tasks the project holds. */
export const testTaskTitle = (n: number): string => `Test task ${n}`;

/** What Fill and Clear did: the tasks written, and each one that failed. */
export interface TestProjectResult {
  done: number;
  errors: string[];
}

/**
 * «Fill Test Project» (#768): `count` synthetic tasks in the test project itself, the project made
 * first when the service has none. Past `max` tasks in the project it refuses before any write.
 */
export async function fillTestProject(
  provider: TaskProvider,
  project: string,
  count: number,
  title: (n: number) => string = testTaskTitle,
  max: number = TODOIST_PROJECT_TASKS_MAX,
): Promise<TestProjectResult> {
  if (!provider.lists || !provider.createList) throw new Error('the service cannot list its projects');
  const found = projectOf(await provider.lists(), project);
  const held = found ? (await provider.list()).filter(t => listNameOf(t.list) === project).length : 0;
  if (held + count > max) throw new TestProjectFull(held, count, max);
  const target = found ?? (await provider.createList(project));
  const result: TestProjectResult = {done: 0, errors: []};
  for (let i = 1; i <= count; i++) {
    const content: TaskContent = {title: title(held + i), detail: '', due: null, completed: false};
    try {
      await provider.create(content, target.remoteId);
      result.done++;
    } catch (e) {
      result.errors.push(`create ${content.title}: ${(e as Error).message}`);
    }
  }
  return result;
}

/**
 * «Clear Test Project» (#768): removes every open task of the project and its subprojects, read
 * through `scopedProvider`, so no other task is ever reached. The project itself stays.
 */
export async function clearTestProject(provider: TaskProvider, project: string): Promise<TestProjectResult> {
  const result: TestProjectResult = {done: 0, errors: []};
  for (const task of await scopedProvider(provider, project).list()) {
    try {
      await provider.remove(task.remoteId);
      result.done++;
    } catch (e) {
      result.errors.push(`remove ${task.remoteId}: ${(e as Error).message}`);
    }
  }
  return result;
}
