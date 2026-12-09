import {HttpFetch, requireHttps} from './http';
import services from './services.json';
import {ListFull, RemoteList, RemoteTask, TaskContent, TaskList, TaskProvider} from './tasks';
import {cutsOf, DEFAULT_TITLE_MARKS, listPath, readTabletTitle, sameName, serviceName, tabletTitle, type TitleMarks} from './titles';

/**
 * Todoist as a TaskProvider, over the REST API v1 (https://developer.todoist.com/api/v1/).
 * `fetch` is injected so the unit tests run with no network and no token; the token comes from the
 * owner's secure store at runtime and never from the repository.
 * Not yet run against a live account: the owner verifies it on the Mac (issue #44).
 */
export interface TodoistOptions {
  token: string;
  fetch: HttpFetch<{json(): Promise<unknown>; text(): Promise<string>}>;
  baseUrl?: string;
  /**
   * Kept by the caller between passes: with it, the tasks and projects are read through the Sync
   * API's `POST /sync`, which after the first pass answers only what changed (#680).
   */
  cache?: TodoistCache;
  /**
   * The marks titles are shown with, and the earlier sets a title may still carry until the next
   * pass rewrites it (#681); #680's set when absent.
   */
  titles?: TitleSettings;
}

/** The title marks now, and the sets titles were written with before a change (#681). */
export interface TitleSettings {
  marks: TitleMarks;
  earlier?: readonly TitleMarks[];
}

const DEFAULT_TITLES: TitleSettings = {marks: DEFAULT_TITLE_MARKS};

/**
 * The account's open tasks and projects as the last `/sync` left them, with the token that asks for
 * the changes since (#680). It lives in memory, like the task links, so a restart reads in full once.
 */
export interface TodoistCache {
  /** The API token the cache was read with; another token starts over. */
  account?: string;
  syncToken?: string;
  items: Map<string, TodoistTask>;
  projects: Map<string, TodoistProject>;
}

export const todoistCache = (): TodoistCache => ({items: new Map(), projects: new Map()});

/** What `POST /sync` answers for `items` and `projects` (https://developer.todoist.com/api/v1/#tag/Sync). */
interface SyncAnswer {
  sync_token?: string;
  full_sync?: boolean;
  items?: (TodoistTask & {is_deleted?: boolean})[];
  projects?: TodoistProject[];
}

/**
 * Brings the cache to the answer: a full sync replaces it, an incremental one changes only the rows
 * it names; a deleted or completed task and a deleted project leave it. An answer with no token is
 * refused before anything changes, so the next pass asks again from the same point (#680).
 */
const HTTP_CLIENT_ERROR = {first: 400, past: 500};
/** The 4xx answers about the sign-in or the request rate, which a full read would meet as well. */
const HTTP_NOT_THE_TOKEN = new Set([401, 403, 429]);

/** An answer that refuses the sync token itself: a 4xx other than sign-in and rate (#764). */
const refusedToken = (status: number | undefined): boolean =>
  status !== undefined && status >= HTTP_CLIENT_ERROR.first && status < HTTP_CLIENT_ERROR.past && !HTTP_NOT_THE_TOKEN.has(status);

export function applySync(cache: TodoistCache, answer: SyncAnswer): void {
  if (typeof answer?.sync_token !== 'string' || !answer.sync_token) throw new Error('Todoist POST /sync answered with no sync_token');
  if (answer.full_sync) {
    cache.items.clear();
    cache.projects.clear();
  }
  for (const t of answer.items ?? []) {
    const id = String(t.id);
    if (t.is_deleted || t.checked) cache.items.delete(id);
    else cache.items.set(id, t);
  }
  for (const p of answer.projects ?? []) {
    if (p.is_deleted) cache.projects.delete(String(p.id));
    else cache.projects.set(String(p.id), p);
  }
  cache.syncToken = answer.sync_token;
}

