/**
 * The field-by-field merge (#769): the generic rule, then To-Do through the fake Todoist, with the
 * links and the deleted record a pass keeps in the state file (#765).
 */
import {conflictLine, mergeFields, MergeField, mergeValue} from '../src/merge';
import {runTodoModule} from '../src/run';
import {noDeletedRows} from '../src/state';
import {createTodoistProvider, todoistCache} from '../src/todoist';
import {fakeTodoist} from '../testing/todoist';
import {memoryTablet} from '../testing/tablet';

describe('one field', () => {
  const base = {value: 'a'};
  test.each([
    ['changed on neither side', 'a', 'a', true, {from: 'remote', conflict: false}],
    ['changed on the local side only', 'b', 'a', false, {from: 'local', conflict: false}],
    ['changed on the remote side only', 'a', 'b', true, {from: 'remote', conflict: false}],
    ['changed to the same value on both sides', 'b', 'b', true, {from: 'remote', conflict: false}],
    ['changed on both sides, the local side later', 'b', 'c', true, {from: 'local', conflict: true}],
    ['changed on both sides, the remote side later or at the same time', 'b', 'c', false, {from: 'remote', conflict: true}],
  ] as const)('%s', (_, local, remote, localNewer, choice) => {
    expect(mergeValue(local, remote, localNewer, base)).toEqual(choice);
  });

  test('with no known base, a difference is a conflict the later side wins, and equal values are none', () => {
    expect(mergeValue('b', 'c', true)).toEqual({from: 'local', conflict: true});
    expect(mergeValue('b', 'c', false)).toEqual({from: 'remote', conflict: true});
    expect(mergeValue('b', 'b', true)).toEqual({from: 'remote', conflict: false});
  });

  test('a null value is a value: cleared on one side, it is cleared on the other', () => {
    expect(mergeValue<number | null>(null, 5, false, {value: 5})).toEqual({from: 'local', conflict: false});
  });
});

describe('every field of an item', () => {
  type Item = {name: string; start: number; end: number; extra: string};
  const FIELDS: MergeField<Item>[] = [
    {name: 'name', keys: ['name'], show: i => JSON.stringify(i.name)},
    {name: 'time', keys: ['start', 'end'], show: i => `${i.start}-${i.end}`},
  ];
  const base: Item = {name: 'a', start: 1, end: 2, extra: 'base'};

  test('each field from the side that changed it; the rest of the item is the remote one', () => {
    const out = mergeFields(FIELDS, {...base, name: 'b', extra: 'local'}, {...base, start: 3, end: 4, extra: 'remote'}, false, base);
    expect(out).toEqual({merged: {name: 'b', start: 3, end: 4, extra: 'remote'}, conflicts: []});
  });

  test('the keys of one field move together, never one side\'s start with the other\'s end', () => {
    const out = mergeFields(FIELDS, {...base, start: 5, end: 6}, {...base, start: 1, end: 9}, true, base);
    expect(out.merged).toMatchObject({start: 5, end: 6});
    expect(out.conflicts).toEqual([{field: 'time', kept: 'local', lost: '1-9'}]);
  });

  test('a conflict keeps the older value, whichever side it is on', () => {
    const local = {...base, name: 'b'};
    const remote = {...base, name: 'c'};
    expect(mergeFields(FIELDS, local, remote, false, base).conflicts).toEqual([{field: 'name', kept: 'remote', lost: '"b"'}]);
    expect(mergeFields(FIELDS, local, remote, true, base).conflicts).toEqual([{field: 'name', kept: 'local', lost: '"c"'}]);
  });

  test('the inputs are left as they were', () => {
    const local = {...base, name: 'b'};
    const remote = {...base, start: 3};
    mergeFields(FIELDS, local, remote, false, base);
    expect(local).toEqual({...base, name: 'b'});
    expect(remote).toEqual({...base, start: 3});
  });

  test('the log line names the field, the item, the side kept and the older value', () => {
    const line = conflictLine({field: 'date', kept: 'remote', lost: 'no date'}, 'Pay "rent"', {local: "the tablet's", remote: "the service's"});
    expect(line).toBe(`Changed on both sides: kept the service's date of "Pay \\"rent\\""; the tablet's was no date`);
  });
});

