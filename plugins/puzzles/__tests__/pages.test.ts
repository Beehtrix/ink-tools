/** The note pages a game reads and writes (#386), against sn-adapter's SDK mock. */
import {PluginCommAPI, PluginFileAPI, PluginNoteAPI} from 'sn-plugin-lib';
import {toBase64} from '@ink-tools/puzzle-core';
import {devicePages, PAGE_FILE_MODULE, PAGE_FOLDER, systemTemplateFor, type Here} from '../src/play/pages';

const mocked = (fn: unknown) => fn as jest.Mock;
const NOTE = '/storage/emulated/0/Note/Puzzles.note';
const HERE: Here = {notePath: NOTE, page: 2, size: {width: 1920, height: 2560}, orientation: 'portrait'};
const CODE = 'MZ-10X13-E-7K2Q9X';
const PNG = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

describe('the current page', () => {
  test('is the open note, its page and its orientation', async () => {
    mocked(PluginCommAPI.getCurrentFilePath).mockResolvedValue({success: true, result: NOTE});
    mocked(PluginCommAPI.getCurrentPageNum).mockResolvedValue({success: true, result: 2});
    mocked(PluginFileAPI.getPageSize).mockResolvedValue({success: true, result: {width: 2560, height: 1920}});
    await expect(devicePages({}).here()).resolves.toEqual({ok: true, value: {...HERE, size: {width: 2560, height: 1920}, orientation: 'landscape'}});
  });

  test('asks for the note and its page at once, not one after the other (#602)', async () => {
    let answerPath: (value: unknown) => void = () => {};
    mocked(PluginCommAPI.getCurrentFilePath).mockReturnValue(new Promise(resolve => {
      answerPath = resolve;
    }));
    mocked(PluginCommAPI.getCurrentPageNum).mockResolvedValue({success: true, result: 2});
    mocked(PluginFileAPI.getPageSize).mockResolvedValue({success: true, result: {width: 1920, height: 2560}});
    const read = devicePages({}).here();
    await Promise.resolve();
    expect(PluginCommAPI.getCurrentPageNum).toHaveBeenCalled();
    answerPath({success: true, result: NOTE});
    await expect(read).resolves.toEqual({ok: true, value: HERE});
  });

  test('with no note open is a failure', async () => {
    mocked(PluginCommAPI.getCurrentFilePath).mockResolvedValue({success: false, error: {code: 118, message: 'The handwriting app is not open'}});
    await expect(devicePages({}).here()).resolves.toEqual(expect.objectContaining({ok: false, code: 118}));
  });

  test('names its puzzle by its background', async () => {
    mocked(PluginFileAPI.getNotePageTemplate).mockResolvedValue({success: true, result: {name: `user_${CODE}`, md5: 'x'}});
    await expect(devicePages({}).codeOf(HERE)).resolves.toEqual({ok: true, value: CODE});
  });
});

