/**
 * The Settings menu's icons (#773): every item of the native navigation list has one, and an item
 * without one fails at once, so no menu ships without it; each icon of the set draws.
 */
import React from 'react';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {Dimensions, Text} from 'react-native';
import {NAV_ICON_NAMES, NavIcon, navIconId, NavList, shared, SplitSettings, type NavItem, type SettingsSection} from '../src';

const draw = (element: React.ReactElement): ReactTestRenderer => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
};

const drawn = (tree: ReactTestRenderer, name: (typeof NAV_ICON_NAMES)[number]) =>
  tree.root.findAll(node => node.props.testID === navIconId(name)).length;

afterEach(() => jest.restoreAllMocks());

describe('NavList (#773)', () => {
  it('fails on an item without an icon', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const bare = {key: 'plain', label: 'Plain'} as unknown as NavItem;
    expect(() => draw(<NavList items={[bare]} openKey="plain" onOpen={() => {}} />)).toThrow(/«Plain» has no icon/);
  });

  it('draws each item with its icon', () => {
    const tree = draw(
      <NavList
        items={[
          {key: 'todo', label: 'To-Do', icon: <NavIcon name="todo" />},
          {key: 'storage', label: 'Storage', icon: <NavIcon name="storage" />},
        ]}
        openKey="todo"
        onOpen={() => {}}
      />,
    );
    expect(drawn(tree, 'todo')).toBeGreaterThan(0);
    expect(drawn(tree, 'storage')).toBeGreaterThan(0);
  });

  it('draws every icon of the set from views alone, never a glyph', () => {
    for (const name of NAV_ICON_NAMES) {
      const tree = draw(<NavIcon name={name} />);
      expect(drawn(tree, name)).toBeGreaterThan(0);
      expect(tree.root.findAllByType(Text)).toEqual([]);
    }
  });

  it('shows each section icon in two panes and in the list of a narrow window', () => {
    const sections: SettingsSection[] = [
      {key: 'todo', label: 'To-Do', icon: 'todo', content: <Text style={shared.text}>Body</Text>},
      {key: 'about', label: 'About', icon: 'about', content: <Text style={shared.text}>About body</Text>},
    ];
    for (const width of [1024, 748.8]) {
      jest.spyOn(Dimensions, 'get').mockReturnValue({width, height: 1365.3, scale: 1.875, fontScale: 1});
      const tree = draw(<SplitSettings title="Sample Tool" sections={sections} onClose={() => {}} />);
      expect(drawn(tree, 'todo')).toBeGreaterThan(0);
      expect(drawn(tree, 'about')).toBeGreaterThan(0);
      act(() => tree.unmount());
      jest.restoreAllMocks();
    }
  });
});
