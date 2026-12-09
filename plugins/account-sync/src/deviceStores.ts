/**
 * The tablet's Calendar and To-Do as sync-core's stores (#28, #29, #44), over `ContentRows`: the
 * four content-provider calls a native module answers. The row shapes and the write rules are
 * sn-adapter's descriptor and mappers; this file only joins them to the sync seams, so it is tested
 * with an in-memory table and no device. The native writer behind `ContentRows` builds on the
 * ContentResolver module of #43.
 *
 * Filters are plain column equality, or a list of row ids for a removal (#685); the window and the
 * row match are done here, so the native side stays one query per table.
 */
import {
  BUNDLED_DESCRIPTOR,
  calendarLink,
  column,
  contentUri,
  Descriptor,
  eventToRow,
  IMPLEMENTATION,
  legacyRowRepair,
  port,
  readCalendarLink,
  REGISTRY_ITEMS,
  RegistryItem,
  Row,
  rowToDeviceEdit,
  rowToEvent,
  rowToTodoTask,
  todoShapeGaps,
  todoTaskToRow,
  toTodoInsert,
} from '@ink-tools/sn-adapter';
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {content, fingerprint, listNameOf, withNoteLine, withoutNoteLine, type NoteLink} from '@ink-tools/sync-core';
// The one base64 package, read from its folder as sync-core reads it (#535).
import {fromBase64} from '../../../packages/base64/src';
import type {
  CalendarEvent,
  DeviceCalendarEditor,
  DeviceList,
  DeviceTask,
  DeviceTaskStore,
  RemoteTask,
  TaskContent,
  TaskList,
  TaskRepair,
  TimeWindow,
} from '@ink-tools/sync-core';

/** One content provider, by its `content://` URI. Every call rejects with the provider's reason. */
export interface ContentRows {
  /** Every row whose columns equal `where`; all rows when it is empty. */
  query(uri: string, where: Row): Promise<Row[]>;
  /** The new row's `id`; the provider's -1 is a rejection, never an id. */
  insert(uri: string, row: Row): Promise<string>;
  /** The number of rows changed. */
  update(uri: string, where: Row, row: Row): Promise<number>;
  /**
   * The number of rows changed among those whose `column` is one of `ids`, in one provider call
   * (#685). Rejects an empty list.
   */
  updateIn(uri: string, column: string, ids: Row[string][], row: Row): Promise<number>;
  /**
   * The number of rows deleted. Never called on the Calendar: its provider's delete is `return 0;`,
   * so a Calendar row is removed by marking it cancelled, as the native app does (#43, #213).
   */
  remove(uri: string, where: Row): Promise<number>;
}

const overlaps = (e: {start: number; end: number}, w: TimeWindow) =>
  e.start < w.to && e.end > w.from;

/** Exactly one row changed, or the write failed: a 0 is never a silent success. */
function one(count: number, what: string): void {
  if (count !== 1) {
    throw new Error(`${what} changed ${count} rows, not 1`);
  }
}

/** One item of a removal and the ids of the rows it removes. */
interface Doomed<T> {
  item: T;
  ids: Row[string][];
  what: string;
}

/**
 * Writes `values` to every row of every item, `perCall` row ids to one provider update (#685), and
 * reports each item once its call ends, so the count moves per call. A call that changes fewer rows
 * than it names reads the table once more and reports each of its items by what the table now holds
 * (`written`); a refused call fails each of its items. An item's rows never split across two calls.
 */
async function writeInCalls<T>(
  rows: ContentRows,
  uri: string,
  rowId: string,
  doomed: Doomed<T>[],
  values: () => Row,
  written: (row: Row) => boolean,
  perCall: number,
  done: (item: T, error?: Error) => void,
): Promise<void> {
  const calls: Doomed<T>[][] = [];
  let size = perCall;
  for (const d of doomed) {
    if (size + d.ids.length > perCall) {
      calls.push([]);
      size = 0;
    }
    calls[calls.length - 1].push(d);
    size += d.ids.length;
  }
  for (const call of calls) {
    const ids = call.flatMap(d => d.ids);
    let changed: number;
    try {
      changed = await rows.updateIn(uri, rowId, ids, values());
    } catch (err) {
      call.forEach(d => done(d.item, err as Error));
      continue;
    }
    if (changed === ids.length) {
      call.forEach(d => done(d.item));
      continue;
    }
    let now: Map<string, Row>;
    try {
      now = new Map((await rows.query(uri, {})).map(r => [String(r[rowId]), r]));
    } catch (err) {
      call.forEach(d => done(d.item, err as Error));
      continue;
    }
    for (const d of call) {
      const ok = d.ids.every(id => {
        const row = now.get(String(id));
        return row !== undefined && written(row);
      });
      done(d.item, ok ? undefined : new Error(`${d.what} changed ${changed} of ${ids.length} rows`));
    }
  }
}

