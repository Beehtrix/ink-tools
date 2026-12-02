import {CalendarEvent, CalendarProvider, TimeWindow} from '../src/calendar';
import {DeviceEdit} from '../src/push';
import {SyncStep} from '../src/progress';
import {CalendarSource, DeviceCalendarEditor, runCalendarModule, runTodoModule} from '../src/run';
import {DeviceTask, fingerprint, RemoteTask, TaskContent} from '../src/tasks';

const W: TimeWindow = {from: 0, to: 10_000};
const ev = (eventId: string, o: Partial<CalendarEvent> = {}): CalendarEvent => ({eventId, calendarId: 'g1', title: eventId, content: '', start: 100, end: 200, allDay: false, ...o});

/** A fake tablet with no rows of ours yet and these edits laid over it. */
function tablet(edits: DeviceEdit[]): DeviceCalendarEditor {
  return {
    listOurs: async () => [],
    listEdits: async () => edits,
    create: async () => {},
    update: async () => {},
    remove: async () => {},
    relink: async () => {},
    repair: async () => 0,
  };
}

/** The steps a sink heard, as `action provider done/total`, one line each. */
const lines = (steps: SyncStep[]) => steps.map(s => `${s.action} ${s.provider ?? '-'} ${s.done}/${s.total ?? '?'}`);

test('a calendar pass reports each step and its count, with the total known before the first item (#675)', async () => {
  const provider: CalendarProvider = {
    listCalendars: async () => [{calendarId: 'g1', name: 'Work'}, {calendarId: 'g2', name: 'Home'}],
    listEvents: async id => (id === 'g1' ? [ev('a'), ev('b'), ev('c')] : []),
  };
  const google: CalendarSource = {
    id: 'google',
    provider,
    writer: {createEvent: async () => 'new', updateEvent: async () => {}, deleteEvent: async () => {}},
  };
  const steps: SyncStep[] = [];
  // Two tablet edits since the last sync: both are handled, sent or not, so the count ends at 2 of 2.
  const edits = [{event: ev('a', {title: 'moved', modified: 50}), cancelled: false}, {event: ev('b', {modified: 60}), cancelled: true}];
  await runCalendarModule({sources: [google], store: tablet(edits), window: W, progress: s => steps.push(s)}, {lastSync: 10, baseline: [ev('a'), ev('b')]}, () => 99);
  expect(lines(steps)).toEqual([
    'repair - 0/?',
    'read google 0/?',
    'send google 0/2',
    'send google 1/2',
    'send google 2/2',
    'read google 0/2',
    'read google 1/2',
    'read google 2/2',
    // The fake tablet holds none of the three events, so the pull writes three rows.
    'write google 0/3',
    'write google 1/3',
    'write google 2/3',
    'write google 3/3',
  ]);
  expect(steps.every(s => s.module === 'calendar')).toBe(true);
});

test('a pass with no sink runs as before', async () => {
  const google: CalendarSource = {id: 'google', provider: {listCalendars: async () => [{calendarId: 'g1', name: 'Work'}], listEvents: async () => [ev('a')]}};
  const r = await runCalendarModule({sources: [google], store: tablet([]), window: W}, {baseline: []}, () => 5);
  expect(r.run.counts).toEqual({added: 1, changed: 0, removed: 0});
});

test('a to-do pass reports each step with its total before the first item, as the calendar does (#680, #675)', async () => {
  const task = (title: string): TaskContent => ({title, detail: '', due: null, completed: false});
  const remotes: RemoteTask[] = [{...task('linked'), remoteId: 'r1', modified: 0}, {...task('new on Todoist'), remoteId: 'r2', modified: 0}];
  const rows: DeviceTask[] = [
    {...task('linked'), localId: 'l1', modified: 0, deleted: false},
    {...task('new on the tablet'), localId: 'l2', modified: 0, deleted: false},
    {...task('also new'), localId: 'l3', modified: 0, deleted: false},
  ];
  let made = 0;
  const steps: SyncStep[] = [];
  await runTodoModule(
    {
      provider: {list: async () => remotes, get: async () => null, create: async c => ({...c, remoteId: `n${++made}`, modified: 0}), update: async () => null, remove: async () => {}},
      store: {list: async () => rows, create: async c => ({...c, localId: 'l9', modified: 0, deleted: false}), update: async () => rows[0], remove: async () => {}},
      progress: s => steps.push(s),
    },
    // The linked pair is unchanged on both sides, so the compare sends nothing either way.
    [{remoteId: 'r1', localId: 'l1', fingerprint: fingerprint(task('linked'))}],
    () => 9,
    {sendTabletOnly: true},
  );
  expect(lines(steps)).toEqual([
    'read todoist 0/?',
    'read - 0/?',
    'send todoist 0/1',
    'send todoist 1/1',
    'write todoist 0/1',
    'write todoist 1/1',
    'send todoist 0/2',
    'send todoist 1/2',
    'send todoist 2/2',
  ]);
  expect(steps.every(s => s.module === 'todo')).toBe(true);
});
