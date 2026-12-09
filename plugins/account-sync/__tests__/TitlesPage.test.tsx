/**
 * The «Todoist Titles» section (#681, #705): live preview, refusals naming the fields, Restore
 * Defaults, and its place in Settings' two panes.
 */
import React from 'react';
import {Dimensions, Text, TextInput} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {screenBreaks} from '@ink-tools/ui-kit/screenBreaks';
import {CLOSE_TEXT, PREVIEW_FRAME_ID} from '@ink-tools/ui-kit';
import {ok} from '@ink-tools/sn-adapter/official';
import {DEFAULT_TITLE_MARKS, type TitleMarks} from '@ink-tools/sync-core';
import {defaultSettings, setModule, setProvider} from '@ink-tools/sync-core/settings';
import {useTitlesSection} from '../src/TitlesPage';
import {SettingsShell} from '../src/SettingsShell';
import {settingsSections} from '../src/SettingsForm';
import {copy, type CopyKey} from '../src/copy';
import type {Ask} from '../src/SettingsShell';

/** The section's fixed slot above its rows, then every page's rows, so one tree holds every field. */
function Titles({marks, onChange, ask}: {marks: TitleMarks; onChange: (next: TitleMarks) => void; ask?: Ask}) {
  const titles = useTitlesSection(marks, onChange, ask);
  const {fixed, content, after} = titles;
  const pages = [...(titles.pages ?? []), ...(titles.marks.pages ?? [])];
  return (
    <>
      {fixed}
      {content}
      {after}
      {pages.map((page, index) => (
        <React.Fragment key={index}>{typeof page.content === 'function' ? page.content(() => {}) : page.content}</React.Fragment>
      ))}
    </>
  );
}

function render(marks: TitleMarks = DEFAULT_TITLE_MARKS, ask?: Ask) {
  const saved: TitleMarks[] = [];
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Titles marks={marks} onChange={next => saved.push(next)} ask={ask} />);
  });
  return {tree, saved};
}
const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map(node => String(node.props.children));
const field = (tree: ReactTestRenderer, label: string) => tree.root.findAllByType(TextInput).find(input => input.props.accessibilityLabel === label)!;
const type = (tree: ReactTestRenderer, label: string, text: string) => act(() => field(tree, label).props.onChangeText(text));

test('the preview shows #680 marks, and a typed mark changes it at once and is saved', () => {
  const {tree, saved} = render();
  expect(texts(tree)).toContain('!!! Book flights');
  expect(texts(tree)).toContain('Water the plants 🔁');
  type(tree, copy['titles.field.repeat'], '↻');
  expect(texts(tree)).toContain('Water the plants ↻');
  expect(saved.at(-1)?.repeat).toEqual({show: true, text: '↻'});
  // A mark of several characters, any Unicode, as pasted.
  type(tree, copy['titles.field.p1'], '★★');
  expect(texts(tree)).toContain('★★ Book flights');
  // Labels are off by default: their field greys with a dashed outline and says it is disabled.
  expect(field(tree, copy['titles.field.labels']).props.accessibilityState).toEqual({disabled: true});
  expect(field(tree, copy['titles.field.labels']).props.style).toContainEqual(expect.objectContaining({borderStyle: 'dashed'}));
  expect(screenBreaks(tree.root)).toEqual([]);
});

test('a set that cannot be read back says why, naming both fields, and is not saved', () => {
  const {tree, saved} = render();
  type(tree, copy['titles.field.comments'], '🔁');
  expect(texts(tree)).toContain('Not saved: Repeat Mark and Comment Mark are the same. Change one of them. Titles keep the last saved marks until this is fixed.');
  expect(saved).toEqual([]);
  type(tree, copy['titles.field.comments'], '');
  expect(texts(tree)).toContain('Not saved: Comment Mark is empty. Type its characters or turn it off. Titles keep the last saved marks until this is fixed.');
  type(tree, copy['titles.field.comments'], '💭');
  expect(texts(tree).some(t => t.includes('Change one of them') || t.includes('is empty'))).toBe(false);
  expect(saved.at(-1)?.comments.text).toBe('💭');
  expect(texts(tree)).toContain(copy['titles.saved']);
});

test('the sample with every mark stays above the pages, and a long parent word is cut with the cut mark', () => {
  const {tree} = render();
  // The slot under the bar and the preview's last row both show it.
  expect(texts(tree).filter(t => t === '!!! Book flights ❯ Pack the bags 🔁 💬2 📎2')).toHaveLength(2);
  expect(texts(tree)).toContain('Internationaliz… ❯ Pay with miles');
});

