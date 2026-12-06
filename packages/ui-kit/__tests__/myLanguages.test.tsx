/**
 * The My Languages section (#726): the list in the person's order, «Move Up» and «Remove» written
 * at once, «Add Language» adding at the end, a list never written showing the tool's default, a
 * missing permission as the Needs problem with «Allow», and a failed read or write as the Error
 * problem, never an empty list.
 */
import React from 'react';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {Dimensions, Text} from 'react-native';
import {forgetOpenSections, movedUp, myLanguagesCheck, SplitSettings, useMyLanguagesSection} from '../src';
import type {MyLanguagesDeps} from '../src';

const NAMES: Record<string, string> = {'en-US': 'English', 'pt-BR': 'Português', 'es-ES': 'Español'};

function deps(stored: string[] | null, more: Partial<MyLanguagesDeps> = {}): MyLanguagesDeps & {written: string[][]} {
  const written: string[][] = [];
  return {
    written,
    read: async () => ({ok: true, value: stored}),
    write: async languages => {
      written.push([...languages]);
      return {ok: true, value: [...languages]};
    },
    offered: Object.entries(NAMES).map(([value, label]) => ({value, label})),
    nameOf: language => NAMES[language] ?? language,
    check: async () => ({ok: true, value: null}),
    ...more,
  };
}

function Screen({given}: {given: MyLanguagesDeps}) {
  const section = useMyLanguagesSection(given);
  return <SplitSettings title="Sample Tool" sections={[section]} onClose={() => {}} />;
}

async function render(given: MyLanguagesDeps) {
  forgetOpenSections();
  // The Manta's two panes, so the section shows beside the list.
  jest.spyOn(Dimensions, 'get').mockReturnValue({width: 1024, height: 1365.3, scale: 1.875, fontScale: 1});
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Screen given={given} />);
  });
  return tree;
}

const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));

async function press(tree: ReactTestRenderer, label: string) {
  await act(async () => {
    tree.root
      .find(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')
      .props.onPress();
  });
}

test('the list shows in its order; Move Up and Remove write the new list at once', async () => {
  const given = deps(['pt-BR', 'en-US']);
  const tree = await render(given);
  const shown = texts(tree);
  expect(shown.indexOf('Português')).toBeLessThan(shown.indexOf('English'));
  // The first language has no Move Up.
  expect(tree.root.findAll(node => node.props.accessibilityLabel === 'Move Up Português')).toHaveLength(0);
  await press(tree, 'Move Up English');
  expect(given.written).toEqual([['en-US', 'pt-BR']]);
  await press(tree, 'Remove Português');
  expect(given.written[1]).toEqual(['en-US']);
});

test('Add Language lists only the languages not in the list and adds at the end', async () => {
  const given = deps(['pt-BR']);
  const tree = await render(given);
  await press(tree, 'Add Language');
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['English', 'Español']));
  expect(shown).not.toContain('Português');
  await press(tree, 'Español');
  expect(given.written).toEqual([['pt-BR', 'es-ES']]);
  // The pick returns to the list, which shows the language at its end.
  const shown2 = texts(tree);
  expect(shown2).toEqual(expect.arrayContaining(['Add Language', 'Português', 'Move Up']));
  expect(shown2.indexOf('Português')).toBeLessThan(shown2.indexOf('Español'));
});

test('a list never written shows the tool default and writes nothing until a change', async () => {
  const given = deps(null, {initial: ['es-ES']});
  const tree = await render(given);
  expect(texts(tree)).toContain('Español');
  expect(given.written).toEqual([]);
});

test('a missing permission is the Needs problem; Allow asks, then the list is read', async () => {
  let granted = false;
  const request = jest.fn(async () => {
    granted = true;
  });
  const check = myLanguagesCheck(
    async () => ({ok: true, value: granted ? {status: 'ready'} : {status: 'needs', missing: ['FILE:WRITE']}}),
    request,
  );
  const tree = await render(deps(['pt-BR'], {check}));
  expect(texts(tree)).toContain('My Languages needs access to files.');
  expect(texts(tree)).not.toContain('Português');
  await press(tree, 'Allow');
  expect(request).toHaveBeenCalledWith('FILE:WRITE');
  expect(texts(tree)).toContain('Português');
});

test('a failed read is the Error problem with a plain reason and Retry; the path goes to the log', async () => {
  const log = jest.fn();
  const tree = await render(deps(null, {log, read: async () => ({ok: false, message: 'read /sample/my-languages.json: IO: denied'})}));
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['My Languages could not be read.', 'The tablet could not read the list. The details are in the log.', 'Retry']));
  expect(shown.join(' ')).not.toContain('/sample/');
  expect(shown).not.toContain('No languages yet. Tools use the language of the tablet.');
  expect(log).toHaveBeenCalledWith('My Languages: not read: read /sample/my-languages.json: IO: denied');
});

test('a failed write keeps the list as it was and says why', async () => {
  const log = jest.fn();
  const given = deps(['pt-BR', 'en-US'], {log, write: async () => ({ok: false, message: 'IO: full'})});
  const tree = await render(given);
  await press(tree, 'Remove English');
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['English', 'The change was not saved.', 'The tablet could not write the list. The details are in the log.']));
  expect(shown).not.toContain('IO: full');
  expect(log).toHaveBeenCalledWith('My Languages: not saved: IO: full');
});

test('a press while a write runs is ignored, so a late failure never restores a stale list', async () => {
  let finish!: (result: {ok: false; message: string}) => void;
  const write = jest.fn(() => new Promise<{ok: false; message: string}>(resolve => (finish = resolve)));
  const tree = await render(deps(['pt-BR', 'en-US', 'es-ES'], {write, log: () => {}}));
  await press(tree, 'Remove English');
  await press(tree, 'Remove Español');
  expect(write).toHaveBeenCalledTimes(1);
  await act(async () => finish({ok: false, message: 'IO: full'}));
  const shown = texts(tree);
  expect(shown).toEqual(expect.arrayContaining(['Português', 'English', 'Español']));
});

test('movedUp swaps a language with the one above it and leaves the first in place', () => {
  expect(movedUp(['a', 'b', 'c'], 'c')).toEqual(['a', 'c', 'b']);
  expect(movedUp(['a', 'b'], 'a')).toEqual(['a', 'b']);
});
