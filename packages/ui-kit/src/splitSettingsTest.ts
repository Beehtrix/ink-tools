/**
 * Test support for `SplitSettings` (#705): a plugin test reaches a row in any section, opening each
 * section in turn as a finger would from the left pane. Kept out of the entry, so out of the bundle,
 * as `screenBreaks` is. The window must be wide enough for two panes (`MANTA_WINDOW`).
 */
import React from 'react';
import {Dimensions, Text} from 'react-native';
import {act, type ReactTestInstance, type ReactTestRenderer} from 'react-test-renderer';
import {SECTIONS_PANE_ID, type SettingsSection} from './SplitSettings';

/** The Manta's window, in layout units, as `Dimensions.get` gives it; it shows two panes. */
export const MANTA_WINDOW = {width: 1024, height: 1365.3, scale: 1.875, fontScale: 1};

/** Gives every `Dimensions.get` the Manta's window; restore it with `jest.restoreAllMocks`. */
export function mockMantaWindow(): void {
  jest.spyOn(Dimensions, 'get').mockReturnValue(MANTA_WINDOW);
}

/** Each section's button in the left pane, once per section, in their order. */
export function sectionButtons(tree: ReactTestRenderer): ReactTestInstance[] {
  const buttons = tree.root
    .findAll(node => node.props.nativeID === SECTIONS_PANE_ID)
    .flatMap(pane =>
      pane.findAll(node => node.props.accessibilityRole === 'button' && typeof node.props.onPress === 'function'),
    );
  return buttons.filter(
    (button, at) => buttons.findIndex(other => other.props.accessibilityLabel === button.props.accessibilityLabel) === at,
  );
}

/** The sections' names, in their order. */
export const sectionNames = (tree: ReactTestRenderer): string[] =>
  sectionButtons(tree).map(button => button.props.accessibilityLabel as string);

/** Opens the section with that name, as a press on its button in the left pane. */
export function openSection(tree: ReactTestRenderer, name: string): void {
  const button = sectionButtons(tree).find(node => node.props.accessibilityLabel === name);
  if (!button) {
    throw new Error(`no section named ${name}`);
  }
  act(() => button.props.onPress());
}

/**
 * The first node `match` finds, in the open section or else in the first section that has it,
 * which is left open; undefined when no section has one. Call it outside `act`, so the section it
 * opens has drawn.
 */
export function findInSections(
  tree: ReactTestRenderer,
  match: (node: ReactTestInstance) => boolean,
): ReactTestInstance | undefined {
  let found: ReactTestInstance | undefined = tree.root.findAll(match)[0];
  for (const name of sectionNames(tree)) {
    if (found) {
      break;
    }
    openSection(tree, name);
    found = tree.root.findAll(match)[0];
  }
  return found;
}

/** The texts of every section, each opened in turn; the last section stays open. */
export const textsOfAllSections = (tree: ReactTestRenderer): unknown[] =>
  sectionNames(tree).flatMap(name => {
    openSection(tree, name);
    return tree.root.findAllByType(Text).map(node => node.props.children);
  });

/** Every section's rows at once, so a test of the rows reaches each without opening its section. */
export const allSections = (sections: SettingsSection[]): React.ReactElement =>
  React.createElement(
    React.Fragment,
    null,
    ...sections.map(section => React.createElement(React.Fragment, {key: section.key}, section.content)),
  );
