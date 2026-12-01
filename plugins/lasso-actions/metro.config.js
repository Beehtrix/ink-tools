const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const uiKit = require('../../packages/ui-kit/plugin-config');
const inkCore = require('../../packages/ink-core/plugin-config');
const snAdapter = require('../../packages/sn-adapter/plugin-config');
const pictureSearch = require('../../packages/picture-search/plugin-config');
const packStore = require('../../packages/pack-store/plugin-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
/** The import of Collection's build flag (src/modules.ts), and the file a build with Collection reads instead (#671). */
const BUILT = './collection/built';
const BUILT_ON = './collection/built.on';
/** Collection is left out of the default build; `LASSO_COLLECTION=1` (buildPlugin.sh's `--collection`) builds it in. */
const collectionBuilt = process.env.LASSO_COLLECTION === '1';

const config = {
  resolver: {
    useWatchman: !process.env.CI,
    resolveRequest: (context, name, platform) =>
      context.resolveRequest(context, collectionBuilt && name === BUILT ? BUILT_ON : name, platform),
  },
};

module.exports = mergeConfig(
  getDefaultConfig(__dirname),
  packStore.metro(pictureSearch.metro(snAdapter.metro(inkCore.metro(uiKit.metro(__dirname))))),
  config,
);
