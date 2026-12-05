/**
 * The insert buttons follow their Settings switches (#710): on by default, a switch turned off
 * removes its button, on again registers it once, and only a button this runtime holds is removed.
 */
import {INSERT_BUTTONS, resetInsertButtonsForTests, syncInsertButtons, turnInsertSwitch} from '../src/insert/buttons';
import {INSERT_DEFAULT, loadSettings} from '../src/settings/device';
import type {Relay} from '../src/native';

const ok = <T>(value: T) => ({ok: true as const, value});

function deps() {
  return {
    register: jest.fn().mockResolvedValue(ok(true)),
    unregister: jest.fn().mockResolvedValue(ok(true)),
    log: jest.fn(),
  };
}

const all = (on: boolean) => ({insertPicture: on, insertPage: on, addPageToNote: on});

beforeEach(resetInsertButtonsForTests);

test('a settings file with no insert keys reads each switch as on', async () => {
  const native = {readText: async () => ok('{"fingerprint":"f"}')} as unknown as Relay;
  const settings = await loadSettings(native, async () => ok('/dir'));
  expect(INSERT_DEFAULT).toBe(true);
  expect([settings.insertPicture, settings.insertPage, settings.addPageToNote]).toEqual([true, true, true]);
});

test('a switch stored off stays off', async () => {
  const native = {readText: async () => ok('{"insertPage":false}')} as unknown as Relay;
  const settings = await loadSettings(native, async () => ok('/dir'));
  expect(settings.insertPage).toBe(false);
  expect(settings.insertPicture).toBe(true);
});

test('each button follows its switch, once, on the note or the Document toolbar', async () => {
  const d = deps();
  await syncInsertButtons(all(true), d);
  expect(d.register.mock.calls.map(([, where, config]) => [where[0], config.name])).toEqual([
    ['NOTE', 'Insert Picture…'],
    ['NOTE', 'Insert PDF Page…'],
    ['DOC', 'Add Page to Note'],
  ]);
  await syncInsertButtons(all(true), d);
  expect(d.register).toHaveBeenCalledTimes(3);

  await syncInsertButtons({...all(true), insertPage: false}, d);
  expect(d.unregister.mock.calls).toEqual([[INSERT_BUTTONS[1].id]]);
  await syncInsertButtons(all(true), d);
  expect(d.register).toHaveBeenCalledTimes(4);
});

test('a switch off at start removes nothing the runtime never registered', async () => {
  const d = deps();
  await syncInsertButtons(all(false), d);
  expect(d.register).not.toHaveBeenCalled();
  expect(d.unregister).not.toHaveBeenCalled();
});

test('a failed register is tried again on the next sync', async () => {
  const d = deps();
  d.register.mockResolvedValueOnce({ok: false, code: 'E', message: 'host'});
  await syncInsertButtons({insertPicture: true, insertPage: false, addPageToNote: false}, d);
  await syncInsertButtons({insertPicture: true, insertPage: false, addPageToNote: false}, d);
  expect(d.register).toHaveBeenCalledTimes(2);
});

describe('turnInsertSwitch', () => {
  const stored = {fingerprint: 'f', pins: {}, last: null, saved: [], background: false, deleteRefused: false, ...all(true)};

  test('a host refusal puts the switch back, saved as the button is, and says why', async () => {
    const save = jest.fn().mockResolvedValue(true);
    const shown = await turnInsertSwitch('insertPage', false, {
      load: async () => stored,
      save,
      sync: async () => [INSERT_BUTTONS[1]],
    });
    expect(shown).toEqual({on: true, problem: 'The tablet did not remove «Insert PDF Page…». Try again.'});
    expect(save.mock.calls[1][0].insertPage).toBe(true);
  });

  test('a switch not saved goes back without touching the buttons', async () => {
    const sync = jest.fn();
    const shown = await turnInsertSwitch('insertPicture', false, {load: async () => stored, save: async () => false, sync});
    expect(shown.on).toBe(true);
    expect(shown.problem).not.toBeNull();
    expect(sync).not.toHaveBeenCalled();
  });

  test('a followed switch shows what was asked, with no line', async () => {
    const shown = await turnInsertSwitch('addPageToNote', false, {load: async () => stored, save: async () => true, sync: async () => []});
    expect(shown).toEqual({on: false, problem: null});
  });
});

test('syncInsertButtons answers the buttons whose host call failed', async () => {
  const d = deps();
  d.register.mockResolvedValueOnce({ok: false, code: 'E', message: 'host'});
  expect((await syncInsertButtons(all(true), d)).map(button => button.key)).toEqual(['insertPicture']);
});
