/** The «Todoist titles» page (#681): live preview, refusals naming the fields, Restore Defaults. */
import React from 'react';
import {Text, TextInput} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {screenBreaks} from '@ink-tools/ui-kit/screenBreaks';
import {CLOSE_TEXT} from '@ink-tools/ui-kit';
import {ok} from '@ink-tools/sn-adapter/official';
import {DEFAULT_TITLE_MARKS, type TitleMarks} from '@ink-tools/sync-core';
import {defaultSettings, setModule, setProvider} from '@ink-tools/sync-core/settings';
import {TitlesPage} from '../src/TitlesPage';
import {SettingsShell} from '../src/SettingsShell';
import {SettingsForm} from '../src/SettingsForm';
import {copy} from '../src/copy';
import type {Ask} from '../src/SettingsShell';

function render(marks: TitleMarks = DEFAULT_TITLE_MARKS, ask?: Ask) {
  const saved: TitleMarks[] = [];
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<TitlesPage marks={marks} onChange={next => saved.push(next)} onClose={() => {}} ask={ask} />);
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
  expect(texts(tree)).toContain('Not saved: Repeat mark and Comment mark are the same. Change one of them. Titles keep the last saved marks until this is fixed.');
  expect(saved).toEqual([]);
  type(tree, copy['titles.field.comments'], '');
  expect(texts(tree)).toContain('Not saved: Comment mark is empty. Type its characters or turn it off. Titles keep the last saved marks until this is fixed.');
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

test('the × asks before it drops an edit that was not saved, and closes at once when all is saved', async () => {
  const asked: string[] = [];
  let answer = false;
  const ask: Ask = async question => {
    asked.push(question);
    return ok(answer);
  };
  const closed: number[] = [];
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<TitlesPage marks={DEFAULT_TITLE_MARKS} onChange={() => {}} onClose={() => closed.push(1)} ask={ask} />);
  });
  const close = () => tree.root.findAll(n => n.props.accessibilityLabel === CLOSE_TEXT && typeof n.props.onPress === 'function')[0];
  await act(async () => close().props.onPress());
  expect([asked, closed]).toEqual([[], [1]]);
  type(tree, copy['titles.field.repeat'], '');
  await act(async () => close().props.onPress());
  expect([asked, closed]).toEqual([[copy['titles.discard']], [1]]);
  answer = true;
  await act(async () => close().props.onPress());
  expect(closed).toEqual([1, 1]);
});

test('a parent length that is not a whole number in order is refused', () => {
  const {tree, saved} = render();
  type(tree, copy['titles.parent.max'], '4');
  expect(texts(tree)).toContain('Not saved: Shortest parent name must be 1 or more, and Longest parent name at least as long. Titles keep the last saved marks until this is fixed.');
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

test('Restore defaults asks first, then brings back exactly #680 set', async () => {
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

test('the To-Do group opens the page, and its × goes back to the modules', () => {
  const settings = setProvider(setModule(defaultSettings(), 'todo', true), 'todoist', true);
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <SettingsShell
        state={{kind: 'ready'}}
        onClose={() => {}}
        renderForm={(onConnect, onOpenTitles) => (
          <SettingsForm settings={settings} onChange={() => {}} onConnect={onConnect} onOpenTitles={onOpenTitles} />
        )}
        renderTitles={onBack => <TitlesPage marks={DEFAULT_TITLE_MARKS} onChange={() => {}} onClose={onBack} />}
      />,
    );
  });
  const open = tree.root.findAll(n => n.props.title === copy['titles.open'] && typeof n.props.onPress === 'function')[0];
  act(() => open.props.onPress());
  expect(texts(tree)).toContain(copy['titles.title']);
  const close = tree.root.findAll(n => n.props.accessibilityLabel === CLOSE_TEXT && typeof n.props.onPress === 'function')[0];
  act(() => close.props.onPress());
  expect(texts(tree)).toContain(copy['titles.open']);
});
