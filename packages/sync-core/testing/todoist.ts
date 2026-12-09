/**
 * A fake Todoist for the tests (#765), over API v1's two routes the provider uses: `POST /sync`
 * for reads (a full read with `*`, then only the changes since a token) and for commands, and the
 * REST reads `GET /tasks/<id>` and `GET /user`. Like Todoist, it skips a command whose `uuid` it
 * already ran and still maps its `temp_id` (API v1 › Sync overview). `loseNextAnswer` runs the next
 * command request and then fails its answer, as a dropped connection does.
 */
import services from '../src/services.json';

export const TODOIST_BASE = services.todoistApi;

/** What React Native's fetch throws with no network, which the fakes throw for a lost answer. */
export const NETWORK_FAILURE = 'Network request failed';

/** The HTTP statuses the fake answers with; from 400 up an answer is not `ok`. */
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;

type Item = {
  id: string;
  content: string;
  description: string;
  project_id: string;
  checked: boolean;
  is_deleted?: boolean;
  due: {date: string} | null;
  priority?: number;
  /** When the task last changed in Todoist; the fake leaves it unset unless a test gives it. */
  updated_at?: string;
};
type Project = {id: string; name: string; inbox_project?: boolean; is_archived?: boolean};
type Command = {type: string; uuid: string; temp_id?: string; args: Record<string, unknown>};
type Init = {method: string; body?: string};

const answer = (status: number, body: unknown) => ({
  ok: status < HTTP_BAD_REQUEST,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
  headers: {get: () => null},
});

/** An answer of every command in the request as `ok`: for a test that checks only what was sent. */
export function okCommands(init: Init, ids: Record<string, string> = {}) {
  const commands = (JSON.parse(init.body ?? '{}') as {commands?: Command[]}).commands ?? [];
  return answer(HTTP_OK, {
    sync_status: Object.fromEntries(commands.map(c => [c.uuid, 'ok'])),
    temp_id_mapping: Object.fromEntries(commands.flatMap(c => (c.temp_id ? [[c.temp_id, ids[c.temp_id] ?? `new-${c.temp_id}`]] : []))),
  });
}