describe('a new page', () => {
  const written: [string, string][] = [];
  const cleared: string[] = [];
  beforeEach(() => {
    written.length = 0;
    cleared.length = 0;
  });
  const writeBase64 = async (path: string, base64: string) => {
    written.push([path, base64]);
    return true;
  };
  const removePages = async (folder: string) => {
    cleared.push(folder);
    return 2;
  };
  const modules = {[PAGE_FILE_MODULE]: {writeBase64, removePages}};

  test('waits in the hidden plugin folder, never in MyStyle, which Supernote Cloud syncs', () => {
    expect(PAGE_FOLDER).toBe('/storage/emulated/0/.data/plugin/inktools-puzzles/pages');
    expect(PAGE_FOLDER).not.toContain('MyStyle');
  });

  test('writes the PNG named by its code and inserts it after the saved page', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
    const path = `${PAGE_FOLDER}/${CODE}.png`;
    expect(written).toEqual([[path, toBase64(PNG)]]);
    expect(PluginFileAPI.insertNotePage).toHaveBeenCalledWith({notePath: NOTE, page: 3, template: path});
  });

  test('logs the write, the save and the insert apart, the inserting line before the insert (#602)', async () => {
    const lines: string[] = [];
    mocked(console.log).mockImplementation((line: string) => lines.push(line));
    let now = 1000;
    const step = (ms: number) => {
      now += ms;
    };
    const timedModules = {[PAGE_FILE_MODULE]: {writeBase64: async () => {
      step(30);
      return true;
    }, removePages}};
    mocked(PluginNoteAPI.saveCurrentNote).mockImplementation(async () => {
      step(400);
      return {success: true, result: true};
    });
    mocked(PluginFileAPI.insertNotePage).mockImplementation(async () => {
      lines.push('insert called');
      step(2500);
      return {success: true, result: true};
    });
    await expect(devicePages(timedModules, () => now).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
    expect(lines.slice(0, 4)).toEqual([
      `Puzzles: ${CODE}: write 30 ms`,
      `Puzzles: ${CODE}: save 400 ms, inserting after page 2`,
      'insert called',
      `Puzzles: ${CODE}: insert 2500 ms`,
    ]);
  });

  test('shows the new page after the insert, as the note reloads on the page it showed (#602)', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    mocked(PluginCommAPI.jumpToPage).mockResolvedValue({success: true, result: true});
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
    expect(PluginCommAPI.jumpToPage).toHaveBeenCalledWith(3);
  });

  test('a refused jump keeps the insert a success, as the page is in the note (#602)', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    mocked(PluginCommAPI.jumpToPage).mockResolvedValue({success: false, error: {code: 904, message: 'no'}});
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
    expect(cleared).toEqual([PAGE_FOLDER]);
  });

  test('deletes its picture right after the insert, as the note keeps its own copy (#541)', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
    expect(cleared).toEqual([PAGE_FOLDER]);
  });

  test('a refused delete after the insert keeps the insert a success (#541)', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    const refusing = {[PAGE_FILE_MODULE]: {writeBase64, removePages: async () => {
      throw new Error('no DELETE permission');
    }}};
    await expect(devicePages(refusing).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
  });

  test('keeps its picture when the insert fails, for the next view to delete', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: false});
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual(expect.objectContaining({ok: false}));
    expect(cleared).toEqual([]);
  });

  test('the page files an earlier insert left are deleted', async () => {
    await expect(devicePages(modules).clear()).resolves.toEqual({ok: true, value: 2});
    expect(cleared).toEqual([PAGE_FOLDER]);
  });

  test('is not inserted when the note does not save', async () => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: false});
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual(expect.objectContaining({ok: false}));
    expect(PluginFileAPI.insertNotePage).not.toHaveBeenCalled();
  });

  test('fails when the page file module is not loaded', async () => {
    await expect(devicePages({}).insert(HERE, CODE, PNG)).resolves.toEqual(expect.objectContaining({ok: false, message: expect.stringContaining(PAGE_FILE_MODULE)}));
    await expect(devicePages({}).clear()).resolves.toEqual(expect.objectContaining({ok: false}));
    expect(PluginFileAPI.insertNotePage).not.toHaveBeenCalled();
  });
});

describe('the ink of a page', () => {
  test('is its strokes in page pixels, read after the note saved', async () => {
    const points = [{x: 0, y: 0}, {x: 1, y: 1}];
    const stroke = {type: 0, stroke: {points: {size: async () => points.length, getRange: async (start: number, count: number) => points.slice(start, start + count)}}};
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: [stroke, {type: 200}]});
    const ink = await devicePages({}).ink(HERE);
    expect(ink).toEqual({ok: true, value: [{points: [{x: 0, y: 0}, {x: 1, y: 1}], element: stroke}]});
    expect(PluginFileAPI.getElements).toHaveBeenCalledWith(2, NOTE);
  });
});

describe('the note\'s own template (#663)', () => {
  const SYSTEM = ['style_white', 'style_8mm_lines', 'style_8mm_lines_dots'];
  test('is the system name the page\'s background equals or starts with, the longest', () => {
    expect(systemTemplateFor('style_white', SYSTEM)).toBe('style_white');
    expect(systemTemplateFor('style_white_a5x2', SYSTEM)).toBe('style_white');
    expect(systemTemplateFor('style_8mm_lines_dots_a5x2', SYSTEM)).toBe('style_8mm_lines_dots');
  });

  test('is the plain page for a user template or no earlier plain page, else the first system one', () => {
    expect(systemTemplateFor('user_my_grid', SYSTEM)).toBe('style_white');
    expect(systemTemplateFor('style_whiteboard', SYSTEM)).toBe('style_white');
    expect(systemTemplateFor(null, SYSTEM)).toBe('style_white');
    expect(systemTemplateFor(null, ['style_8mm_lines'])).toBe('style_8mm_lines');
  });
});

