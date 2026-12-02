import {applySync, createTodoistProvider, todoistCache} from '../src';

/** A fake `/sync` that answers each request with the next answer and logs what was asked (#680). */
function syncing(answers: unknown[], fail = new Set<number>()) {
  const asked: {url: string; body: Record<string, unknown>}[] = [];
  const fetch = async (url: string, init: {method: string; headers: Record<string, string>; body?: string}) => {
    expect(init.headers.Authorization).toBe('Bearer t');
    asked.push({url: `${init.method} ${url}`, body: init.body ? JSON.parse(init.body) : {}});
    const n = asked.length - 1;
    if (fail.has(n)) return {ok: false, status: 503, json: async () => ({}), text: async () => ''};
    return {ok: true, status: 200, json: async () => answers[n], text: async () => ''};
  };
  return {asked, fetch};
}

const task = (id: string, content: string, extra: Record<string, unknown> = {}) => ({id, content, project_id: 'p1', ...extra});
const inbox = {id: 'p1', name: 'Inbox', inbox_project: true};

describe('Todoist incremental sync (#680)', () => {
  test('reads in full once, then asks only for the changes since its token', async () => {
    const {asked, fetch} = syncing([
      {sync_token: 's1', full_sync: true, items: [task('1', 'Buy milk'), task('2', 'Call the bank')], projects: [inbox]},
      {sync_token: 's2', full_sync: false, items: [task('2', 'Call the bank today'), task('3', 'New')], projects: []},
    ]);
    const cache = todoistCache();
    const provider = createTodoistProvider({token: 't', fetch, cache});
    expect((await provider.list()).map(t => t.title)).toEqual(['Buy milk', 'Call the bank']);
    expect((await provider.list()).map(t => t.title)).toEqual(['Buy milk', 'Call the bank today', 'New']);
    expect(asked.map(a => a.url)).toEqual(['POST https://api.todoist.com/api/v1/sync', 'POST https://api.todoist.com/api/v1/sync']);
    expect(asked.map(a => a.body)).toEqual([
      {sync_token: '*', resource_types: ['items', 'projects']},
      {sync_token: 's1', resource_types: ['items', 'projects']},
    ]);
  });

  test('a deleted or completed task and a deleted project leave the cache', () => {
    const cache = todoistCache();
    applySync(cache, {sync_token: 's1', full_sync: true, items: [task('1', 'a'), task('2', 'b'), task('3', 'c')], projects: [inbox, {id: 'p2', name: 'Home'}]});
    applySync(cache, {sync_token: 's2', items: [task('1', 'a', {is_deleted: true}), task('2', 'b', {checked: true})], projects: [{id: 'p2', name: 'Home', is_deleted: true}]});
    expect([...cache.items.keys()]).toEqual(['3']);
    expect([...cache.projects.keys()]).toEqual(['p1']);
    expect(cache.syncToken).toBe('s2');
  });

  test('a full sync replaces what the cache held', () => {
    const cache = todoistCache();
    applySync(cache, {sync_token: 's1', full_sync: true, items: [task('1', 'a')], projects: [inbox]});
    applySync(cache, {sync_token: 's2', full_sync: true, items: [task('2', 'b')], projects: []});
    expect([...cache.items.keys()]).toEqual(['2']);
    expect(cache.projects.size).toBe(0);
  });

  test('an offline pass fails closed: the cache and its token stay, and the next pass asks again from them', async () => {
    const {asked, fetch} = syncing(
      [
        {sync_token: 's1', full_sync: true, items: [task('1', 'Buy milk')], projects: [inbox]},
        null,
        {sync_token: 's2', items: [], projects: []},
      ],
      new Set([1]),
    );
    const cache = todoistCache();
    const provider = createTodoistProvider({token: 't', fetch, cache});
    await provider.list();
    await expect(provider.list()).rejects.toThrow(/HTTP 503/);
    expect(cache.syncToken).toBe('s1');
    expect([...cache.items.keys()]).toEqual(['1']);
    expect((await provider.list()).map(t => t.title)).toEqual(['Buy milk']);
    expect(asked[2].body.sync_token).toBe('s1');
  });

  test('an answer with no token is refused and changes nothing', () => {
    const cache = todoistCache();
    applySync(cache, {sync_token: 's1', full_sync: true, items: [task('1', 'a')], projects: []});
    expect(() => applySync(cache, {full_sync: true, items: [], projects: []})).toThrow(/sync_token/);
    expect([...cache.items.keys()]).toEqual(['1']);
  });

  test('another token starts over with a full read', async () => {
    const cache = todoistCache();
    applySync(cache, {sync_token: 's9', full_sync: true, items: [task('9', 'old account')], projects: []});
    cache.account = 'other';
    const {asked, fetch} = syncing([{sync_token: 's1', full_sync: true, items: [task('1', 'a')], projects: [inbox]}]);
    const provider = createTodoistProvider({token: 't', fetch, cache});
    expect((await provider.list()).map(t => t.remoteId)).toEqual(['1']);
    expect(asked[0].body.sync_token).toBe('*');
  });

  test('the lists come from the same cache, subprojects named with their parent', async () => {
    const {fetch} = syncing([{sync_token: 's1', full_sync: true, items: [], projects: [inbox, {id: 'p2', name: 'Casa'}, {id: 'p3', name: 'Cozinha', parent_id: 'p2'}]}]);
    const provider = createTodoistProvider({token: 't', fetch, cache: todoistCache()});
    expect((await provider.lists!()).map(l => l.name)).toEqual(['Inbox', 'Casa', 'Casa ❯ Cozinha']);
  });
});
