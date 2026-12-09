/** Each line in the row of the module it is about, since Settings has no footer (#774). */
import {defaultSettings, setModule, setProvider} from '@ink-tools/sync-core/settings';
import {changedModules, moduleLive} from '../src/moduleLive';

const ON = {todo: true, calendar: true, digest: false};
const NONE = {todo: false, calendar: false, digest: false};

describe('moduleLive (#774)', () => {
  it('says nothing with nothing to say', () => {
    expect(moduleLive({on: ON})).toEqual({});
  });

  it('puts the running step and its count in its own module row only', () => {
    const live = moduleLive({on: ON, progress: {module: 'calendar', label: 'Sending 12 of 40 events to Google', done: 12, total: 40}});
    expect(live).toEqual({calendar: {line: 'Sending 12 of 40 events to Google', progress: {done: 12, total: 40}}});
  });

  it('puts the last error in its module row, and a running step wins over it', () => {
    const lastError = {module: 'todo' as const, line: 'Last error, at 14:05: could not send changes to Todoist.'};
    expect(moduleLive({on: ON, lastError})).toEqual({todo: {line: lastError.line}});
    const both = moduleLive({on: ON, lastError, progress: {module: 'todo', label: 'Reading tasks from Todoist', done: 3}});
    expect(both.todo).toEqual({line: 'Reading tasks from Todoist', progress: {done: 3, total: undefined}});
  });

  it('puts a failure about no one module in every module that is on, or the first one when none is', () => {
    const blocking = ['The sync did not start: no internet connection.'];
    expect(Object.keys(moduleLive({on: ON, blocking})).sort()).toEqual(['calendar', 'todo']);
    expect(moduleLive({on: NONE, blocking})).toEqual({todo: {line: blocking[0]}});
  });

  it("puts a provider's failure in the rows of the modules that use it", () => {
    const line = 'The Todoist sign-in sent from the phone did not read, so it was deleted.';
    expect(moduleLive({on: ON, providerLines: [{provider: 'todoist', line}]})).toEqual({todo: {line}});
  });

  it('shows the first, most urgent line, and a long one whole for the row to cut', () => {
    const long = 'The change was not saved, so it is lost when Account Sync restarts: '.repeat(3);
    const live = moduleLive({on: ON, blocking: [long], moduleLines: [{module: 'todo', line: 'To-Do: 2 of what Account Sync wrote did not go.'}]});
    expect(live.todo?.line).toBe(long);
  });
});

describe('changedModules (#774)', () => {
  const base = defaultSettings();
  it('names the module whose switch, or whose provider, changed', () => {
    expect(changedModules(base, setModule(base, 'calendar', true))).toEqual(['calendar']);
    const calendar = setModule(base, 'calendar', true);
    expect(changedModules(calendar, setProvider(calendar, 'icloud', true))).toEqual(['calendar']);
  });
  it('names none for a change of no switch', () => {
    expect(changedModules(base, {...base, icsFeeds: ['https://example.com/a.ics']})).toEqual([]);
  });
});

test("a removal waiting behind another module's pass is said in its own row too (#774)", () => {
  const live = moduleLive({
    on: ON,
    progress: {module: 'calendar', label: 'Sending 12 of 40 events to Google; then removing from the tablet To-Do', done: 12, total: 40},
    removal: {state: 'waiting', module: 'todo'},
  });
  expect(live.todo).toEqual({line: 'Removing from the tablet To-Do starts when this sync ends.'});
  expect(live.calendar?.progress).toEqual({done: 12, total: 40});
});
