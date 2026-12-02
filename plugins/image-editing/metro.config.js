const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const uiKit = require('../../packages/ui-kit/plugin-config');
const inkCore = require('../../packages/ink-core/plugin-config');
const snAdapter = require('../../packages/sn-adapter/plugin-config');
// plugin-files' Storage report over RetouchFiles (#645), the file module its native build already takes (#623).
const pluginFiles = require('../../packages/plugin-files/plugin-config');
// The shared folder's places for the Storage group (#645).
const packStore = require('../../packages/pack-store/plugin-config');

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
  packStore.metro(pluginFiles.metro(snAdapter.metro(inkCore.metro(uiKit.metro(__dirname))))),
  config,
);
