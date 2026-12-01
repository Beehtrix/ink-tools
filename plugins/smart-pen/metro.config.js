const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const uiKit = require('../../packages/ui-kit/plugin-config');
const inkCore = require('../../packages/ink-core/plugin-config');
const snAdapter = require('../../packages/sn-adapter/plugin-config');
// plugin-files' settings store, for the module switches (#305), with no picture code (#623).
const pluginFiles = require('../../packages/plugin-files/plugin-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    useWatchman: !process.env.CI,
  },
};

module.exports = mergeConfig(
  getDefaultConfig(__dirname),
  pluginFiles.metro(snAdapter.metro(inkCore.metro(uiKit.metro(__dirname)))),
  config,
);
