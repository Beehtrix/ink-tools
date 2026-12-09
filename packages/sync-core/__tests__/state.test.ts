/**
 * The state file's codec (#765): every module's state reads back as it was written, no file is the
 * in-memory start of version 1, and a malformed field stops the read instead of acting on it.
 */
import {BridgeState} from '../src/run';
import {bridgeStateCodec, initialBridgeState, SYNC_STATE_VERSION, syncMode} from '../src/state';
import {accountKey, todoistCache, todoistCacheCodec} from '../src/todoist';

const full: BridgeState = {
  calendar: {
    lastSync: 1_800_000_000_000,
    sourceSync: {google: 1_800_000_000_000, icloud: 1_799_000_000_000},
    baseline: [{eventId: 'e1', calendarId: 'work', title: 'Standup', content: '', start: 10, end: 20, allDay: false, modified: 5}],
  },
  links: [
    {remoteId: '7', localId: 'l1', fingerprint: '["Pay rent","",null,false]', origin: 'service', list: 'Casa', seen: true},
    {remoteId: '8', localId: 'l2', fingerprint: '["Call","",null,false]', list: null},
  ],
  listLinks: [{remoteId: 'p2', localId: 'g2', name: 'Casa'}],
  firstLinked: {todo: 1_790_000_000_000, calendar: 1_791_000_000_000},
  deleted: {remote: ['9'], local: ['l3']},
  outbox: [{uuid: 'u1', command: {type: 'item_add', temp_id: 'u0', args: {content: 'New'}}, localId: 'l4', fingerprint: '["New","",null,false]', remoteId: '10'}],
  digest: {links: [{remoteId: 'saved-1', localId: 'd1', fingerprint: '["A saved page"]'}]},
};

test('To-Do, Calendar and Digest state read back as they were written', () => {
  const written = JSON.parse(JSON.stringify(bridgeStateCodec.encode(full)));
  expect(bridgeStateCodec.decode(written)).toEqual(full);
});

test('no file is the in-memory start of version 1: no link, so the first pass only pulls', () => {
  expect(SYNC_STATE_VERSION).toBe(1);
  expect(bridgeStateCodec.version).toBe(SYNC_STATE_VERSION);
  expect(bridgeStateCodec.empty()).toEqual(initialBridgeState());
  expect(initialBridgeState()).toEqual({calendar: {baseline: []}, links: [], firstLinked: {}});
});

test.each([
  ['a link with no local id', {...full, links: [{remoteId: '7', fingerprint: 'x'}]}, /state.links\[0\].localId is not a text/],
  ['a link of another origin', {...full, links: [{...full.links[0], origin: 'tablet'}]}, /origin is not "service"/],
  ['links that are not a list', {...full, links: {}}, /state.links is not a list/],
  ['a calendar row with no start', {...full, calendar: {baseline: [{...full.calendar.baseline[0], start: '10'}]}}, /baseline\[0\].start is not a number/],
  ['an outbox entry with no command', {...full, outbox: [{uuid: 'u1'}]}, /outbox\[0\].command is not an object/],
  ['a deleted record with ids that are numbers', {...full, deleted: {remote: [9], local: []}}, /deleted.remote\[0\] is not a text/],
  ['a first-link time that is text', {...full, firstLinked: {todo: 'yesterday'}}, /firstLinked.todo is not a number/],
  ['no state at all', null, /state is not an object/],
])('%s is refused', (_name, data, why) => {
  expect(() => bridgeStateCodec.decode(data)).toThrow(why);
});

test('fields the code does not know are dropped, never kept as state', () => {
  const decoded = bridgeStateCodec.decode({...full, extra: 'x', links: [{...full.links[0], token: 'secret'}]});
  expect(decoded).not.toHaveProperty('extra');
  expect(decoded.links[0]).not.toHaveProperty('token');
});

test('each mode keeps its own state: Test Mode while a round names its project', () => {
  expect(syncMode({})).toBe('normal');
  expect(syncMode({todoistProject: 'teste ink-tools'})).toBe('test');
});

describe('the Todoist cache file', () => {
  test('reads back with its token and items, and names the account by a digest, never the token', () => {
    const cache = todoistCache();
    cache.account = accountKey('a-secret-token');
    cache.syncToken = 's1';
    cache.items.set('7', {id: '7', content: 'Pay rent'});
    cache.projects.set('p1', {id: 'p1', name: 'Inbox', inbox_project: true});
    const text = JSON.stringify(todoistCacheCodec.encode(cache));
    expect(text).not.toContain('a-secret-token');
    expect(todoistCacheCodec.decode(JSON.parse(text))).toEqual(cache);
  });

  test('another token has another key; the same token the same one', () => {
    expect(accountKey('token-a')).toBe(accountKey('token-a'));
    expect(accountKey('token-a')).not.toBe(accountKey('token-b'));
  });

  test('items with no id are refused', () => {
    expect(() => todoistCacheCodec.decode({items: [{content: 'x'}], projects: []})).toThrow(/cache.items/);
  });
});
