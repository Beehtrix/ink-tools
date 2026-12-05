/** A device round's one Todoist project (#423, owner D176 A): the sync and the removal reach nothing else. */
import {
  DeviceList,
  DeviceTask,
  DeviceTaskStore,
  RemoteList,
  RemoteTask,
  TaskContent,
  TaskProvider,
  inProject,
  removeImportedTasks,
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