test("every sample is a task in ui-kit's preview frame, with the To-Do ring before its title (#776)", () => {
  const {tree} = render();
  const frames = tree.root.findAll(node => node.props.nativeID === PREVIEW_FRAME_ID && typeof node.type === 'string');
  // The slot of each page and the two preview pages.
  expect(frames.length).toBeGreaterThanOrEqual(3);
  for (const frame of frames) {
    const rings = frame.findAll(node => node.props.testID === 'task-ring' && typeof node.type === 'string');
    const titles = frame.findAllByType(Text).slice(1);
    expect(rings.length).toBe(titles.length);
    expect(rings.length).toBeGreaterThan(0);
  }
});

test('a parent length that is not a whole number in order is refused', () => {
  const {tree, saved} = render();
  type(tree, copy['titles.parent.max'], '4');
  expect(texts(tree)).toContain('Not saved: Shortest Parent Name must be 1 or more, and Longest Parent Name at least as long. Titles keep the last saved marks until this is fixed.');
  type(tree, copy['titles.parent.max'], '');
  expect(saved).toEqual([]);
  type(tree, copy['titles.parent.max'], '20');
  expect(saved.at(-1)?.parent.max).toBe(20);
});

test('a mark the keyboard can type warns that typing it reads as the mark; a priority mark does not', () => {
  const {tree} = render();
  expect(texts(tree)).not.toContain(copy['titles.typed']);
  type(tree, copy['titles.field.labels'], '#');
  type(tree, copy['titles.field.repeat'], '~');
  expect(texts(tree).filter(t => t === copy['titles.typed'])).toHaveLength(1);
});

test('Restore Defaults asks first, then brings back exactly #680 set', async () => {
  const mine: TitleMarks = {...DEFAULT_TITLE_MARKS, repeat: {show: true, text: '↻'}};
  const asked: string[] = [];
  const ask: Ask = async question => {
    asked.push(question);
    return ok(true);
  };
  const {tree, saved} = render(mine, ask);
  const restore = tree.root.findAll(n => n.props.label === copy['titles.restore.button'] && typeof n.props.onPress === 'function')[0];
  await act(async () => restore.props.onPress());
  expect(asked).toEqual([copy['titles.restore.confirm']]);
  expect(saved.at(-1)).toEqual(DEFAULT_TITLE_MARKS);
});

/** Account Sync's Settings with the «Todoist Titles» section, as App draws them on the Manta. */
function Settings({saved, ask, onClose = () => {}}: {saved: TitleMarks[]; ask?: Ask; onClose?: () => void}) {
  const settings = setProvider(setModule(defaultSettings(), 'todo', true), 'todoist', true);
  const titles = useTitlesSection(DEFAULT_TITLE_MARKS, next => saved.push(next), ask);
  return (
    <SettingsShell
      state={{kind: 'ready'}}
      onClose={() => titles.leave(onClose)}
      sections={onConnect => settingsSections({settings, onChange: () => {}, onConnect, titles})}
    />
  );
}