describe('an empty copy of a puzzle page (#663)', () => {
  const PUZZLE = `user_${CODE}`;
  /** The note's pages by background, from 0; the current one is `HERE.page`. */
  const backgrounds = (names: string[]) =>
    mocked(PluginFileAPI.getNotePageTemplate).mockImplementation(async (_note: string, page: number) => ({success: true, result: {name: names[page], md5: ''}}));
  beforeEach(() => {
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: []});
    mocked(PluginFileAPI.getKeyWords).mockResolvedValue({success: true, result: []});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.removeNotePage).mockResolvedValue({success: true, result: true});
    mocked(PluginCommAPI.jumpToPage).mockResolvedValue({success: true, result: true});
    mocked(PluginCommAPI.getNoteSystemTemplates).mockResolvedValue([{name: 'style_white'}, {name: 'style_8mm_lines'}]);
  });

  test('is an empty page with the background of the page before, naming the first of the run', async () => {
    backgrounds(['style_white_a5x2', PUZZLE, PUZZLE]);
    await expect(devicePages({}).copyOf(HERE)).resolves.toEqual({ok: true, value: 1});
    backgrounds([PUZZLE, PUZZLE, PUZZLE]);
    await expect(devicePages({}).copyOf(HERE)).resolves.toEqual({ok: true, value: 0});
  });

  test('is no copy with ink, a keyword, another background or on the first page', async () => {
    backgrounds(['style_white', PUZZLE, PUZZLE]);
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: [{type: 0}]});
    await expect(devicePages({}).copyOf(HERE)).resolves.toEqual({ok: true, value: null});
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: []});
    mocked(PluginFileAPI.getKeyWords).mockResolvedValue({success: true, result: [{keyword: 'plan', index: 1}]});
    await expect(devicePages({}).copyOf(HERE)).resolves.toEqual({ok: true, value: null});
    mocked(PluginFileAPI.getKeyWords).mockResolvedValue({success: true, result: []});
    backgrounds(['style_white', 'user_MZ-18X24-H-OTHER', PUZZLE]);
    await expect(devicePages({}).copyOf(HERE)).resolves.toEqual({ok: true, value: null});
    // Two blank pages alike are no copy of a puzzle.
    backgrounds(['style_white', 'style_white', 'style_white']);
    await expect(devicePages({}).copyOf(HERE)).resolves.toEqual({ok: true, value: null});
    backgrounds([PUZZLE]);
    await expect(devicePages({}).copyOf({...HERE, page: 0})).resolves.toEqual({ok: true, value: null});
    expect(PluginFileAPI.getNotePageTemplate).not.toHaveBeenCalledWith(NOTE, -1);
  });

  test('is made blank: a page of the note\'s template after it, then the copy removed and the blank page shown', async () => {
    backgrounds(['style_white_a5x2', PUZZLE, PUZZLE]);
    await expect(devicePages({}).blank(HERE)).resolves.toEqual({ok: true, value: true});
    expect(PluginFileAPI.insertNotePage).toHaveBeenCalledWith({notePath: NOTE, page: 3, template: 'style_white'});
    expect(PluginFileAPI.removeNotePage).toHaveBeenCalledWith(NOTE, 2);
    expect(mocked(PluginFileAPI.insertNotePage).mock.invocationCallOrder[0]).toBeLessThan(mocked(PluginFileAPI.removeNotePage).mock.invocationCallOrder[0]);
    expect(PluginCommAPI.jumpToPage).toHaveBeenCalledWith(2);
  });

  test('a stroke written since the offer stops it, and nothing is inserted or removed', async () => {
    backgrounds(['style_white', PUZZLE, PUZZLE]);
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: [{type: 0}]});
    await expect(devicePages({}).blank(HERE)).resolves.toEqual(expect.objectContaining({ok: false, message: 'page 2 is no longer an empty copy'}));
    expect(PluginFileAPI.insertNotePage).not.toHaveBeenCalled();
    expect(PluginFileAPI.removeNotePage).not.toHaveBeenCalled();
  });

  test('a refused removal keeps the blank page after the copy and shows it', async () => {
    backgrounds(['style_white', PUZZLE, PUZZLE]);
    mocked(PluginFileAPI.removeNotePage).mockResolvedValue({success: true, result: false});
    await expect(devicePages({}).blank(HERE)).resolves.toEqual({ok: true, value: true});
    expect(PluginCommAPI.jumpToPage).toHaveBeenCalledWith(3);
  });
});
