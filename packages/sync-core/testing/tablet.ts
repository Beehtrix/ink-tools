/** A tablet To-Do in memory for the outbox and deleted-record tests (#765): rows by id, soft deletes. */
import type {DeviceTask, DeviceTaskStore, TaskContent} from '../src/tasks';

export function memoryTablet(rows: DeviceTask[] = []) {
  let n = 1;
  const store: DeviceTaskStore = {
    list: async () => rows.map(r => ({...r})),
    create: async c => {
      const row = {...c, localId: `l${n++}`, modified: 1, deleted: false};
      rows.push(row);
      return {...row};
    },
    update: async (id, c) => {
      const row = rows.find(r => r.localId === id)!;
      Object.assign(row, c);
      return {...row};
    },
    remove: async id => {
      rows.find(r => r.localId === id)!.deleted = true;
    },
  };
  return {
    rows,
    store,
    /** A row the person makes on the tablet, changed at `modified`. */
    add: (localId: string, c: TaskContent, modified = 1) => rows.push({...c, localId, modified, deleted: false}),
    open: () => rows.filter(r => !r.deleted),
  };
}