interface TodoistTask {
  id: string;
  content: string;
  description?: string;
  checked?: boolean;
  due?: {date?: string; datetime?: string; is_recurring?: boolean; timezone?: string | null} | null;
  updated_at?: string | null;
  project_id?: string | null;
  /** 4 is the highest (P1), 1 the default (P4). */
  priority?: number;
  parent_id?: string | null;
  /** How many comments the task has; an attachment is a comment with a file (#680). */
  note_count?: number;
  /** The assignee's user id; null or absent when nobody is assigned. */
  responsible_uid?: string | null;
  /** A deadline apart from the due; the tablet shows its day only when there is no due (#680). */
  deadline?: {date?: string} | null;
  /** The task's label names, shown in the title when its marks show labels (#681). */
  labels?: string[];
}

/** A comment as API v1's `GET /comments` lists it; `file_attachment` is its file, when it has one. */
interface TodoistComment {
  content?: string;
  file_attachment?: unknown;
}

/** What a task's comments add to its tablet title (#680). */
export interface CommentCounts {
  comments: number;
  attachments: number;
}

/**
 * The marks of a task's comments: a comment with text counts as a comment, one with a file as an
 * attachment, so a comment with both counts in each (an assumption the owner may override, #680).
 */
export function commentCounts(list: TodoistComment[]): CommentCounts {
  return {
    comments: list.filter(c => typeof c.content === 'string' && c.content.trim() !== '').length,
    attachments: list.filter(c => c.file_attachment != null).length,
  };
}

interface TodoistProject {
  id: string;
  name: string;
  parent_id?: string | null;
  is_archived?: boolean;
  is_deleted?: boolean;
  /** API v1's flag; REST v2 called it `is_inbox_project`. */
  inbox_project?: boolean;
  is_inbox_project?: boolean;
}

/**
 * A project as the tablet files it: by name, the Inbox marked (#212); a subproject's name shows its
 * parent's first, `Casa ❯ Cozinha` (#680).
 */
export function projectList(p: TodoistProject, parent?: string): TaskList {
  return {name: listPath(p.name, parent), inbox: p.inbox_project === true || p.is_inbox_project === true};
}

/** Every open project as a list, each subproject named with its parent (#680). */
export function projectLists(projects: TodoistProject[]): RemoteList[] {
  const open = projects.filter(p => p.is_archived !== true && p.is_deleted !== true);
  const names = new Map(open.map(p => [String(p.id), p.name]));
  return open.map(p => {
    const parent = p.parent_id ? names.get(String(p.parent_id)) : undefined;
    return {...projectList(p, parent), remoteId: String(p.id), own: p.name, ...(parent === undefined ? {} : {parent})};
  });
}

/** `YYYY-MM-DD` of the epoch ms in the device's own zone, the day the tablet shows (#679). */
export function localDate(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The due's time of day, when it has one: REST v2's `datetime`, or API v1's `date` with a time. */
function dueTime(due: TodoistTask['due']): string | null {
  return due?.datetime ?? (due?.date?.includes('T') ? due.date : null);
}

/** The due's local time of day, `HH:MM`, when it has one (#681). */
function localTime(due: TodoistTask['due']): string | undefined {
  const time = dueTime(due);
  const ms = time ? Date.parse(time) : NaN;
  if (Number.isNaN(ms)) return undefined;
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/**
 * The due as epoch ms: a time as given, a date-only due as local noon of that day (#679). A time in
 * another zone (a `Z` or an offset, with the due's `timezone`) is read as that instant, so the
 * tablet shows the device's own day for it (#680).
 */
function dueMs(due: TodoistTask['due']): number | null {
  const time = dueTime(due);
  if (time) {
    const ms = Date.parse(time);
    return Number.isNaN(ms) ? null : ms;
  }
  return dayMs(due?.date);
}

/** A `YYYY-MM-DD` day as local noon: noon keeps the same local day from UTC-12 to UTC+11. */
function dayMs(date: string | undefined): number | null {
  const day = date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date) : null;
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]), 12).getTime() : null;
}

/** The day the tablet shows: the due's, else the deadline's (#680). */
function shownMs(t: TodoistTask): number | null {
  return dueMs(t.due) ?? dayMs(t.deadline?.date);
}

/**
 * The task as the tablet holds it; `parent` is the parent task's name, for a subtask, and `counts`
 * its comments and attachments (#680).
 */
