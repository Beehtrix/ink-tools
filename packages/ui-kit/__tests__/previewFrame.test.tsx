/** The one frame of a Settings preview (#776): the ink border, the grey «Preview» caption, the plugin's sample. */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {metrics, PREVIEW_FRAME_ID, PREVIEW_TEXT, PreviewFrame, shared, TaskPreview} from '../src';
import {screenBreaks} from '../src/screenBreaks';

function mount(children: React.ReactNode): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<PreviewFrame>{children}</PreviewFrame>);
  });
  return tree;
}

const frameOf = (tree: ReactTestRenderer) => tree.root.find(node => node.props.nativeID === PREVIEW_FRAME_ID && typeof node.type === 'string');
const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map(node => node.props.children);

describe('PreviewFrame (#776)', () => {
  it('draws the native 2 px ink border around the caption and the plugin content', () => {
    const tree = mount(<TaskPreview title="Book flights" />);
    const style = StyleSheet.flatten(frameOf(tree).props.style);
    expect(style.borderWidth).toBe(metrics.border);
    expect(style.borderColor).toBe(metrics.ink);
    expect(texts(tree)).toEqual([PREVIEW_TEXT, 'Book flights']);
    expect(screenBreaks(tree.root)).toEqual([]);
  });

  it('captions the frame in the caption role and the context grey, from ui-kit copy', () => {
    const caption = mount(null).root.findAllByType(Text)[0];
    expect(caption.props.children).toBe('Preview');
    expect(StyleSheet.flatten(caption.props.style)).toEqual(StyleSheet.flatten(shared.heading));
    expect(StyleSheet.flatten(caption.props.style).color).toBe(metrics.context);
  });

  it('is named by its caption and is never read as a button', () => {
    const tree = mount(<TaskPreview title="Book flights" />);
    expect(frameOf(tree).props.accessibilityLabel).toBe(PREVIEW_TEXT);
    const pressable = tree.root.findAll(node => typeof node.props.onPress === 'function' || node.props.accessibilityRole === 'button');
    expect(pressable).toEqual([]);
  });

  it('keeps its caption with no content', () => {
    expect(texts(mount(null))).toEqual([PREVIEW_TEXT]);
  });
});

describe('TaskPreview (#776)', () => {
  const mountTask = (title: string) => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(<TaskPreview title={title} />);
    });
    return tree;
  };

  it("draws the To-Do ring at the measured size before the title, in the row title's style", () => {
    const tree = mountTask('Book flights');
    const ring = StyleSheet.flatten(tree.root.find(node => node.props.testID === 'task-ring' && typeof node.type === 'string').props.style);
    expect(ring.width).toBe(metrics.taskRing);
    expect(ring.height).toBe(metrics.taskRing);
    expect(ring.borderRadius).toBe(metrics.taskRing / 2);
    expect(ring.borderWidth).toBe(metrics.markStroke);
    const title = tree.root.findByType(Text);
    expect(StyleSheet.flatten(title.props.style).fontSize).toBe(StyleSheet.flatten(shared.text).fontSize);
  });

  it('keeps a long title on one line, cut at its end, and an empty one in its place', () => {
    const long = 'A very long sample task title that runs past the frame on every tablet window';
    expect(mountTask(long).root.findByType(Text).props.numberOfLines).toBe(1);
    expect(mountTask('').root.findByType(Text).props.children).toBe('');
  });
});
