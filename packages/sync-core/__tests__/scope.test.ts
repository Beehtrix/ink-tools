/** Test Mode's one Todoist project (#768, before it #423's round): the sync and the removal reach nothing else. */
import {
  CalendarProvider,
  DeviceList,
  DeviceTask,
  DeviceTaskStore,
  RemoteList,
  RemoteTask,
  TaskContent,
  TaskProvider,
  TEST_FILL_TASKS,
  TEST_OBJECT_NAME,
  TestProjectFull,
  TestProjectMissing,
  TODOIST_PROJECT_TASKS_MAX,
  clearTestProject,
  fillTestProject,
  inProject,
  removeImportedTasks,
  scopedCalendarProvider,
  scopedProvider,
  scopedStore,
  syncTasks,
} from '../src';

const ROUND = 'Round';
const c = (title: string): TaskContent => ({title, detail: '', due: null, completed: false});
const list = (remoteId: string, name: string, inbox = false): RemoteList => ({remoteId, name, own: name, inbox});
const INBOX = list('in', 'Inbox', true);
const ROUND_LIST = list('p1', ROUND);
const SUB = {...list('p2', `${ROUND} ❯ Sub`), own: 'Sub', parent: ROUND};
const OWN = list('p3', 'Home');

function world() {
  const log: string[] = [];
  let n = 1;
  const remote: RemoteTask[] = [
    {...c('round task'), remoteId: 'r1', modified: 1, list: ROUND_LIST},
    {...c('sub task'), remoteId: 'r2', modified: 1, list: SUB},
    {...c('own remote task'), remoteId: 'r3', modified: 1, list: OWN},
    {...c('inbox task'), remoteId: 'r4', modified: 1, list: INBOX},
  ];
  const device: DeviceTask[] = [
    {...c('own tablet task'), localId: 'mine', modified: 9, deleted: false, list: 'Home'},
    {...c('own task, no list'), localId: 'mine2', modified: 9, deleted: false, list: null},
    {...c('own copy from the service'), localId: 'inktoolsrt-old', modified: 9, deleted: false, list: 'Home'},
  ];
  const deviceLists: DeviceList[] = [{localId: 'g1', name: 'Home', deleted: false, modified: 1}];
  const provider: TaskProvider = {
    list: async () => remote,
    get: async id => remote.find(t => t.remoteId === id) ?? null,
    create: async x => {
      log.push(`create remote ${x.title}`);
      return {...x, remoteId: `r${n++}`, modified: 1, list: INBOX};
    },
    update: async (id, x) => Object.assign(remote.find(t => t.remoteId === id)!, x),
    remove: async id => {
      log.push(`remove remote ${id}`);
    },
    lists: async () => [INBOX, ROUND_LIST, SUB, OWN],
    createList: async name => {
      log.push(`create project ${name}`);
      return list(`made${n++}`, name);
    },
    renameList: async () => {},
    archiveList: async id => {
      log.push(`archive project ${id}`);
    },
    move: async () => {},
  };
  const store: DeviceTaskStore = {
    list: async () => device,
    create: async (x, l, remoteId) => {
      log.push(`create local ${x.title}`);
      const t = {...x, localId: `inktoolsrt-${remoteId}`, modified: 1, deleted: false, list: l && !l.inbox ? l.name : null};
      device.push(t);
      return t;
    },
    update: async (id, x) => Object.assign(device.find(t => t.localId === id)!, x),
    remove: async id => {
      device.find(t => t.localId === id)!.deleted = true;
      log.push(`remove local ${id}`);
    },
    repair: async () => {
      log.push('repair every row');
      return {moved: {}, found: []};
    },
    fromService: t => t.localId.startsWith('inktoolsrt-'),
    lists: async () => deviceLists,
    createList: async name => {
      log.push(`create list ${name}`);
      const l = {localId: `made${n++}`, name, deleted: false, modified: 1};
      deviceLists.push(l);
      return l;
    },
    renameList: async () => {},
    removeList: async id => {
      log.push(`remove list ${id}`);
    },
    move: async () => {},
  };
  return {provider, store, device, log};
}

test('a list name is in the project when it is the project or a subproject of it', () => {
  expect(inProject(ROUND, ROUND)).toBe(true);
  expect(inProject(ROUND, `${ROUND} ❯ Sub`)).toBe(true);
  expect(inProject(ROUND, `${ROUND}s`)).toBe(false);
  expect(inProject(ROUND, null)).toBe(false);
  expect(inProject(ROUND, undefined)).toBe(false);
});

test('a scoped sync pulls only the project, sends no tablet task outside it and runs no repair', async () => {
  const w = world();
  const out = await syncTasks(scopedProvider(w.provider, ROUND), scopedStore(w.store, ROUND), [], {sendTabletOnly: true}, []);
  expect(out.errors).toEqual([]);
  expect(w.log).toEqual(['create list Round', 'create list Round ❯ Sub', 'create local round task', 'create local sub task']);
});

