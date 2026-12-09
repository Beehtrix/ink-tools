/**
 * The deleted record (#765): a row deleted on one side is never brought back by the next pass, even
 * while the other side still lists it, as Todoist did for a while after a delete (#370).
 */
import {runTodoModule} from '../src/run';
import {noDeletedRows} from '../src/state';
import {createTodoistProvider, todoistCache} from '../src/todoist';
import {fakeTodoist} from '../testing/todoist';
import {memoryTablet} from '../testing/tablet';

const NOW = 1_800_000_000_000;
const SEND = {sendTabletOnly: true};

function world() {
  const todoist = fakeTodoist({items: [{id: '7', content: 'Pay rent'}]});
  const tablet = memoryTablet();
  const provider = createTodoistProvider({token: 't', fetch: todoist.fetch, cache: todoistCache()});
  const pass = (state: {links: Parameters<typeof runTodoModule>[1]; deleted: ReturnType<typeof noDeletedRows>}) =>
    runTodoModule({provider, store: tablet.store}, state.links, () => NOW, SEND, [], state.deleted);
  return {todoist, tablet, pass};
}

test('a row deleted on the tablet is not pulled back while Todoist still lists it', async () => {
  const {todoist, tablet, pass} = world();
  const first = await pass({links: [], deleted: noDeletedRows()});
  expect(tablet.open().map(r => r.title)).toEqual(['Pay rent']);

  tablet.rows[0].deleted = true;
  const removed = await pass(first);
  expect(todoist.items.get('7')?.is_deleted).toBe(true);
  expect(removed.deleted.remote).toEqual(['7']);

  // Todoist's next read still lists the task: the record keeps it off the tablet.
  todoist.lagDelete('7');
  const next = await pass(removed);
  expect(tablet.open()).toEqual([]);
  expect(next.run.errors).toEqual([]);
  // Once Todoist no longer lists it, the record forgets it.
  expect(next.deleted.remote).toEqual(['7']);
  expect((await pass(next)).deleted.remote).toEqual([]);
});

test('a row removed from the tablet because Todoist deleted it is never sent back as a new task', async () => {
  const {todoist, tablet, pass} = world();
  const first = await pass({links: [], deleted: noDeletedRows()});
  const localId = tablet.rows[0].localId;

  todoist.items.get('7')!.is_deleted = true;
  todoist.edit({id: '7', is_deleted: true});
  const removed = await pass(first);
  expect(removed.deleted.local).toEqual([localId]);

  // The tablet's own sync brings the row back, open and unlinked.
  tablet.rows[0].deleted = false;
  tablet.rows[0].modified = NOW;
  const next = await pass(removed);
  expect(todoist.log.commands.filter(c => c.type === 'item_add')).toEqual([]);
  expect(next.deleted.local).toEqual([localId]);
});
