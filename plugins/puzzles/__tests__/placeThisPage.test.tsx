/** «This page» puts the puzzle on the current page when it is empty, «New page after» after it (#662). */
import {PluginCommAPI, PluginFileAPI, PluginNoteAPI} from 'sn-plugin-lib';
import {pressables, shownTexts} from '@ink-tools/ui-kit/problemTest';
import {BINAIRO} from '../src/games/binairo';
import {playCopy} from '../src/play/copy';
import {devicePages, PAGE_FILE_MODULE, type Here} from '../src/play/pages';
import {fakeKept, fakePages, mount, press} from '../testing/gameView';

const choice = (label: string) => `${playCopy['place.title']}: ${label}`;
const thisPage = (tree: Awaited<ReturnType<typeof mount>>) => pressables(tree.root, choice(playCopy['place.this']))[0];

describe('the place of a new puzzle in the game view', () => {
  test('on an empty page both places can be picked', async () => {
    const tree = await mount(BINAIRO, fakePages({empty: true}).pages);
    expect(thisPage(tree).props.accessibilityState?.disabled).toBeFalsy();
    expect(pressables(tree.root, choice(playCopy['place.after']))[0].props.accessibilityState?.checked).toBe(true);
  });

  test('on a page with content «This page» cannot be picked and says why', async () => {
    const tree = await mount(BINAIRO, fakePages({empty: false}).pages);
    expect(thisPage(tree).props.accessibilityState?.disabled).toBe(true);
    expect(shownTexts(tree.root)).toContain(playCopy['place.notEmpty']);
  });

  test('«This page» adds the puzzle on the current page and is kept for the game', async () => {
    const fake = fakePages({empty: true});
    const kept = fakeKept();
    const tree = await mount(BINAIRO, fake.pages, () => {}, kept);
    await press(tree, choice(playCopy['place.this']));
    expect(shownTexts(tree.root)).toContain(playCopy['new.noteThis']);
    await press(tree, playCopy['new.add']);
    expect(fake.inserted.map(page => page.place)).toEqual(['this']);
    expect(kept.file.binairo.place).toBe('this');

    // The kept place shows again on the next empty page, and falls back on a page with content.
    const again = await mount(BINAIRO, fakePages({empty: true}).pages, () => {}, kept);
    expect(thisPage(again).props.accessibilityState?.checked).toBe(true);
    const full = fakePages({empty: false});
    const elsewhere = await mount(BINAIRO, full.pages, () => {}, kept);
    await press(elsewhere, playCopy['new.add']);
    expect(full.inserted.map(page => page.place)).toEqual(['after']);
  });

  test('a page that cannot be read keeps «This page» back and says why', async () => {
    const tree = await mount(BINAIRO, fakePages({empty: 'fail'}).pages);
    expect(thisPage(tree).props.accessibilityState?.disabled).toBe(true);
    expect(shownTexts(tree.root)).toContain(playCopy['place.unread']);
  });

  test('«This page» on a page written on since the view read it reads the page again, with no Error', async () => {
    const fake = fakePages({empty: true});
    const tree = await mount(BINAIRO, fake.pages);
    await press(tree, choice(playCopy['place.this']));
    fake.fill(false);
    await press(tree, playCopy['new.add']);
    expect(fake.inserted).toEqual([]);
    expect(shownTexts(tree.root)).not.toContain(playCopy['error.add']);
    expect(thisPage(tree).props.accessibilityState?.disabled).toBe(true);
    expect(pressables(tree.root, choice(playCopy['place.after']))[0].props.accessibilityState?.checked).toBe(true);
    // The next Add Page goes after the page, as the view now offers.
    await press(tree, playCopy['new.add']);
    expect(fake.inserted.map(page => page.place)).toEqual(['after']);
  });
});

const mocked = (fn: unknown) => fn as jest.Mock;
const NOTE = '/storage/emulated/0/Note/Puzzles.note';
const HERE: Here = {notePath: NOTE, page: 2, size: {width: 1920, height: 2560}, orientation: 'portrait'};
const CODE = 'MZ-10X13-E-7K2Q9X';
const PNG = new Uint8Array([137, 80, 78, 71]);
const modules = {[PAGE_FILE_MODULE]: {writeBase64: async () => true, removePages: async () => 1}};

