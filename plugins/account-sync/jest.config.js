const path = require('path');
const uiKit = require('../../packages/ui-kit/plugin-config');
const snAdapter = require('../../packages/sn-adapter/plugin-config');
const packStore = require('../../packages/pack-store/plugin-config');
// The durable store the sync state is written through (#765), and the Developer Tools store and run log (#766).
const pluginFiles = require('../../packages/plugin-files/plugin-config');

/** sync-core's source, read as tsconfig.json maps it (#40, #101). */
const SYNC_CORE = path.join(__dirname, '../../packages/sync-core/src');

module.exports = {
  preset: 'react-native',
  ...uiKit.jest,
  // sn-adapter's official tier resolves sn-plugin-lib, and its mock, from this plugin (#101).
  moduleNameMapper: {
    ...uiKit.jest.moduleNameMapper,
    ...snAdapter.jestModuleNameMapper,
    // The shared folder's places for the Storage group (#645).
    ...packStore.jestModuleNameMapper,
    ...pluginFiles.jestModuleNameMapper,
    // sync-core's status rules, which the probe switch test drives (#101), and its Settings
    // rules by subpath (#40).
    '^@ink-tools/sync-core$': SYNC_CORE,
    '^@ink-tools/sync-core/(.*)$': path.join(SYNC_CORE, '$1'),
  },
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.scratch/'],
  // Every test's renderers unmount when it ends, so nothing renders after the suite (#702).
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
};
