/**
 * The tablet's content providers in memory, for the store and runner tests (#28, #765): one table
 * per URI and equality filters, as the native module answers.
 */
import type {Row} from '@ink-tools/sn-adapter';
import type {ContentRows} from '../src/deviceStores';

export const EVENTS = 'content://com.ratta.supernote.calendar.provider/data_info';
export const TASKS = 'content://com.ratta.supernote.task.provider/tasks_table';
export const GROUPS = 'content://com.ratta.supernote.task.provider/task_group_table';

/** A provider with one table per URI and equality filters, as the native module answers. */
export function provider(start: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = {
    [EVENTS]: [],
    [TASKS]: [],
    [GROUPS]: [],
    ...start,
  };
  let next = 100;
  const calendarDeletes: Row[] = [];
  const match = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) => row[k] === v);
  const rows: ContentRows = {
    query: async (uri, where) =>
      tables[uri].filter(r => match(r, where)).map(r => ({...r})),
    insert: async (uri, row) => {
      const id = String(next++);
      tables[uri].push({...row, id});
      return id;
    },
    update: async (uri, where, row) => {
      const hit = tables[uri].filter(r => match(r, where));
      hit.forEach(r => Object.assign(r, row));
      return hit.length;
    },
    updateIn: async (uri, column, ids, row) => {
      const hit = tables[uri].filter(r => ids.includes(r[column]));
      hit.forEach(r => Object.assign(r, row));
      return hit.length;
    },
    remove: async (uri, where) => {
      // The tablet's Calendar provider never deletes a row: its delete is `return 0;` (#43).
      if (uri === EVENTS) {
        calendarDeletes.push(where);
        return 0;
      }
      const before = tables[uri].length;
      tables[uri] = tables[uri].filter(r => !match(r, where));
      return before - tables[uri].length;
    },
  };
  return {tables, rows, calendarDeletes};
}