describe('«This page» on the tablet (#662)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    mocked(PluginNoteAPI.saveCurrentNote).mockResolvedValue({success: true, result: true});
    mocked(PluginCommAPI.jumpToPage).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.insertNotePage).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.removeNotePage).mockResolvedValue({success: true, result: true});
    mocked(PluginFileAPI.getNotePageTemplate).mockResolvedValue({success: true, result: {name: 'style_white', md5: ''}});
    mocked(PluginFileAPI.getKeyWords).mockResolvedValue({success: true, result: []});
  });

  test('an empty page is one with no element, no keyword and no puzzle background', async () => {
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: []});
    await expect(devicePages(modules).empty(HERE)).resolves.toEqual({ok: true, value: true});
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: [{type: 0}]});
    await expect(devicePages(modules).empty(HERE)).resolves.toEqual({ok: true, value: false});
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: []});
    // A typed keyword is a footer entry, not an element: the page still holds it.
    mocked(PluginFileAPI.getKeyWords).mockResolvedValue({success: true, result: [{keyword: 'plan', index: 1}]});
    await expect(devicePages(modules).empty(HERE)).resolves.toEqual({ok: true, value: false});
    expect(PluginFileAPI.getKeyWords).toHaveBeenCalledWith(NOTE, [HERE.page]);
    mocked(PluginFileAPI.getKeyWords).mockResolvedValue({success: true, result: []});
    mocked(PluginFileAPI.getNotePageTemplate).mockResolvedValue({success: true, result: {name: `user_${CODE}`, md5: ''}});
    await expect(devicePages(modules).empty(HERE)).resolves.toEqual({ok: true, value: false});
  });

  test('inserts the puzzle after the page, then removes the empty page, so no page is added', async () => {
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: []});
    await expect(devicePages(modules).insert(HERE, CODE, PNG, 'this')).resolves.toEqual({ok: true, value: true});
    expect(mocked(PluginFileAPI.insertNotePage).mock.calls[0][0]).toEqual(expect.objectContaining({notePath: NOTE, page: 3}));
    expect(PluginFileAPI.removeNotePage).toHaveBeenCalledWith(NOTE, 2);
    // The puzzle's page took the empty one's place, so the note shows that place.
    expect(PluginCommAPI.jumpToPage).toHaveBeenCalledWith(2);
    expect(mocked(PluginFileAPI.insertNotePage).mock.invocationCallOrder[0]).toBeLessThan(mocked(PluginFileAPI.removeNotePage).mock.invocationCallOrder[0]);
  });

  test('a page written on since the view read it is left whole', async () => {
    mocked(PluginFileAPI.getElements).mockResolvedValue({success: true, result: [{type: 0}]});
    await expect(devicePages(modules).insert(HERE, CODE, PNG, 'this')).resolves.toEqual(expect.objectContaining({ok: false}));
    expect(PluginFileAPI.insertNotePage).not.toHaveBeenCalled();
    expect(PluginFileAPI.removeNotePage).not.toHaveBeenCalled();
  });

  test('«New page after» removes nothing', async () => {
    await expect(devicePages(modules).insert(HERE, CODE, PNG)).resolves.toEqual({ok: true, value: true});
    expect(PluginFileAPI.removeNotePage).not.toHaveBeenCalled();
  });
});

describe('the «New page» words with «This page» picked (#697)', () => {
  test('no label promises a new page on «This page», and the «New page» words return on «New page after»', async () => {
    const tree = await mount(BINAIRO, fakePages({empty: true}).pages);
    const titles = BINAIRO.options.map(option => option.title);
    expect(titles.some(title => title.startsWith('New page'))).toBe(true);
    expect(shownTexts(tree.root)).toContain(playCopy['new.caption']);
    await press(tree, choice(playCopy['place.this']));
    const texts = shownTexts(tree.root);
    expect(texts).toContain('New puzzle');
    expect(texts).toContain('New puzzle size');
    expect(texts).toContain('New puzzle difficulty');
    expect(texts.filter(text => String(text).startsWith('New page') && text !== playCopy['place.after'])).toEqual([]);
    await press(tree, choice(playCopy['place.after']));
    expect(shownTexts(tree.root)).toContain(playCopy['new.caption']);
    expect(shownTexts(tree.root)).toContain(playCopy.size);
  });
});