const LIST_ID = 'taskListId';
const DELETED = 'deleted';
/** `task_group_table` columns a new list fills; the descriptor maps no field for them yet. */
const LIST_TITLE = 'title';
const LIST_USER = 'userId';
const LIST_MODIFIED = 'lastModified';
const LIST_CREATED = 'createTime';
const LIST_HAS_SYNC = 'hasSync';
/**
 * The list name Account Sync beta 15 to 17 gave the service's Inbox (#212). The app keeps unfiled
 * tasks (`taskListId` NULL) as its own Inbox, so `repair` moves those tasks out and removes the list.
 */
export const INBOX_LIST = 'Inbox';

/** The tablet list name for a service list; null, an unfiled task, for the Inbox or no list (#212). */
export function tabletListName(list: TaskList | undefined): string | null {
  return listNameOf(list);
}

/** Every list and task id Account Sync makes starts with this, so its own rows are known. */
const ID_PREFIX = 'inktools';
/** A task id made from a service task's id: the row names its service task after a restart. */
const SERVICE_TASK_PREFIX = `${ID_PREFIX}rt`;
/** Hex digits of a random number below 2^32. */
const RANDOM_DIGITS = 8;
const random = (): string =>
  Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(RANDOM_DIGITS, '0');

/** The id a pull wrote before #676, the same for every pull of one service task; still read. */
export const serviceTaskId = (remoteId: string): string =>
  `${SERVICE_TASK_PREFIX}${remoteId}`;

/**
 * The id of a task pulled from the service, new on each pull (#676): the cloud keeps a deleted id as
 * deleted, so a task pulled again after a removal never takes its old id back. It still starts with
 * the service task's id, which `repair` and `fromService` read.
 */
export const pulledTaskId = (remoteId: string): string => `${serviceTaskId(remoteId)}${random()}`;

/**
 * The service task id, among `known` ids, a pulled task id names: the id after the prefix as it is
 * (a pull before #676), or without its random tail; null for another id or none known.
 */
function serviceIdOf(taskId: string, known: ReadonlyMap<string, unknown>): string | null {
  if (!taskId.startsWith(SERVICE_TASK_PREFIX)) {
    return null;
  }
  const rest = taskId.slice(SERVICE_TASK_PREFIX.length);
  const head = rest.slice(0, -RANDOM_DIGITS);
  return known.has(rest) ? rest : head && known.has(head) ? head : null;
}

const empty = (v: Row[string] | undefined): boolean =>
  v === null || v === undefined || v === '';

/**
 * A new list or task id. shortcut: the native app's own id format is not known, so this is a unique
 * text of the kind the native sync already accepted for lists (device round of #212); switch to the
 * app's format once a device round reads one.
 */
function newId(now: number): string {
  return `${ID_PREFIX}${now.toString(16)}${random()}`;
}

/** The Calendar store, with the warnings of its writes since the last call (`CalendarModule.takeWarnings`). */
export interface DeviceCalendar extends DeviceCalendarEditor {
  takeWarnings(): string[];
}

/** Newest first: a higher row id is a later insert. A non-numeric id sorts after every number. */
const newestFirst = (rowId: string) => (a: Row, b: Row) => {
  const n = (r: Row) => {
    const v = Number(r[rowId]);
    return Number.isFinite(v) ? v : -Infinity;
  };
  return n(b) - n(a);
};

