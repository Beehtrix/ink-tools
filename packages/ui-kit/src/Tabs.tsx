/**
 * Tabs over one screen's content (#665): one outlined `Button` per tab, in a row that wraps when
 * full, the open tab in the native selection border, as the apps mark their open item (To-Do,
 * Digest, Mail; `native-catalog.md` › Selection border). The open tab is told by the border and by
 * its `selected` state, never by grey alone.
 */
import React from 'react';
import {View} from 'react-native';
import {Button} from './Button';
import {shared} from './styles';

export type TabItem<K extends string> = {key: K; label: string};

export type TabsProps<K extends string> = {
  items: readonly TabItem<K>[];
  openKey: K;
  onOpen: (key: K) => void;
  /** Every tab off, as while the screen's own action runs (#673). */
  disabled?: boolean;
};

export function Tabs<K extends string>({items, openKey, onOpen, disabled = false}: TabsProps<K>): React.JSX.Element {
  return (
    <View accessibilityRole="tablist" style={shared.buttons}>
      {items.map(item => (
        <Button key={item.key} role="tab" disabled={disabled} label={item.label} selected={item.key === openKey} onPress={() => onOpen(item.key)} />
      ))}
    </View>
  );
}
