/** An editor's option cards (#719): one size, spoken by the full name, set centred from the top. */
import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {metrics, OPTION_GRID_ID, OptionCard, OptionGrid} from '../src';

const PICTURE = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280"/>';
// Synthetic options: a short label, one shortened with its full name, one that wraps.
const OPTIONS = [
  {label: 'Enhance'},
  {label: 'Flip ↔', spokenLabel: 'Flip Horizontal'},
  {label: 'Black & White'},
];

function mount(pressed: string[] = []): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <OptionGrid>
        {OPTIONS.map(option => (
          <OptionCard key={option.label} {...option} image={PICTURE} onPress={() => pressed.push(option.label)} />
        ))}
      </OptionGrid>,
    );
  });
  return tree;
}

const cards = (tree: ReactTestRenderer) => tree.root.findAll(node => node.type === Pressable);

describe('OptionCard and OptionGrid (#719)', () => {
  it('gives every card one size, whatever its label', () => {
    const styles = cards(mount()).map(card => StyleSheet.flatten(card.props.style));
    expect(styles.map(style => style.width)).toEqual([metrics.optionCard, metrics.optionCard, metrics.optionCard]);
    const pictures = mount().root.findAllByType(Image).map(picture => StyleSheet.flatten(picture.props.style));
    expect(new Set(pictures.map(picture => `${picture.width}x${picture.height}`)).size).toBe(1);
    expect(metrics.optionCard).toBeGreaterThanOrEqual(metrics.touchTarget);
  });

  it('speaks each card by its full name, and presses it', () => {
    const pressed: string[] = [];
    const found = cards(mount(pressed));
    expect(found.map(card => card.props.accessibilityLabel)).toEqual(['Enhance', 'Flip Horizontal', 'Black & White']);
    expect(found.every(card => card.props.accessibilityRole === 'button')).toBe(true);
    act(() => found[1].props.onPress());
    expect(pressed).toEqual(['Flip ↔']);
  });

  it('never cuts a label: a long one wraps and its card grows, and the corners clip the press bar', () => {
    const labels = mount().root.findAllByType(Text);
    expect(labels.map(label => label.props.numberOfLines)).toEqual([undefined, undefined, undefined]);
    expect(StyleSheet.flatten(cards(mount())[0].props.style).overflow).toBe('hidden');
  });

  it('marks the pen mode: the active card black and selected, the others off', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <OptionGrid>
          <OptionCard label="Crop" image={PICTURE} onPress={() => {}} active />
          <OptionCard label="Rotate 90°" image={PICTURE} onPress={() => {}} disabled />
        </OptionGrid>,
      );
    });
    const [crop, rotate] = cards(tree);
    expect(crop.props.accessibilityState).toEqual({selected: true, disabled: false});
    expect(StyleSheet.flatten(crop.props.style).backgroundColor).toBe(metrics.ink);
    expect(StyleSheet.flatten(crop.findByType(Text).props.style)).toMatchObject({color: metrics.paper, fontWeight: 'bold'});
    expect(rotate.props.disabled).toBe(true);
    expect(rotate.props.accessibilityState).toEqual({selected: false, disabled: true});
    expect(StyleSheet.flatten(rotate.findByType(Text).props.style).color).toBe(metrics.context);
    // The card's own outline turns dashed grey, so no second line meets the picture's edge.
    expect(StyleSheet.flatten(rotate.props.style)).toMatchObject({borderStyle: 'dashed', borderColor: metrics.context});
  });

  it('sets the cards centred and from the top, wrapping when full', () => {
    const grid = StyleSheet.flatten(mount().root.find(node => node.type === View && node.props.nativeID === OPTION_GRID_ID).props.style);
    expect(grid).toMatchObject({flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start'});
  });
});

test('a card is a touch target the size rules can read: its height is written out (#672)', () => {
  const {screenBreaks} = require('../src/screenBreaks');
  expect(screenBreaks(mount().root)).toEqual([]);
  for (const card of cards(mount())) {
    expect(StyleSheet.flatten(card.props.style).minHeight).toBeGreaterThanOrEqual(metrics.touchTarget);
  }
});