export function fromTodoist(t: TodoistTask, parent?: string, counts?: CommentCounts, titles: TitleSettings = DEFAULT_TITLES): RemoteTask {
  const modified = t.updated_at ? Date.parse(t.updated_at) : NaN;
  const parts = {name: t.content, priority: t.priority ?? 1, parent, recurring: t.due?.is_recurring === true, time: localTime(t.due), labels: t.labels, ...counts};
  return {
    remoteId: String(t.id),
    title: tabletTitle(parts, titles.marks),
    detail: t.description ?? '',
    due: shownMs(t),
    completed: t.checked === true,
    modified: Number.isNaN(modified) ? 0 : modified,
  };
}

/**
 * The create body. The tablet keeps a date only, so a due goes as the local `due_date`, never with
 * the time of day the tablet's date picker happened to store (#679). A null due clears the date.
 * The title's priority group is read; a new task is a plain top-level task (#680).
 */
export function toTodoistBody(c: TaskContent, titles: TitleSettings = DEFAULT_TITLES): Record<string, unknown> {
  const title = readTabletTitle(c.title, false, titles.marks, titles.earlier);
  const {name, overflow} = serviceName(title.name, services.todoistNameMax);
  const body: Record<string, unknown> = {content: name, description: withOverflow(overflow, c.detail)};
  if (title.priority > 1) body.priority = title.priority;
  if (c.due === null) body.due_string = 'no date';
  else body.due_date = localDate(c.due);
  return body;
}

/** A name's part past Todoist's 500 goes to the top of the description (#680). */
function withOverflow(overflow: string, detail: string): string {
  return overflow ? (detail ? `${overflow}\n${detail}` : overflow) : detail;
}

/**
 * The update body: only what the tablet changed (#679). The title's marks and parent are views and
 * never sent; its name goes unless it is the Todoist name or its start (the tablet's 199 cut), and
 * its priority group when it differs (#680). The due goes only when its local day changed and never
 * for a recurring task, whose `due.string` a new date would replace and end; a Todoist time of day
 * is kept on the new day. A task with a deadline only shows the deadline's day: a new day there
 * sets the due and keeps the deadline, and clearing it sends nothing, as the deadline stays (#680).
 * An empty body means nothing to write.
 */
export function updateBody(before: TodoistTask, c: TaskContent, titles: TitleSettings = DEFAULT_TITLES): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const shown = {time: localTime(before.due) !== undefined, labels: Boolean(before.labels?.length)};
  const title = readTabletTitle(c.title, Boolean(before.parent_id), titles.marks, titles.earlier, shown);
  const cuts = cutsOf([titles.marks, ...(titles.earlier ?? [])]);
  const {name, overflow} = sameName(title.name, before.content, cuts) ? {name: before.content, overflow: ''} : serviceName(title.name, services.todoistNameMax);
  if (name !== before.content) body.content = name;
  const detail = withOverflow(overflow, c.detail);
  if (detail !== (before.description ?? '')) body.description = detail;
  if (title.priority !== (before.priority ?? 1)) body.priority = title.priority;
  if (before.due?.is_recurring) return body;
  const was = shownMs(before);
  if (c.due === null) {
    if (dueMs(before.due) !== null) body.due_string = 'no date';
  } else if (was === null || localDate(c.due) !== localDate(was)) {
    // shortcut: the time of day is kept in the device's zone, which is the task's own zone time
    // unless a daylight-saving change falls between the two zones; send the due's `timezone` too
    // if a device round shows a task one hour off.
    if (was !== null && dueTime(before.due)) {
      const time = new Date(was);
      const day = new Date(c.due);
      day.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), 0);
      body.due_datetime = day.toISOString().replace(/\.\d{3}Z$/, 'Z');
    } else {
      body.due_date = localDate(c.due);
    }
  }
  return body;
}

/**
 * The account the token is signed in to (#433), from API v1's `GET /user` with the same token: its
 * email, with the name before it when both are there. A failed read throws with the HTTP status only.
 */
