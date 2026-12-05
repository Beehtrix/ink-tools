/**
 * ui-kit's two-pane Settings with every section stacked under one title bar, for the tests of what
 * Device Link's sections hold (#710, #715): the panes, the list and its pages are ui-kit's own and
 * tested there (`packages/ui-kit/__tests__/splitSettings.test.tsx`). A test file swaps it in with
 * `jest.mock('@ink-tools/ui-kit', () => withStackedSettings())`.
 */
import React from 'react';
import {View} from 'react-native';
import {useBackKey} from '@ink-tools/ui-kit/backKey';
import {TitleBar} from '@ink-tools/ui-kit/TitleBar';
import type {SplitSettingsProps} from '@ink-tools/ui-kit/SplitSettings';

export function StackedSettings({title, sections, onClose, action, footer}: SplitSettingsProps): React.JSX.Element {
  useBackKey(onClose);
  return (
    <View>
      <TitleBar title={title} onClose={onClose} action={action} />
      {sections.map(section => (
        <View key={section.key}>
          {section.fixed}
          {section.content}
        </View>
      ))}
      {footer}
    </View>
  );
}

/** ui-kit with `SplitSettings` swapped for `StackedSettings`. */
export function withStackedSettings(): Record<string, unknown> {
  return {...jest.requireActual('@ink-tools/ui-kit'), SplitSettings: StackedSettings};
}