test('the same sync with no scope reaches the whole account, which is what the scope keeps a round from', async () => {
  const w = world();
  await syncTasks(w.provider, w.store, [], {sendTabletOnly: true}, []);
  expect(w.log).toContain('create local own remote task');
  expect(w.log).toContain('create remote own tablet task');
  expect(w.log).toContain('repair every row');
});

test('a scoped removal takes only the project rows Account Sync wrote, never a row outside it', async () => {
  const w = world();
  await syncTasks(scopedProvider(w.provider, ROUND), scopedStore(w.store, ROUND), [], {sendTabletOnly: false}, []);
  w.log.length = 0;
  const out = await removeImportedTasks(scopedStore(w.store, ROUND), []);
  expect(out.removed).toBe(2);
  expect(w.log.sort()).toEqual(['remove local inktoolsrt-r1', 'remove local inktoolsrt-r2']);
  expect(w.device.find(t => t.localId === 'inktoolsrt-old')!.deleted).toBe(false);
});

describe('Test Mode (#768)', () => {
  test('a scoped pass with no test project on the service fails before it reads or writes anything', async () => {
    const w = world();
    w.provider.lists = async () => [INBOX, OWN];
    await expect(scopedProvider(w.provider, ROUND).list()).rejects.toBeInstanceOf(TestProjectMissing);
    await expect(syncTasks(scopedProvider(w.provider, ROUND), scopedStore(w.store, ROUND), [], {sendTabletOnly: true}, [])).rejects.toThrow(
      /not in Todoist; Fill Test Project makes it/,
    );
    expect(w.log).toEqual([]);
  });

  test('a subproject of the test name alone is not the test project', async () => {
    const w = world();
    w.provider.lists = async () => [INBOX, SUB, OWN];
    await expect(scopedProvider(w.provider, ROUND).list()).rejects.toBeInstanceOf(TestProjectMissing);
  });

  test('Fill adds numbered tasks to the project itself, after the ones it holds', async () => {
    const w = world();
    const made: string[] = [];
    w.provider.create = async (x, listId) => {
      made.push(`${x.title} in ${listId}`);
      return {...x, remoteId: 'new', modified: 1};
    };
    const out = await fillTestProject(w.provider, ROUND, 2, n => `Test task ${n}`);
    expect(out).toEqual({done: 2, errors: []});
    expect(made).toEqual(['Test task 2 in p1', 'Test task 3 in p1']);
  });

  test('Fill makes the test project first when the service has none', async () => {
    const w = world();
    w.provider.lists = async () => [INBOX, OWN];
    const out = await fillTestProject(w.provider, ROUND, 1, n => `Test task ${n}`);
    expect(out.done).toBe(1);
    expect(w.log).toEqual([`create project ${ROUND}`, 'create remote Test task 1']);
  });

  test("Fill refuses past Todoist's tasks per project and writes nothing", async () => {
    const w = world();
    const fill = fillTestProject(w.provider, ROUND, TEST_FILL_TASKS, n => `Test task ${n}`, TEST_FILL_TASKS);
    await expect(fill).rejects.toBeInstanceOf(TestProjectFull);
    await expect(fill).rejects.toThrow(`the test project holds 1 tasks, and ${TEST_FILL_TASKS} more would pass Todoist's ${TEST_FILL_TASKS} per project`);
    expect(w.log).toEqual([]);
  });

  test("Fill up to Todoist's limit is allowed: 1 held and 299 more is 300", async () => {
    const w = world();
    const out = await fillTestProject(w.provider, ROUND, TODOIST_PROJECT_TASKS_MAX - 1, n => `t${n}`);
    expect(out.done).toBe(TODOIST_PROJECT_TASKS_MAX - 1);
  });

  test('Clear removes the tasks of the project and its subprojects, and no other', async () => {
    const w = world();
    const out = await clearTestProject(w.provider, ROUND);
    expect(out).toEqual({done: 2, errors: []});
    expect(w.log.sort()).toEqual(['remove remote r1', 'remove remote r2']);
  });

  test('Calendar in Test Mode lists only the calendars of the test name', async () => {
    const provider: CalendarProvider = {
      listCalendars: async () => [
        {calendarId: 'own', name: 'Home'},
        {calendarId: 'test', name: TEST_OBJECT_NAME},
      ],
      listEvents: async () => [],
    };
    expect(await scopedCalendarProvider(provider, TEST_OBJECT_NAME).listCalendars()).toEqual([{calendarId: 'test', name: TEST_OBJECT_NAME}]);
  });

  test('the test name and the limits come from services.json', () => {
    expect(TEST_OBJECT_NAME).toBe('teste ink-tools');
    expect(TODOIST_PROJECT_TASKS_MAX).toBe(300);
    expect(TEST_FILL_TASKS).toBe(20);
  });
});
