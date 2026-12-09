/**
 * Test support for the Developer Tools section (#766): a port held in memory, and the one check
 * every plugin's Settings test runs, so no plugin writes it again. Kept out of the entry, as
 * `splitSettingsTest` is. The window must show two panes (`mockMantaWindow`).
 */
import {act, type ReactTestInstance, type ReactTestRenderer} from 'react-test-renderer';
import {ABOUT_TEXT, DEVELOPER_TEXT} from './controlsCopy';
import type {DeveloperToolsPort, DeveloperToolsState} from './DeveloperTools';
import {openSection, sectionNames} from './splitSettingsTest';

/** A port held in memory: what was saved, and the lines a test adds, newest first. */
export function memoryDeveloperTools(
  initial: DeveloperToolsState = {show: false, detailed: false},
): DeveloperToolsPort & {saved: DeveloperToolsState[]; add: (line: string) => void} {
  let lines: string[] = [];
  const listeners = new Set<(lines: string[]) => void>();
  const saved: DeveloperToolsState[] = [];
  return {
    saved,
    add: line => {
      lines = [line, ...lines];
      listeners.forEach(listener => listener(lines));
    },
    read: async () => saved[saved.length - 1] ?? initial,
    save: async next => {
      saved.push(next);
      return {ok: true};
    },
    lines: () => lines,
    onLines: listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    exportLogs: async () => ({ok: true, value: '/storage/emulated/0/EXPORT/sample-logs.txt'}),
  };
}

/** The pressable node whose spoken name is `label`, or undefined. */
export const pressableNamed = (tree: ReactTestRenderer, label: string): ReactTestInstance | undefined =>
  tree.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0];

/** Presses the node named `label`, awaiting what the press started. */
export async function pressNamed(tree: ReactTestRenderer, label: string): Promise<void> {
  const node = pressableNamed(tree, label);
  if (!node) {
    throw new Error(`nothing pressable named ${label}`);
  }
  await act(async () => {
    node.props.onPress();
  });
}

/**
 * The check of each plugin's Settings (#766): the switch is off by default and no Developer Tools
 * section shows; on, the section follows About; «Turn Off Developer Tools» hides it again.
 */
export async function expectDeveloperToolsSwitch(tree: ReactTestRenderer, tools: ReturnType<typeof memoryDeveloperTools>): Promise<void> {
  expect(sectionNames(tree)).not.toContain(DEVELOPER_TEXT.section);
  openSection(tree, sectionNames(tree)[sectionNames(tree).length - 1]);
  const toggle = pressableNamed(tree, DEVELOPER_TEXT.show);
  expect(toggle?.props.accessibilityState).toMatchObject({checked: false});
  await pressNamed(tree, DEVELOPER_TEXT.show);
  const names = sectionNames(tree);
  expect(names.slice(-2)).toEqual([ABOUT_TEXT, DEVELOPER_TEXT.section]);
  openSection(tree, DEVELOPER_TEXT.section);
  await pressNamed(tree, DEVELOPER_TEXT.turnOff);
  expect(sectionNames(tree)).not.toContain(DEVELOPER_TEXT.section);
  // About's own switch hides the section the same way.
  await pressNamed(tree, DEVELOPER_TEXT.show);
  expect(sectionNames(tree)).toContain(DEVELOPER_TEXT.section);
  await pressNamed(tree, DEVELOPER_TEXT.show);
  expect(sectionNames(tree)).not.toContain(DEVELOPER_TEXT.section);
  expect(tools.saved.map(state => state.show)).toEqual([true, false, true, false]);
}
