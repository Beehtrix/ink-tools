/**
 * An event changed on the tablet and at the source between two syncs is merged field by field (#769):
 * a field changed on one side keeps that change; the same field changed on both sides takes the later
 * change (#87, owner D14 A), a tie or an unknown time the source's, and its older value reaches the
 * status.
 */
import {CalendarEvent, CalendarProvider, DeviceCalendarStore, syncCalendar} from '../src/calendar';
import {CalendarWriter, conflictWarnings, pushCalendarEdits} from '../src/push';
import {calendarRun} from '../src/status';
import {fromGoogleEvent} from '../src/google';

const ev = (o: Partial<CalendarEvent> = {}): CalendarEvent => ({
  eventId: 'e1', calendarId: 'c1', title: 'Dentist', content: '', start: Date.UTC(2026, 10, 20, 9), end: Date.UTC(2026, 10, 20, 10), allDay: false, ...o,
});
const window = {from: Date.UTC(2026, 10, 1), to: Date.UTC(2026, 11, 1)};

/** The tablet's row, the source's event and the last pull's baseline, then push and pull in order. */
async function sync(tablet: CalendarEvent, source: CalendarEvent, baseline = ev()) {
  const sent: CalendarEvent[] = [];
  const writer: CalendarWriter = {
    createEvent: async () => 'new',
    updateEvent: async e => { sent.push(e); },
    deleteEvent: async () => undefined,
  };
  const push = await pushCalendarEdits([{event: tablet, cancelled: false}], [baseline], writer, undefined, [source]);
  const pushed = sent.map(e => e.title);
  // The pull reads the source again: it holds what the push sent.
  const sourceAfter = sent[0] ?? source;
  const written: string[] = [];
  const store: DeviceCalendarStore = {
    listOurs: async () => [tablet],
    create: async () => undefined,
    update: async e => { written.push(e.title); },
    remove: async () => undefined,
  };
  const provider: CalendarProvider = {
    listCalendars: async () => [{calendarId: 'c1', name: 'Work'}],
    listEvents: async () => [sourceAfter],
  };
  const pull = await syncCalendar(provider, store, window);
  return {push, pushed, sent, written, pull};
}

test('the source changed later: its version stays, the tablet edit is kept in the status', async () => {
  const r = await sync(ev({title: 'Dentist 10h', modified: 2000}), ev({title: 'Dentist moved', modified: 3000}));
  expect(r.pushed).toEqual([]);
  expect(r.written).toEqual(['Dentist moved']);
  expect(r.push.conflicts).toEqual([{field: 'title', kept: 'remote', lost: '"Dentist 10h"', title: 'Dentist moved'}]);
  const run = calendarRun(5, r.pull, conflictWarnings(r.push.conflicts));
  expect(run.warnings).toEqual([`Changed on both sides: kept the source's title of "Dentist moved"; the tablet's was "Dentist 10h"`]);
});

test('the tablet changed later: its title goes with the notes only the source changed, and the source title is kept in the status', async () => {
  const r = await sync(ev({title: 'Dentist 10h', modified: 4000}), ev({title: 'Dentist moved', content: 'room 2', modified: 3000}));
  expect(r.sent).toMatchObject([{title: 'Dentist 10h', content: 'room 2'}]);
  expect(r.written).toEqual(['Dentist 10h']);
  expect(conflictWarnings(r.push.conflicts)).toEqual([`Changed on both sides: kept the tablet's title of "Dentist 10h"; the source's was "Dentist moved"`]);
});

test('the title changed on the tablet and the time at the source: both are kept, with no conflict (#769)', async () => {
  const moved = {start: Date.UTC(2026, 10, 21, 9), end: Date.UTC(2026, 10, 21, 10)};
  const r = await sync(ev({title: 'Dentist 10h', modified: 2000}), ev({...moved, modified: 3000}));
  expect(r.sent).toMatchObject([{title: 'Dentist 10h', ...moved}]);
  expect(r.written).toEqual(['Dentist 10h']);
  expect(r.push.conflicts).toEqual([]);
});

test('the time is one field: a start from one side never pairs with an end from the other (#769)', async () => {
  const tablet = ev({start: Date.UTC(2026, 10, 20, 8), modified: 4000});
  const source = ev({start: Date.UTC(2026, 10, 20, 7), end: Date.UTC(2026, 10, 20, 11), modified: 3000});
  const r = await sync(tablet, source);
  expect(r.sent).toMatchObject([{start: tablet.start, end: tablet.end}]);
  expect(conflictWarnings(r.push.conflicts)).toEqual([
    `Changed on both sides: kept the tablet's time of "Dentist"; the source's was 2026-11-20T07:00:00.000Z to 2026-11-20T11:00:00.000Z`,
  ]);
});

test('the source kept every field both sides changed, and the tablet changed no other: nothing is pushed (#769)', async () => {
  const r = await sync(ev({title: 'Dentist 10h', modified: 2000}), ev({title: 'Dentist moved', content: 'room 2', modified: 3000}));
  expect(r.pushed).toEqual([]);
  expect(r.push.skipped).toBe(1);
  expect(r.written).toEqual(['Dentist moved']);
});

test('hidden on the tablet and changed at the source: the later side takes the whole event (#87)', async () => {
  const deleted: string[] = [];
  const writer: CalendarWriter = {
    createEvent: async () => 'new',
    updateEvent: async () => undefined,
    deleteEvent: async (_, id) => { deleted.push(id); },
  };
  const source = ev({title: 'Dentist moved', content: 'room 2', modified: 3000});
  const later = await pushCalendarEdits([{event: ev({modified: 4000}), cancelled: true}], [ev()], writer, undefined, [source]);
  expect(deleted).toEqual(['e1']);
  expect(conflictWarnings(later.conflicts)).toEqual([
    `Changed on both sides: kept the tablet's version of "Dentist moved"; the source's was "Dentist moved" at 2026-11-20T09:00:00.000Z, notes "room 2"`,
  ]);
  const earlier = await pushCalendarEdits([{event: ev({modified: 2000}), cancelled: true}], [ev()], writer, undefined, [source]);
  expect(deleted).toEqual(['e1']);
  expect(earlier.skipped).toBe(1);
  expect(conflictWarnings(earlier.conflicts)).toEqual([`Changed on both sides: kept the source's version of "Dentist moved"; the tablet's was deleted`]);
});

test('a tie, or a source with no change time (ICS), goes to the source', async () => {
  for (const source of [ev({title: 'Dentist moved', modified: 4000}), ev({title: 'Dentist moved'})]) {
    const r = await sync(ev({title: 'Dentist 10h', modified: 4000}), source);
    expect(r.pushed).toEqual([]);
    expect(r.push.conflicts.map(c => c.kept)).toEqual(['remote']);
  }
});

test('a change on the tablet only is pushed with no conflict', async () => {
  const r = await sync(ev({title: 'Dentist 10h', modified: 2000}), ev({modified: 1000}));
  expect(r.pushed).toEqual(['Dentist 10h']);
  expect(r.push.conflicts).toEqual([]);
});

test("Google's updated time is the source's change time", () => {
  const google = {id: 'e1', start: {dateTime: '2026-11-20T09:00:00Z'}, end: {dateTime: '2026-11-20T10:00:00Z'}};
  expect(fromGoogleEvent('c1', {...google, updated: '2026-11-19T08:00:00Z'})?.modified).toBe(Date.UTC(2026, 10, 19, 8));
  expect(fromGoogleEvent('c1', google)).not.toHaveProperty('modified');
});