export function createDeviceCalendar(
  rows: ContentRows,
  now: () => number,
  d: Descriptor = BUNDLED_DESCRIPTOR,
): DeviceCalendar {
  const uri = contentUri(d.calendar, 'events');
  const col = (field: string) => column(d.calendar, 'events', field);
  const rowId = col('rowId');
  const ours = () => rows.query(uri, {[col('tag')]: d.calendar.rules.writeTag});
  const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
  /** A removed event: the provider cannot delete its row, so it stays in the table, cancelled (#43). */
  const cancelled = (r: Row) => text(r[col('status')]) === d.calendar.rules.cancelledStatus;
  /** A pulled event's row: its link sits in `calendarId`, and its `eventId` is NULL (#28). */
  const isRowOf = (r: Row, calendarId: string, eventId: string) =>
    text(r[col('tag')]) === d.calendar.rules.writeTag &&
    text(r[col('calendarId')]) === calendarLink(d, {calendarId, eventId});
  let warnings: string[] = [];
  /**
   * Our live rows of a pulled event, newest first (#213). The rows are matched here, not by the
   * provider's selection: on the tablet a Calendar delete selected by `title` removed 0 rows (#43),
   * so a write selects only the row id, as `relink` and the To-Do store do. A cancelled row is a
   * removed event and is never written again but by `create`. No row is an error, never a write.
   */
  const rowsOf = async (calendarId: string, eventId: string): Promise<Row[]> => {
    const hits = (await ours()).filter(
      r => isRowOf(r, calendarId, eventId) && !cancelled(r),
    );
    if (!hits.length) {
      throw new Error(`event ${eventId} has 0 tablet rows`);
    }
    return hits.sort(newestFirst(rowId));
  };
  /**
   * Removes each row by its id, as the native app removes an event: `status` set to cancelled and a
   * new modified time, never a delete, which the provider ignores (`return 0;`, #43, #213). Earlier
   * failures of #43 could leave two rows of one event (#218): both are Account Sync's copies of one
   * source event, so the extra ones go, with a warning.
   */
  const removeRows = async (list: Row[], what: string) => {
    for (const r of list) {
      one(
        await rows.update(
          uri,
          {[rowId]: r[rowId]},
          {[col('status')]: d.calendar.rules.cancelledStatus, [col('modified')]: now()},
        ),
        what,
      );
    }
  };
  return {
    takeWarnings() {
      const out = warnings;
      warnings = [];
      return out;
    },
    async repair() {
      // Rows of beta 23 and older kept the Google id in `eventId`, which hides them in the Calendar
      // app (#28): each one is updated in place by its row id, cancelled rows too, so an event that
      // comes back takes its old row again. No row is inserted or deleted.
      let repaired = 0;
      for (const r of await ours()) {
        const values = legacyRowRepair(d, r);
        if (!values) {
          continue;
        }
        one(await rows.update(uri, {[rowId]: r[rowId]}, values), `repair row ${text(r[rowId])}`);
        repaired++;
      }
      return repaired;
    },
    async listOurs(window) {
      const events: CalendarEvent[] = [];
      for (const row of await ours()) {
        // A row made on the tablet has no link yet: it is an edit, not a pulled event. A cancelled
        // row is a removed event that stays in the table (#43).
        if (!readCalendarLink(d, row[col('calendarId')]) || cancelled(row)) {
          continue;
        }
        const event = rowToEvent(d, row);
        if (overlaps(event, window)) {
          events.push(event);
        }
      }
      return events;
    },
    async listEdits(window) {
      return (await ours())
        .map(row => rowToDeviceEdit(d, row))
        .filter(edit => overlaps(edit.event, window));
    },
    async create(event) {
      const row = eventToRow(d, event, now());
      // An event removed earlier and back at its source takes its cancelled row again, so the table
      // does not gain a row each time an event comes back (#43).
      const [old] = (await ours())
        .filter(r => isRowOf(r, event.calendarId, event.eventId) && cancelled(r))
        .sort(newestFirst(rowId));
      if (old) {
        one(await rows.update(uri, {[rowId]: old[rowId]}, row), `create ${event.eventId}`);
      } else {
        await rows.insert(uri, row);
      }
    },
    async update(event) {
      const [newest, ...older] = await rowsOf(event.calendarId, event.eventId);
      one(
        await rows.update(
          uri,
          {[rowId]: newest[rowId]},
          eventToRow(d, event, now()),
        ),
        `update ${event.eventId}`,
      );
      if (older.length) {
        await removeRows(older, `remove a copy of ${event.eventId}`);
        warnings.push(
          `event ${event.eventId} had ${older.length + 1} tablet rows: kept the newest, removed ${older.length}`,
        );
      }
    },
    async remove(calendarId, eventId) {
      const all = await rowsOf(calendarId, eventId);
      await removeRows(all, `remove ${eventId}`);
      if (all.length > 1) {
        warnings.push(`event ${eventId} had ${all.length} tablet rows: removed them all`);
      }
    },
    // One read of our rows for the whole removal, not one per event, and one update per
    // `updateIdsPerCall` rows, not one per row (#685).
    async removeAll(events, removed) {
      // Our live rows by their link, in one pass: a scan of them per event grows with the square of
      // the rows, as the To-Do's did (#685). `ours()` reads only rows of the write tag, as `isRowOf` asks.
      const byLink = new Map<string, Row[]>();
      for (const r of await ours()) {
        if (!cancelled(r)) {
          const link = text(r[col('calendarId')]);
          const same = byLink.get(link);
          if (same) {
            same.push(r);
          } else {
            byLink.set(link, [r]);
          }
        }
      }
      const doomed: Doomed<CalendarEvent>[] = [];
      for (const e of events) {
        const all = byLink.get(calendarLink(d, {calendarId: e.calendarId, eventId: e.eventId})) ?? [];
        if (!all.length) {
          removed(e, new Error(`event ${e.eventId} has 0 tablet rows`));
          continue;
        }
        doomed.push({item: e, ids: all.map(r => r[rowId]), what: `remove ${e.eventId}`});
      }
      const count = new Map(doomed.map(x => [x.item, x.ids.length]));
      await writeInCalls(
        rows,
        uri,
        rowId,
        doomed,
        () => ({[col('status')]: d.calendar.rules.cancelledStatus, [col('modified')]: now()}),
        cancelled,
        REGISTRY.calendarReadingRules.updateIdsPerCall,
        (e, err) => {
          const n = count.get(e) ?? 0;
          if (!err && n > 1) {
            warnings.push(`event ${e.eventId} had ${n} tablet rows: removed them all`);
          }
          removed(e, err);
        },
      );
    },
    async relink(from, to) {
      // The tablet-made row is found by its content, as it has no id of ours yet (#65). A cancelled
      // row is never sent, so it never takes a link, even with the same title and times (#630).
      const row = (await ours()).find(r => {
        if (readCalendarLink(d, r[col('calendarId')]) || cancelled(r)) {
          return false;
        }
        const e = rowToDeviceEdit(d, r).event;
        return (
          e.title === from.title && e.start === from.start && e.end === from.end
        );
      });
      if (!row) {
        throw new Error(`no tablet row of ${from.title} is waiting for its id`);
      }
      one(
        await rows.update(
          uri,
          {[rowId]: row[rowId]},
          // The link goes in `calendarId` and `eventId` stays NULL, as on a pulled row (#28).
          {
            [col('calendarId')]: calendarLink(d, to),
            [col('eventId')]: null,
          },
        ),
        `relink ${from.title}`,
      );
    },
  };
}

