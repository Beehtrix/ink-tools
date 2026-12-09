/** Device Link's Settings › About holds the Developer Tools switch, as every plugin's does (#766). */
import React from 'react';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {forgetOpenSections} from '@ink-tools/ui-kit';
import {expectDeveloperToolsSwitch, memoryDeveloperTools} from '@ink-tools/ui-kit/developerToolsTest';
import {mockMantaWindow} from '@ink-tools/ui-kit/splitSettingsTest';
import {SettingsForm} from '../App';

const noop = () => {};

beforeEach(() => {
  forgetOpenSections();
  mockMantaWindow();
});
afterEach(() => jest.restoreAllMocks());

test('About holds the Developer Tools switch, and the section shows only while it is on (#766)', async () => {
  const developer = memoryDeveloperTools();
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SettingsForm
        settings={null}
        devices={null}
        onChoose={noop}
        onRemove={noop}
        onSearch={noop}
        onBackground={noop}
        onInsert={noop}
        onClose={noop}
        developer={developer}
      />,
    );
  });
  await expectDeveloperToolsSwitch(tree, developer);
});
