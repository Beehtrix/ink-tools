/**
 * The native left navigation list (#273, #272): an icon and a label per item, the native dotted line
 * under each, the last too, and the open item marked by an ink bar at its trailing edge, never by
 * grey alone. Every item has its icon, as the native list does (#773): the icon about 64 px from
 * 30 px off the screen's edge, the label at 140 px, one item every 152 px
 * (packages/ui-kit/native-catalog.md › Navigation list). The list starts at the screen padding, so
 * the icon reaches into it by the difference, as the native one does; it is no target and no text.
 */
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {metrics} from './metrics';
import {shared} from './styles';

/** A menu item; its `icon` is required (#773): an item without one throws, so no menu ships without it. */
export type NavItem = {key: string; label: string; icon: React.ReactNode};

export type NavListProps = {
  items: NavItem[];
  openKey: string;
  onOpen: (key: string) => void;
};

export function NavList({items, openKey, onOpen}: NavListProps): React.JSX.Element {
  return (
    <View accessibilityRole="list">
      {items.map(item => {
        if (item.icon === undefined || item.icon === null) {
          throw new Error(`NavList: the item «${item.label}» has no icon; every Settings menu item has one (#773)`);
        }
        const open = item.key === openKey;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{selected: open}}
            style={styles.item}
            onPress={() => onOpen(item.key)}>
            <View style={styles.icon}>{item.icon}</View>
            <Text style={[shared.text, styles.label]}>{item.label}</Text>
            {open && <View testID="open-mark" style={styles.mark} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // One item every navItemPitch, its dotted line inside it (#773).
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    height: metrics.navItemPitch,
    minWidth: metrics.touchTarget,
    paddingRight: metrics.controlPadding,
    borderBottomWidth: metrics.separator,
    borderStyle: 'dashed',
    borderColor: metrics.ink,
  },
  // The icon starts navIconStart from the screen's edge, where the list starts at the screen padding.
  icon: {
    marginLeft: metrics.navIconStart - metrics.screenPadding,
    marginRight: metrics.navLabelStart - metrics.navIconStart - metrics.navIcon,
    width: metrics.navIcon,
    height: metrics.navIcon,
  },
  label: {flex: 1},
  mark: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: metrics.navMarkWidth,
    backgroundColor: metrics.ink,
  },
});