/**
 * The note page a To-Do row links to, from its `links` column: Base64 of one JSON object whose
 * `filePath` names the note and whose `page` counts from 1 (docs/supernote.md, #680). Null for no
 * link, and for a value this cannot read, which then leaves the detail as it is.
 */
export function noteLinkOf(value: unknown): NoteLink | null {
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  try {
    // The bytes are UTF-8: each one percent-escaped, decodeURIComponent reads them, on any runtime.
    // A wrapped value (Android's Base64.DEFAULT ends lines at 76 characters) reads as one line.
    const text = decodeURIComponent(Array.from(fromBase64(value.replace(/\s+/g, '')), b => `%${b.toString(16).padStart(2, '0')}`).join(''));
    const {filePath, page} = JSON.parse(text) as {filePath?: unknown; page?: unknown};
    if (typeof filePath !== 'string' || typeof page !== 'number' || !Number.isInteger(page) || page < 1) {
      return null;
    }
    const note = filePath.slice(filePath.lastIndexOf('/') + 1).replace(/\.note$/i, '');
    return note ? {note, page} : null;
  } catch {
    return null;
  }
}

export function createDeviceTasks(
  rows: ContentRows,
  now: () => number,
  d: Descriptor = BUNDLED_DESCRIPTOR,
): DeviceTaskStore {
  const tasks = contentUri(d.todo, 'tasks');
  const groups = contentUri(d.todo, 'groups');
  const groupId = column(d.todo, 'groups', 'rowId');
  const col = (field: string) => column(d.todo, 'tasks', field);
  const rowId = col('rowId');
  /**
   * Each row of `table` by its task id, as `rowToTodoTask` reads it, in one pass. Two rows may share
   * the id, a deleted copy beside the live one; the live one stands for the task (#423). A removal
   * looks every task up here: a scan of the table per task read 705 × 2,000 rows and took 17 s on
   * the tablet (#685).
   */
  const rowsByTask = (table: Row[]): Map<string, Row> => {
    const byTask = new Map<string, Row>();
    const live = new Set<string>();
    for (const r of table) {
      const {localId, deleted} = rowToTodoTask(d, r);
      if (live.has(localId)) {
        continue;
      }
      // The first live row of an id, else its first row.
      if (!deleted) {
        live.add(localId);
        byTask.set(localId, r);
      } else if (!byTask.has(localId)) {
        byTask.set(localId, r);
      }
    }
    return byTask;
  };
  /**
   * The rows of the last whole read, by task id (#685). `list` reads the table at a pass's start, so
   * the pass's updates, moves and removes find their row here, not in a read and scan of the whole
   * table per task; `create` adds the row it inserts. A task it lacks reads the table again. A row
   * keeps its id while it lives, so only its id is used. shortcut: a twin the native sync makes
   * during a pass is weighed at the next pass's read; read again per write if a round shows a write
   * that reached a twin.
   */
  let lastRead = new Map<string, Row>();
  const find = async (localId: string) => {
    let row = lastRead.get(localId);
    if (!row) {
      lastRead = rowsByTask(await rows.query(tasks, {}));
      row = lastRead.get(localId);
    }
    if (!row) {
      throw new Error(`the tablet has no task ${localId}`);
    }
    return row;
  };
  /** Soft delete with hasSync=0, as the native app does, so its sync uploads the delete. */
  const softDeleted = (): Row => ({
    [col('deleted')]: 1,
    [col('modified')]: now(),
    [col('hasSync')]: d.todo.rules.writeHasSync,
  });
  const softDelete = async (row: Row, localId: string) => {
    one(await rows.update(tasks, {[rowId]: row[rowId]}, softDeleted()), `remove task ${localId}`);
  };
  /**
   * The id of the open tablet list named `name`, created when missing (#212). A list is matched by
   * its name, so a later pass reuses the one an earlier pass made. shortcut: two service lists with
   * one name share a tablet list; key lists by the service id if the owner ever has such a pair.
   */
  const listFor = async (name: string, at: number): Promise<string> => {
    const all = await rows.query(groups, {});
    const open = all.find(
      g =>
        Number(g[DELETED]) !== 1 && String(g[LIST_TITLE] ?? '').trim() === name,
    );
    const known = open?.[LIST_ID];
    if (known !== null && known !== undefined && known !== '') {
      return String(known);
    }
    const id = newId(at);
    // A list keeps the account owner of the tablet's earlier lists, when one is left to read.
    const user = all
      .map(g => g[LIST_USER])
      .find(u => u !== null && u !== undefined && u !== '');
    await rows.insert(groups, {
      [LIST_ID]: id,
      [LIST_TITLE]: name,
      ...(user === undefined ? {} : {[LIST_USER]: user}),
      [LIST_MODIFIED]: at,
      [LIST_CREATED]: at,
      [DELETED]: 0,
      [LIST_HAS_SYNC]: d.todo.rules.writeHasSync,
    });
    return id;
  };
  /**
   * Rows Account Sync wrote are those whose taskId it made, or that sit in a list it made. Each one
   * gets the columns a native insert fills (beta 15 to 17 left `deleted` and `sort` NULL, which hides
   * the task), a taskId, and leaves the old «Inbox» list for no list. A row with no stored link is
   * matched to an open service task by its taskId, or else by its content. A hidden row that matches
   * none was never shown nor uploaded, so it is deleted and nothing is pulled twice (#212).
   */
  const repairTasks = async (
    remotes: RemoteTask[],
    links: {remoteId: string; localId: string}[],
  ): Promise<TaskRepair> => {
    const at = now();
    const all = await rows.query(tasks, {});
    const lists = await rows.query(groups, {});
    const ownLists = lists.filter(g =>
      String(g[LIST_ID] ?? '').startsWith(ID_PREFIX),
    );
    const ownListIds = new Set(ownLists.map(g => String(g[LIST_ID])));
    const oldInbox = ownLists.filter(
      g =>
        Number(g[DELETED]) !== 1 &&
        String(g[LIST_TITLE] ?? '').trim() === INBOX_LIST,
    );
    const oldInboxIds = new Set(oldInbox.map(g => String(g[LIST_ID])));
    const localOf = (r: Row) => rowToTodoTask(d, r).localId;
    const twinKey = (r: Row) => {
      const t = rowToTodoTask(d, r);
      return JSON.stringify([String(r[col('listId')] ?? ''), t.title, t.due]);
    };
    const moved: Record<string, string> = {};
    const found: TaskRepair['found'] = [];
    // A link to a row id whose row the native sync has since given a taskId follows the row.
    const readIds = new Set(all.map(localOf));
    for (const l of links) {
      const r = readIds.has(l.localId)
        ? undefined
        : all.find(x => String(x[rowId]) === l.localId);
      if (r) {
        moved[l.localId] = localOf(r);
      }
    }
    const linked = new Set([
      ...links.map(l => l.localId),
      ...Object.values(moved),
    ]);
    const takenRemote = new Set(links.map(l => l.remoteId));
    const open = new Map<string, RemoteTask>();
    const byContent = new Map<string, RemoteTask[]>();
    for (const r of remotes) {
      if (takenRemote.has(r.remoteId)) {
        continue;
      }
      open.set(r.remoteId, r);
      const key = fingerprint(content(r));
      byContent.set(key, [...(byContent.get(key) ?? []), r]);
    }
    const take = (r: RemoteTask | undefined): string | null => {
      if (!r || !open.has(r.remoteId)) {
        return null;
      }
      open.delete(r.remoteId);
      const key = fingerprint(content(r));
      byContent.set(
        key,
        (byContent.get(key) ?? []).filter(x => x.remoteId !== r.remoteId),
      );
      return r.remoteId;
    };
    // A row that names its service task goes first, so a twin never takes its service task (#212).
    const marked = (r: Row) =>
      String(r[col('taskId')] ?? '').startsWith(SERVICE_TASK_PREFIX);
    const ordered = [...all.filter(marked), ...all.filter(r => !marked(r))];
    /** Rows kept as one side of a pair, by `twinKey`: a twin of one is removed below. */
    const anchors = new Set<string>();
    for (const r of ordered) {
      const taskId = r[col('taskId')];
      const listId = r[col('listId')];
      // A row that names a service task is ours even when that task is not open: `''` takes none.
      const mark =
        !empty(taskId) && String(taskId).startsWith(SERVICE_TASK_PREFIX)
          ? serviceIdOf(String(taskId), open) ?? ''
          : null;
      const task = rowToTodoTask(d, r);
      if (
        task.deleted ||
        (mark === null && (empty(listId) || !ownListIds.has(String(listId))))
      ) {
        continue;
      }
      const isLinked = linked.has(task.localId);
      let remoteId: string | null = null;
      if (!isLinked) {
        remoteId =
          mark !== null
            ? take(open.get(mark))
            : take((byContent.get(fingerprint(content(task))) ?? [])[0]);
      }
      const fix: Row = todoShapeGaps(d, r, at);
      if (!empty(listId) && oldInboxIds.has(String(listId))) {
        fix[col('listId')] = null;
      }
      let localId = task.localId;
      if (empty(taskId)) {
        if (!isLinked && remoteId === null) {
          if (Number(r[col('hasSync')]) !== 1) {
            one(
              await rows.remove(tasks, {[rowId]: r[rowId]}),
              `remove hidden task ${task.title}`,
            );
          }
          continue;
        }
        localId = remoteId === null ? newId(at) : pulledTaskId(remoteId);
        fix[col('taskId')] = localId;
        if (isLinked) {
          moved[task.localId] = localId;
        }
      }
      if (Object.keys(fix).length) {
        fix[col('hasSync')] = d.todo.rules.writeHasSync;
        one(
          await rows.update(tasks, {[rowId]: r[rowId]}, fix),
          `repair task ${task.title}`,
        );
      }
      if (remoteId !== null) {
        found.push({remoteId, localId});
      }
      if (isLinked || remoteId !== null) {
        anchors.add(twinKey(r));
      }
    }
    // The native cloud sync copied rows of the beta 15 pass into new rows with a taskId of its own
    // (#212). Such a twin shares its list, title and due time with a row kept as a pair; it would
    // read as a tablet-only task and be sent to the service again, so it is soft-deleted as the app
    // does. A row with no such twin, perhaps the owner's own task, is kept. shortcut: a twin's own
    // edit (a completion) is not copied to its pair; merge it if a device round shows one.
    const pairs = new Set([...linked, ...found.map(f => f.localId)]);
    for (const r of all) {
      const taskId = r[col('taskId')];
      const task = rowToTodoTask(d, r);
      if (
        task.deleted ||
        empty(taskId) ||
        String(taskId).startsWith(ID_PREFIX) ||
        pairs.has(task.localId) ||
        !anchors.has(twinKey(r))
      ) {
        continue;
      }
      one(
        await rows.update(
          tasks,
          {[rowId]: r[rowId]},
          {
            [col('deleted')]: 1,
            [col('modified')]: at,
            [col('hasSync')]: d.todo.rules.writeHasSync,
          },
        ),
        `remove twin task ${task.title}`,
      );
    }
    // The old «Inbox» list is empty now; a soft delete lets the native sync remove it too.
    for (const g of oldInbox) {
      one(
        await rows.update(
          groups,
          {[groupId]: g[groupId]},
          {
            [DELETED]: 1,
            [LIST_MODIFIED]: at,
            [LIST_HAS_SYNC]: d.todo.rules.writeHasSync,
          },
        ),
        `remove list ${INBOX_LIST}`,
      );
    }
    return {moved, found};
  };
  /** The row of a task's content; the note line comes from the row's link, so the tablet's detail never holds it (#680). */
  const ownRow = (c: TaskContent, at: number) => todoTaskToRow(d, {...c, detail: withoutNoteLine(c.detail)}, at);
  const saved = (localId: string, c: TaskContent, at: number): DeviceTask => ({
    localId,
    title: c.title,
    detail: c.detail,
    due: c.due,
    completed: c.completed,
    modified: at,
    deleted: false,
  });
  const listText = (g: Row) => String(g[LIST_TITLE] ?? '').trim();
  const listOpen = (g: Row) => Number(g[DELETED]) !== 1;
  /** One list row by its list id, changed as `row` says (#680). */
  const setList = async (localId: string, row: Row, what: string) =>
    one(
      await rows.update(groups, {[LIST_ID]: localId}, {...row, [LIST_MODIFIED]: now(), [LIST_HAS_SYNC]: d.todo.rules.writeHasSync}),
      what,
    );
  return {
    async list() {
      // Each task names its list (#680): null for none, absent for a list the read did not find open.
      const names = new Map<string, string>();
      for (const g of await rows.query(groups, {})) {
        if (listOpen(g) && !empty(g[LIST_ID])) {
          names.set(String(g[LIST_ID]), listText(g));
        }
      }
      const table = await rows.query(tasks, {});
      lastRead = rowsByTask(table);
      return table.map(row => {
        const read = rowToTodoTask(d, row);
        // A task made from a lasso carries its note page as the detail's last line (#680).
        const task: DeviceTask = {...read, detail: withNoteLine(read.detail, noteLinkOf(row[col('links')]))};
        const listId = row[col('listId')];
        if (empty(listId)) {
          return {...task, list: null};
        }
        const name = names.get(String(listId));
        return name === undefined ? task : {...task, list: name};
      });
    },
    // The To-Do lists (#680). The old «Inbox» list of beta 15 to 17 is not a list: `repair` empties it.
    async lists() {
      return (await rows.query(groups, {}))
        .filter(g => !empty(g[LIST_ID]) && listText(g) !== INBOX_LIST)
        .map(
          (g): DeviceList => ({
            localId: String(g[LIST_ID]),
            name: listText(g),
            deleted: !listOpen(g),
            modified: Number(g[LIST_MODIFIED]) || 0,
          }),
        );
    },
    async createList(name) {
      const at = now();
      return {localId: await listFor(name, at), name, deleted: false, modified: at};
    },
    renameList: (localId, name) => setList(localId, {[LIST_TITLE]: name}, `rename list ${localId}`),
    // Soft delete, as a task's: the native sync uploads it. Its tasks first leave it for no list,
    // so the cloud never holds a task whose list it lacks (#676).
    async removeList(localId) {
      const at = now();
      const left = (await rows.query(tasks, {[col('listId')]: localId})).filter(r => !rowToTodoTask(d, r).deleted);
      for (const r of left) {
        one(
          await rows.update(
            tasks,
            {[rowId]: r[rowId]},
            {[col('listId')]: null, [col('modified')]: at, [col('hasSync')]: d.todo.rules.writeHasSync},
          ),
          `file task ${rowToTodoTask(d, r).localId} under no list`,
        );
      }
      await setList(localId, {[DELETED]: 1}, `remove list ${localId}`);
    },
    async move(localId, name) {
      const row = await find(localId);
      const at = now();
      const listId = name === null ? null : await listFor(name, at);
      one(
        await rows.update(
          tasks,
          {[rowId]: row[rowId]},
          {[col('listId')]: listId, [col('modified')]: at, [col('hasSync')]: d.todo.rules.writeHasSync},
        ),
        `move task ${localId}`,
      );
    },
    async create(c, list, remoteId) {
      const at = now();
      const name = tabletListName(list);
      const listId = name === null ? null : await listFor(name, at);
      // A task pulled again after «Remove What Account Sync Wrote» gets a new row and id, never its
      // deleted row back, which the cloud holds as deleted (#676).
      const taskId = remoteId ? pulledTaskId(remoteId) : newId(at);
      const row = toTodoInsert(
        d,
        {
          ...ownRow(c, at),
          [col('listId')]: listId,
          [col('taskId')]: taskId,
        },
        {existingListIds: listId === null ? [] : [listId], now: at},
      );
      // The task is known by the taskId written here. shortcut: that the native sync keeps it is
      // inferred from the lists, which kept theirs (#212); if it does not, `repair` finds the row by
      // its content in a list Account Sync made, and a task with no list is pulled again.
      lastRead.set(taskId, {...row, [rowId]: await rows.insert(tasks, row)});
      return saved(taskId, c, at);
    },
    repair: (remotes, links) => repairTasks(remotes, links),
    async update(localId, c) {
      const row = await find(localId);
      const at = now();
      one(
        await rows.update(
          tasks,
          {[rowId]: row[rowId]},
          {
            ...ownRow(c, at),
            [col('hasSync')]: d.todo.rules.writeHasSync,
          },
        ),
        `update task ${localId}`,
      );
      return saved(localId, c, at);
    },
    // A row made from a service task carries its id in its own id, so a restart keeps the proof (#423).
    fromService: task => task.localId.startsWith(SERVICE_TASK_PREFIX),
    serviceIdOf: (task, known) => serviceIdOf(task.localId, known),
    // The device facts' longest text (#676); a list title's limit is the detail's by inference.
    limits: {detail: REGISTRY.todoRowRules.textMax, listName: REGISTRY.todoRowRules.textMax},
    // `list` reads every row, so a linked row it misses was purged on the tablet (#676).
    readsWholeTable: true,
    async remove(localId) {
      await softDelete(await find(localId), localId);
    },
    // One read and one pass over the table for the whole removal, not one per task, and one soft
    // delete per `updateIdsPerCall` tasks, not one per task (#685).
    async removeAll(localIds, removed) {
      const byTask = rowsByTask(await rows.query(tasks, {}));
      const doomed: Doomed<string>[] = [];
      for (const localId of localIds) {
        const row = byTask.get(localId);
        if (!row) {
          removed(localId, new Error(`the tablet has no task ${localId}`));
          continue;
        }
        doomed.push({item: localId, ids: [row[rowId]], what: `remove task ${localId}`});
      }
      await writeInCalls(
        rows,
        tasks,
        rowId,
        doomed,
        softDeleted,
        r => Number(r[col('deleted')]) === 1,
        REGISTRY.todoRowRules.updateIdsPerCall,
        removed,
      );
    },
  };
}

/** The two stores the sync runner takes (`SyncDevice.stores`). */
export interface DeviceStores {
  calendar: DeviceCalendar;
  tasks: DeviceTaskStore;
}

/**
 * Each store is a port (#294): the registry item's `active` names its implementation, and each call
 * checks the item's kill switch first, so a module turned off stops with `ModuleOff` (#293).
 */
export function createDeviceStores(
  rows: ContentRows,
  now: () => number,
  d: Descriptor = BUNDLED_DESCRIPTOR,
  items: readonly RegistryItem[] = REGISTRY_ITEMS,
): DeviceStores {
  return {
    calendar: port('calendar.provider', {[IMPLEMENTATION.calendarRows]: createDeviceCalendar(rows, now, d)}, items),
    tasks: port('todo.provider', {[IMPLEMENTATION.todoRows]: createDeviceTasks(rows, now, d)}, items),
  };
}