describe('Todoist Titles in Settings (#705)', () => {
  beforeEach(() => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({width: 1024, height: 1365.3, scale: 1.875, fontScale: 1});
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const open = (tree: ReactTestRenderer, label: string) =>
    act(() =>
      tree.root
        .find(n => n.props.accessibilityLabel === label && n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function')
        .props.onPress(),
    );

  test('is a section between the modules and Storage, with its preview above its pages', () => {
    const saved: TitleMarks[] = [];
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Settings saved={saved} />);
    });
    const names = tree.root
      .findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' && typeof n.props.accessibilityLabel === 'string')
      .map(n => n.props.accessibilityLabel as string);
    const at = (name: string) => names.indexOf(name);
    expect(at(copy['titles.title'])).toBeGreaterThan(at(copy['module.todo']));
    expect(at(copy['settings.storage'])).toBeGreaterThan(at(copy['titles.title']));
    open(tree, copy['titles.title']);
    expect(texts(tree)).toContain('!!! Book flights ❯ Pack the bags 🔁 💬2 📎2');
    expect(screenBreaks(tree.root)).toEqual([]);
    // Each group is a row that opens its own page, so the section fits one screen (#715, #738).
    const rows = () => tree.root.findAll(n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function').map(n => n.props.accessibilityLabel);
    const missing = (keys: readonly CopyKey[]) => keys.filter(key => !rows().includes(copy[key]));
    expect(missing(['titles.preview', 'titles.priority', 'titles.time', 'titles.parent'])).toEqual([]);
    // Restore Defaults acts on both sections, so it ends the page, after the page rows (#715).
    const order = texts(tree);
    expect(order.indexOf(copy['titles.restore'])).toBeGreaterThan(order.indexOf(copy['titles.parent']));
    open(tree, copy['titles.parent']);
    expect(field(tree, copy['titles.parent.min'])).toBeDefined();
    expect(screenBreaks(tree.root)).toEqual([]);
    // The four marks after a title are a section of their own, so each list fits the Nomad.
    open(tree, copy['titles.marks']);
    expect(missing(['titles.marks.preview', 'titles.repeat', 'titles.comments', 'titles.attachments', 'titles.labels'])).toEqual([]);
    open(tree, copy['titles.marks.preview']);
    expect(texts(tree)).toContain('Water the plants 🔁');
    expect(texts(tree)).not.toContain('!!! Book flights');
  });

  test('a refused edit stays while another section is open, and never reaches the saved marks', () => {
    const saved: TitleMarks[] = [];
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Settings saved={saved} />);
    });
    open(tree, copy['titles.marks']);
    open(tree, copy['titles.repeat']);
    type(tree, copy['titles.field.repeat'], '');
    open(tree, copy['module.todo']);
    open(tree, copy['titles.marks']);
    open(tree, copy['titles.repeat']);
    expect(field(tree, copy['titles.field.repeat']).props.value).toBe('');
    expect(texts(tree).some(t => t.includes('Repeat Mark is empty'))).toBe(true);
    expect(saved).toEqual([]);
  });

  test('the × asks before it drops a refused edit, and closes at once when all is saved (#681)', async () => {
    const asked: string[] = [];
    let answer = false;
    const ask: Ask = async question => {
      asked.push(question);
      return ok(answer);
    };
    const closed: number[] = [];
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Settings saved={[]} ask={ask} onClose={() => closed.push(1)} />);
    });
    const close = () => tree.root.findAll(n => n.props.accessibilityLabel === CLOSE_TEXT && typeof n.props.onPress === 'function')[0];
    await act(async () => close().props.onPress());
    expect([asked, closed]).toEqual([[], [1]]);
    open(tree, copy['titles.marks']);
    open(tree, copy['titles.repeat']);
    type(tree, copy['titles.field.repeat'], '');
    await act(async () => close().props.onPress());
    expect([asked, closed]).toEqual([[copy['titles.discard']], [1]]);
    answer = true;
    await act(async () => close().props.onPress());
    expect(closed).toEqual([1, 1]);
  });
});

test("a page's slot names its own field's refusal first, not one on another page (#715)", () => {
  const refused: TitleMarks = {...DEFAULT_TITLE_MARKS, comments: {...DEFAULT_TITLE_MARKS.comments, text: '🔁'}, attachments: {...DEFAULT_TITLE_MARKS.attachments, text: ''}};
  function Comments() {
    const titles = useTitlesSection(refused, () => {});
    return <>{titles.marks.pages?.find(page => page.key === 'comments')?.fixed}</>;
  }
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Comments />);
  });
  const state = texts(tree).find(t => t.startsWith('Not saved'))!;
  expect(state.indexOf(copy['titles.field.comments'])).toBeGreaterThan(-1);
  expect(state.indexOf(copy['titles.field.comments'])).toBeLessThan(state.indexOf('more') === -1 ? Infinity : state.indexOf('more'));
  expect(state).not.toMatch(/^Not saved: Attachment Mark/);
});

test('no two pages of the Titles sections share a name, so each bar names one page (#715)', () => {
  let labels: string[] = [];
  function Probe() {
    const titles = useTitlesSection(DEFAULT_TITLE_MARKS, () => {});
    labels = [...(titles.pages ?? []), ...(titles.marks.pages ?? [])].map(page => page.label);
    return null;
  }
  act(() => {
    renderer.create(<Probe />);
  });
  expect(labels).toEqual(expect.arrayContaining([copy['titles.preview'], copy['titles.marks.preview']]));
  expect(new Set(labels).size).toBe(labels.length);
});

test('a save that failed is said in the slot, never «Saved» (#774)', () => {
  function Slot({problem}: {problem?: string}) {
    const titles = useTitlesSection(DEFAULT_TITLE_MARKS, () => {}, undefined, problem);
    return <>{titles.fixed}</>;
  }
  const slotText = (problem?: string) => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Slot problem={problem} />);
    });
    return tree.root.findAllByType(Text).map(node => [node.props.children, node.props.accessibilityRole]);
  };
  expect(slotText()).toContainEqual([copy['titles.saved'], undefined]);
  const failed = slotText('Could not save the settings: disk full.');
  expect(failed).toContainEqual(['Could not save the settings: disk full.', 'alert']);
  expect(failed.map(([shown]) => shown)).not.toContain(copy['titles.saved']);
});