describe('a To-Do task through Todoist (#769)', () => {
  const NOW = 1_800_000_000_000;
  /** Local noon of a day, as the provider reads a Todoist date. */
  const noon = (day: number) => new Date(2026, 11, day, 12).getTime();

  async function linked() {
    const todoist = fakeTodoist({items: [{id: '7', content: 'Pay rent', due: {date: '2026-12-10'}}]});
    const tablet = memoryTablet();
    const provider = createTodoistProvider({token: 't', fetch: todoist.fetch, cache: todoistCache()});
    const pass = (state: {links: Parameters<typeof runTodoModule>[1]; deleted: ReturnType<typeof noDeletedRows>}) =>
      runTodoModule({provider, store: tablet.store}, state.links, () => NOW, {sendTabletOnly: true}, [], state.deleted);
    const first = await pass({links: [], deleted: noDeletedRows()});
    expect(tablet.open()).toMatchObject([{title: 'Pay rent', due: noon(10)}]);
    return {todoist, tablet, pass, first, row: tablet.rows[0]};
  }

  test('the title edited on the tablet and the date in Todoist: both are kept on both sides', async () => {
    const {todoist, tablet, pass, first, row} = await linked();
    Object.assign(row, {title: 'Pay rent today', modified: NOW - 1});
    todoist.edit({id: '7', due: {date: '2026-12-20'}, updated_at: new Date(NOW).toISOString()});

    const next = await pass(first);
    expect(todoist.items.get('7')).toMatchObject({content: 'Pay rent today', due: {date: '2026-12-20'}});
    expect(tablet.open()).toMatchObject([{title: 'Pay rent today', due: noon(20)}]);
    expect(next.run.warnings).toEqual([]);
    expect(next.run.errors).toEqual([]);

    // The link now holds the merged task: the next pass sends nothing.
    const sent = todoist.log.commands.length;
    await pass(next);
    expect(todoist.log.commands.length).toBe(sent);
  });

  test('the date edited on both sides: the later edit wins and the log keeps the older date', async () => {
    const {todoist, tablet, pass, first, row} = await linked();
    Object.assign(row, {due: noon(15), modified: NOW - 1});
    todoist.edit({id: '7', due: {date: '2026-12-20'}, updated_at: new Date(NOW).toISOString()});

    const next = await pass(first);
    expect(tablet.open()).toMatchObject([{due: noon(20)}]);
    expect(todoist.items.get('7')?.due).toEqual({date: '2026-12-20'});
    expect(next.run.warnings).toEqual([
      `Changed on both sides: kept the service's date of "Pay rent"; the tablet's was ${new Date(noon(15)).toISOString()}`,
    ]);
  });

  test('the same, the tablet later: Todoist takes the tablet date and the log keeps the Todoist one', async () => {
    const {todoist, tablet, pass, first, row} = await linked();
    Object.assign(row, {due: noon(15), modified: NOW});
    todoist.edit({id: '7', due: {date: '2026-12-20'}, updated_at: new Date(NOW - 1).toISOString()});

    const next = await pass(first);
    expect(todoist.items.get('7')?.due).toEqual({date: '2026-12-15'});
    expect(tablet.open()).toMatchObject([{due: noon(15)}]);
    expect(next.run.warnings).toEqual([
      `Changed on both sides: kept the tablet's date of "Pay rent"; the service's was ${new Date(noon(20)).toISOString()}`,
    ]);
  });

  test('both sides made the same edit: nothing is sent and nothing is logged', async () => {
    const {todoist, pass, first, row} = await linked();
    Object.assign(row, {title: 'Pay the rent', modified: NOW});
    todoist.edit({id: '7', content: 'Pay the rent'});
    const sent = todoist.log.commands.length;

    const next = await pass(first);
    expect(todoist.log.commands.length).toBe(sent);
    expect(next.run.warnings).toEqual([]);
  });
});
