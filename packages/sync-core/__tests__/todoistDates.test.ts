import {createTodoistProvider, fromTodoist, localDate, toTodoistBody, updateBody} from '../src';

type Due = {date?: string; datetime?: string; is_recurring?: boolean};
const content = (over: Partial<{title: string; detail: string; due: number | null; completed: boolean}> = {}) => ({
  title: 'Pay rent',
  detail: '',
  due: null,
  completed: false,
  ...over,
});
const raw = (due: Due | null, over: Record<string, unknown> = {}) => ({id: '7', content: 'Pay rent', description: '', checked: false, due, ...over});

// packages/jest.config.js runs the suite west of UTC, where a date-only due read as UTC midnight
// showed the day before (#679).
test('the zone is west of UTC', () => {
  expect(new Date(Date.UTC(2026, 11, 1, 0)).getDate()).toBe(30);
});

test('bug 1: a date-only Todoist task shows its own day on the tablet', () => {
  const due = fromTodoist(raw({date: '2026-12-01'})).due as number;
  expect(localDate(due)).toBe('2026-12-01');
  expect(new Date(due).getHours()).toBe(12);
});

test('bug 2: a tablet date goes to Todoist as the local day, with no time', () => {
  // Confirmed at 22:30 local, already the next day in UTC.
  const late = new Date(2026, 11, 1, 22, 30).getTime();
  expect(toTodoistBody(content({due: late}))).toEqual({content: 'Pay rent', description: '', due_date: '2026-12-01'});
  expect(updateBody(raw({date: '2026-11-28'}), content({due: late}))).toEqual({due_date: '2026-12-01'});
});

test('bug 2: a timed Todoist task moved one day on the tablet keeps its time of day', () => {
  const before = raw({datetime: '2026-12-01T17:15:00Z'}); // 14:15 local
  const moved = new Date(2026, 11, 2, 9, 41).getTime();
  const body = updateBody(before, content({due: moved}));
  expect(body).toEqual({due_datetime: '2026-12-02T17:15:00Z'});
  // API v1 writes the time in `date` itself.
  expect(updateBody(raw({date: '2026-12-01T17:15:00Z'}), content({due: moved}))).toEqual({due_datetime: '2026-12-02T17:15:00Z'});
});

test('the due is sent only when its local day changed', () => {
  const sameDay = new Date(2026, 11, 1, 8).getTime();
  expect(updateBody(raw({date: '2026-12-01'}), content({due: sameDay}))).toEqual({});
  expect(updateBody(raw({date: '2026-12-01'}), content({due: null}))).toEqual({due_string: 'no date'});
  expect(updateBody(raw(null), content({due: null}))).toEqual({});
  expect(updateBody(raw(null), content({title: 'Pay rent today', detail: 'by card'}))).toEqual({content: 'Pay rent today', description: 'by card'});
});

test('bug 4: a recurring task never gets a due, and completing it is close alone', async () => {
  const recurring = raw({date: '2026-12-01', is_recurring: true});
  const otherDay = new Date(2026, 11, 5, 10).getTime();
  expect(updateBody(recurring, content({due: otherDay}))).toEqual({});
  expect(updateBody(recurring, content({due: null, title: 'Pay the rent'}))).toEqual({content: 'Pay the rent'});

  const calls: string[] = [];
  const provider = createTodoistProvider({
    token: 't',
    fetch: async (url, init) => {
      calls.push(`${init.method} ${url}`);
      return {ok: true, status: 200, json: async () => recurring, text: async () => ''};
    },
  });
  const done = await provider.update('7', content({due: fromTodoist(recurring).due, completed: true}));
  expect(calls).toEqual(['GET https://api.todoist.com/api/v1/tasks/7', 'POST https://api.todoist.com/api/v1/tasks/7/close']);
  expect(done?.completed).toBe(true);
});