export async function fetchTodoistAccount(opts: TodoistOptions): Promise<string> {
  const base = requireHttps(opts.baseUrl ?? services.todoistApi, 'Todoist base URL');
  const res = await opts.fetch(`${base}/user`, {method: 'GET', headers: {Authorization: `Bearer ${opts.token}`}});
  if (!res.ok) throw new Error(`Todoist GET /user failed with HTTP ${res.status}`);
  const user = (await res.json()) as {email?: unknown; full_name?: unknown} | null;
  const email = typeof user?.email === 'string' ? user.email.trim() : '';
  const name = typeof user?.full_name === 'string' ? user.full_name.trim() : '';
  if (!email) throw new Error('Todoist GET /user answered with no email');
  return name && name !== email ? `${name} (${email})` : email;
}

/** The `error_tag` of a refused request's JSON body; undefined when the body says none. */
async function errorTag(res: {text(): Promise<string>}): Promise<string | undefined> {
  try {
    const tag = (JSON.parse(await res.text()) as {error_tag?: unknown} | null)?.error_tag;
    return typeof tag === 'string' ? tag : undefined;
  } catch {
    return undefined;
  }
}

export function createTodoistProvider(opts: TodoistOptions): TaskProvider {
  const base = requireHttps(opts.baseUrl ?? services.todoistApi, 'Todoist base URL');
  const enc = encodeURIComponent; // an id is one path segment, never a path (#81)
  const titles = opts.titles ?? DEFAULT_TITLES;
  const call = async (method: string, path: string, body?: unknown, allow404 = false) => {
    const res = await opts.fetch(`${base}${path}`, {
      method,
      headers: {Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (allow404 && res.status === 404) return null;
    if (!res.ok) {
      // A project at Todoist's task cap refuses a new task with this tag (#676).
      if ((await errorTag(res)) === services.todoistListFullTag) {
        throw new ListFull(`Todoist ${method} ${path} failed with HTTP ${res.status}: the project holds the most tasks Todoist allows`);
      }
      throw Object.assign(new Error(`Todoist ${method} ${path} failed with HTTP ${res.status}`), {status: res.status});
    }
    return res.status === 204 ? null : ((await res.json()) as unknown);
  };
  const getRaw = async (id: string) => (await call('GET', `/tasks/${enc(id)}`, undefined, true)) as TodoistTask | null;
  /** Its comment marks, read only for a task that has comments (#680). */
  const counts = async (t: TodoistTask): Promise<CommentCounts | undefined> =>
    t.note_count ? commentCounts(await all<TodoistComment>(`/comments?task_id=${enc(String(t.id))}`)) : undefined;
  /** The task with its parent's name, read once for a subtask outside a list (#680). */
  const read = async (t: TodoistTask) => {
    const parent = t.parent_id ? await getRaw(String(t.parent_id)) : null;
    return fromTodoist(t, parent?.content, await counts(t), titles);
  };
  /**
   * Only tasks with no assignee or assigned to the account's own user sync (#680). The user's id is
   * read once, and only when a task has an assignee, so an account with no shared project pays no
   * request for it.
   */
  let ownId: Promise<string> | null = null;
  const mine = async (t: TodoistTask) => {
    if (!t.responsible_uid) return true;
    ownId ??= (call('GET', '/user') as Promise<{id?: unknown} | null>).then(u => {
      if (u?.id === undefined || u.id === null) throw new Error('Todoist GET /user answered with no id');
      return String(u.id);
    });
    return String(t.responsible_uid) === (await ownId);
  };
  const setChecked = async (id: string, completed: boolean, wasCompleted: boolean) => {
    if (completed !== wasCompleted) await call('POST', `/tasks/${enc(id)}/${completed ? 'close' : 'reopen'}`);
  };

  /** Every item of a paginated list endpoint. */
  const all = async <T>(path: string): Promise<T[]> => {
    const out: T[] = [];
    let cursor: string | null = null;
    do {
      const join = path.includes('?') ? '&' : '?';
      const page = (await call('GET', `${path}${cursor ? `${join}cursor=${encodeURIComponent(cursor)}` : ''}`)) as {
        results: T[];
        next_cursor?: string | null;
      };
      out.push(...page.results);
      cursor = page.next_cursor ?? null;
    } while (cursor);
    return out;
  };

  /**
   * The open tasks and projects: from `POST /sync` with the cache, else the paginated REST lists. A
   * failed request throws and leaves the cache as it was, so the pass fails closed and the next one
   * asks again from the same token (#680).
   */
  const snapshot = async (): Promise<{tasks: TodoistTask[]; projects: TodoistProject[]}> => {
    const cache = opts.cache;
    if (!cache) {
      const projects = await all<TodoistProject>('/projects');
      return {tasks: await all<TodoistTask>('/tasks'), projects};
    }
    if (cache.account !== opts.token) {
      cache.items.clear();
      cache.projects.clear();
      cache.syncToken = undefined;
      cache.account = opts.token;
    }
    const ask = async (token: string) => (await call('POST', '/sync', {sync_token: token, resource_types: ['items', 'projects']})) as SyncAnswer;
    let answer: SyncAnswer;
    try {
      answer = await ask(cache.syncToken ?? '*');
    } catch (error) {
      // A token Todoist refuses (#764): drop it and read in full once, in this pass. Only an
      // incremental request, and not a sign-in (401, 403) or rate (429) answer, which a full read
      // would meet as well; a second refusal throws, so a pass never loops.
      if (!cache.syncToken || !refusedToken((error as {status?: number}).status)) throw error;
      answer = await ask('*');
    }
    applySync(cache, answer);
    return {tasks: [...cache.items.values()], projects: [...cache.projects.values()]};
  };

  return {
    async list() {
      const {tasks: listed, projects: rows} = await snapshot();
      const projects = new Map(projectLists(rows).map(p => [p.remoteId, {name: p.name, inbox: p.inbox} as TaskList]));
      const names = new Map(listed.map(t => [String(t.id), t.content]));
      const out: RemoteTask[] = [];
      for (const t of listed) {
        if (!(await mine(t))) continue;
        const list = t.project_id ? projects.get(String(t.project_id)) : undefined;
        const task = fromTodoist(t, t.parent_id ? names.get(String(t.parent_id)) : undefined, await counts(t), titles);
        out.push(list ? {...task, list} : task);
      }
      return out;
    },
    async get(remoteId) {
      // A task now assigned to someone else reads as gone, so it leaves the tablet (#680).
      const t = await getRaw(remoteId);
      return t && (await mine(t)) ? read(t) : null;
    },
    async create(c, listId) {
      const t = (await call('POST', '/tasks', {...toTodoistBody(c, titles), ...(listId ? {project_id: listId} : {})})) as TodoistTask;
      await setChecked(String(t.id), c.completed, false);
      return {...fromTodoist(t, undefined, undefined, titles), completed: c.completed};
    },
    async update(remoteId, c) {
      const before = await getRaw(remoteId);
      if (!before || !(await mine(before))) return null;
      const body = updateBody(before, c, titles);
      // Nothing but the done state changed, such as a recurring task ticked: `close` alone (#679).
      const t = Object.keys(body).length
        ? ((await call('POST', `/tasks/${enc(remoteId)}`, body, true)) as TodoistTask | null)
        : before;
      if (!t) return null;
      await setChecked(remoteId, c.completed, before.checked === true);
      return {...(await read(t)), completed: c.completed};
    },
    async remove(remoteId) {
      await call('DELETE', `/tasks/${enc(remoteId)}`, undefined, true);
    },
    // The lists both ways (#680): projects are created at the top level, renamed by their own name,
    // and archived, never deleted.
    async lists() {
      return projectLists(opts.cache ? (await snapshot()).projects : await all<TodoistProject>('/projects'));
    },
    async createList(name) {
      const p = (await call('POST', '/projects', {name})) as TodoistProject;
      return projectLists([p])[0];
    },
    async renameList(remoteId, name) {
      await call('POST', `/projects/${enc(remoteId)}`, {name});
    },
    async archiveList(remoteId) {
      await call('POST', `/projects/${enc(remoteId)}/archive`);
    },
    async move(remoteId, listId) {
      await call('POST', `/tasks/${enc(remoteId)}/move`, {project_id: listId});
    },
  };
}