export function fakeTodoist(start: {items?: Partial<Item>[]; projects?: Project[]} = {}) {
  const projects = new Map((start.projects ?? [{id: 'inbox', name: 'Inbox', inbox_project: true}]).map(p => [p.id, {...p}]));
  const inbox = [...projects.values()].find(p => p.inbox_project)?.id ?? 'inbox';
  const items = new Map<string, Item>();
  /** The version each item last changed at; a token names the version it was read at. */
  const changed = new Map<string, number>();
  let version = 0;
  let next = 1;
  const touch = (id: string) => changed.set(id, ++version);
  for (const i of start.items ?? []) {
    const id = i.id ?? `t${next++}`;
    items.set(id, {id, content: '', description: '', project_id: inbox, checked: false, due: null, ...i});
    touch(id);
  }
  /** Each uuid Todoist ran, with the id its create made. */
  const ran = new Map<string, string | undefined>();
  const log = {commands: [] as Command[], reads: [] as string[], requests: [] as string[], applied: 0};
  /** Deleted items the next read still lists as open, as Todoist did for a while after a delete (#370). */
  const lagging = new Set<string>();
  let lose = false;
  let refuse: {type: string; error: {error_tag: string; http_code: number; error: string}} | null = null;

  const run = (c: Command): string | undefined => {
    const id = String(c.args.id ?? '');
    const item = items.get(id);
    switch (c.type) {
      case 'item_add': {
        const made = `made${next++}`;
        const due = (c.args.due as Item['due']) ?? null;
        items.set(made, {id: made, content: String(c.args.content), description: String(c.args.description ?? ''), project_id: String(c.args.project_id ?? inbox), checked: false, due});
        touch(made);
        return made;
      }
      case 'project_add': {
        const made = `p${next++}`;
        projects.set(made, {id: made, name: String(c.args.name)});
        version++;
        return made;
      }
      case 'item_update':
        if (item) Object.assign(item, Object.fromEntries(Object.entries(c.args).filter(([k]) => k !== 'id')));
        break;
      case 'item_close':
        if (item) item.checked = true;
        break;
      case 'item_uncomplete':
        if (item) item.checked = false;
        break;
      case 'item_move':
        if (item) item.project_id = String(c.args.project_id);
        break;
      case 'item_delete':
        if (item) item.is_deleted = true;
        break;
      default:
        break;
    }
    if (item) touch(id);
    return undefined;
  };

  const sync = (body: {sync_token?: string; commands?: Command[]}) => {
    if (body.commands) {
      if (body.commands.length > services.todoistCommandsMax) return answer(HTTP_BAD_REQUEST, {error_tag: 'INVALID_ARGUMENT_VALUE'});
      const status: Record<string, unknown> = {};
      const mapping: Record<string, string> = {};
      for (const c of body.commands) {
        log.commands.push(c);
        if (!ran.has(c.uuid)) {
          if (refuse && refuse.type === c.type) {
            status[c.uuid] = refuse.error;
            refuse = null;
            continue;
          }
          // A later command of the batch may name an earlier create by its temp id.
          const resolved = typeof c.args.id === 'string' && mapping[c.args.id] ? {...c, args: {...c.args, id: mapping[c.args.id]}} : c;
          const target = items.get(String(resolved.args.id ?? ''));
          if ((c.type === 'item_update' || c.type === 'item_delete') && (!target || target.is_deleted)) {
            status[c.uuid] = {error_tag: 'ITEM_NOT_FOUND', http_code: HTTP_NOT_FOUND, error: 'Item not found'};
            continue;
          }
          ran.set(c.uuid, run(resolved));
          log.applied++;
        }
        const made = ran.get(c.uuid);
        if (c.temp_id && made) mapping[c.temp_id] = made;
        status[c.uuid] = 'ok';
      }
      if (lose) {
        lose = false;
        throw new Error(NETWORK_FAILURE);
      }
      return answer(HTTP_OK, {sync_status: status, temp_id_mapping: mapping});
    }
    const token = body.sync_token ?? '*';
    log.reads.push(token);
    const since = token === '*' ? -1 : Number(token.replace(/^v/, ''));
    const full = token === '*';
    const listed = [...items.values()].filter(i => lagging.has(i.id) || (full ? !i.is_deleted : (changed.get(i.id) ?? 0) > since));
    const out = listed.map(i => (lagging.has(i.id) ? {...i, is_deleted: false} : i));
    const read = version;
    // A lagging delete shows at the next read.
    lagging.forEach(touch);
    lagging.clear();
    return answer(HTTP_OK, {sync_token: `v${read}`, full_sync: full, items: out, projects: [...projects.values()]});
  };

  const fetch = async (url: string, init: Init) => {
    const path = url.replace(TODOIST_BASE, '');
    log.requests.push(`${init.method} ${path}`);
    if (init.method === 'POST' && path === '/sync') return sync(JSON.parse(init.body ?? '{}'));
    if (init.method === 'GET' && path === '/user') return answer(HTTP_OK, {id: 'u1', email: 'tester@example.com'});
    const task = /^\/tasks\/([^/?]+)$/.exec(path);
    if (init.method === 'GET' && task) {
      const item = items.get(decodeURIComponent(task[1]));
      return item && !item.is_deleted ? answer(HTTP_OK, item) : answer(HTTP_NOT_FOUND, {});
    }
    if (init.method === 'GET' && path.startsWith('/projects')) return answer(HTTP_OK, {results: [...projects.values()], next_cursor: null});
    if (init.method === 'GET' && path.startsWith('/tasks')) return answer(HTTP_OK, {results: [...items.values()].filter(i => !i.is_deleted && !i.checked), next_cursor: null});
    return answer(HTTP_NOT_FOUND, {});
  };

  return {
    fetch,
    items,
    projects,
    log,
    /** The open tasks Todoist holds. */
    open: () => [...items.values()].filter(i => !i.is_deleted && !i.checked),
    /** The next command request runs and then loses its answer. */
    loseNextAnswer: () => {
      lose = true;
    },
    /** The next command of this type is refused with this error. */
    refuseNext: (type: string, error: {error_tag: string; http_code: number; error: string}) => {
      refuse = {type, error};
    },
    /** A deleted item the next read still lists as open, as Todoist did for a while (#370). */
    lagDelete: (id: string) => {
      lagging.add(id);
    },
    /** A task added or edited in Todoist itself. */
    edit: (item: Partial<Item> & {id: string}) => {
      const was = items.get(item.id);
      items.set(item.id, {content: '', description: '', project_id: inbox, checked: false, due: null, ...was, ...item});
      touch(item.id);
    },
  };
}
