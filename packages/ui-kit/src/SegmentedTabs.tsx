/**
 * Segmented tabs over an editor's panel (#719, the Image Editing design's version 6.5): equal
 * segments in one rounded ink outline, a thin ink line between two segments, and the open segment
 * filled black with its label in white bold, the fill clipped to the outline's corners. A label that
 * does not fit wraps to a second line and the row grows with it, so every tab stays in one row on the
 * Nomad; a third line is cut, so a tab's label stays one or two short words. The open tab is
 * told by its `selected` state as well as by the fill, never by grey alone. A finger down shows the
 * press bar along the segment's bottom edge, as `Button` does (#287). The outlined `Tabs` that wrap
 * stay for screens whose tabs are buttons (#665).
 */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {metrics} from './metrics';
import {shared} from './styles';
import type {TabItem} from './Tabs';

export type SegmentedTabsProps<K extends string> = {
  items: readonly TabItem<K>[];
  openKey: K;
  onOpen: (key: K) => void;
};

/** The `nativeID` of the group, which the render rules and tests find it by. */
export const SEGMENTED_TABS_ID = 'segmented-tabs';

/** A segment's label wraps once at most: two lines fit the control's height. */
const LABEL_LINES = 2;

export function SegmentedTabs<K extends string>({items, openKey, onOpen}: SegmentedTabsProps<K>): React.JSX.Element {
  return (
    <View accessibilityRole="tablist" nativeID={SEGMENTED_TABS_ID} style={[shared.outline, styles.group]}>
      {items.map((item, index) => {
        const open = item.key === openKey;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{selected: open}}
            style={[styles.segment, index > 0 && styles.divider, open && styles.open]}
            onPress={() => onOpen(item.key)}>
            {({pressed}) => (
              <>
                <Text numberOfLines={LABEL_LINES} style={[shared.text, styles.label, open && styles.openLabel]}>
                  {item.label}
                </Text>
                {pressed && <View testID="press-bar" style={[styles.pressBar, open && styles.pressBarOnInk]} />}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // One row that never wraps; `overflow: hidden` clips the open fill to the rounded corners.
  group: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    minHeight: metrics.controlHeight,
    borderRadius: metrics.selectionRadius,
    overflow: 'hidden',
    backgroundColor: metrics.paper,
  },
  // Equal segments: each takes one share of the row, whatever its label's length.
  segment: {
    flex: 1,
    flexBasis: 0,
    minWidth: metrics.touchTarget,
    minHeight: metrics.touchTarget,
    paddingHorizontal: metrics.controlPadding / 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {borderLeftWidth: metrics.border, borderColor: metrics.ink},
  open: {backgroundColor: metrics.ink},
  label: {textAlign: 'center'},
  openLabel: {color: metrics.paper, fontWeight: 'bold'},
  pressBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: metrics.pressBar,
    backgroundColor: metrics.ink,
  },
  // On the black segment the bar is paper, so the press still shows.
  pressBarOnInk: {backgroundColor: metrics.paper},
});
