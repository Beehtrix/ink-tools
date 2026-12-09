const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const path = require('path');
const uiKit = require('../../packages/ui-kit/plugin-config');
const snAdapter = require('../../packages/sn-adapter/plugin-config');
// The shared folder's places for the Storage group (#645).
const packStore = require('../../packages/pack-store/plugin-config');
// The durable store the sync state is written through (#765), and the Developer Tools store and run log (#766).
const pluginFiles = require('../../packages/plugin-files/plugin-config');

/** sync-core's source, so `@ink-tools/sync-core/settings` bundles that one file (#40). */
const SYNC_CORE = path.join(__dirname, '../../packages/sync-core/src');
/** The one base64 encoder, which sync-core reads from its folder for the CalDAV credentials (#535). */
const BASE64 = path.join(__dirname, '../../packages/base64/src');

/** ui-kit, sn-adapter, pack-store and plugin-files; mergeConfig replaces watchFolders and extraNodeModules, so join here. */
const shared = pluginFiles.metro(packStore.metro(snAdapter.metro(uiKit.metro(__dirname))));

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [...shared.watchFolders, SYNC_CORE, BASE64],
  resolver: {
    useWatchman: !process.env.CI,
    extraNodeModules: {
      ...shared.resolver.extraNodeModules,
      '@ink-tools/sync-core': SYNC_CORE,
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), shared, config);
