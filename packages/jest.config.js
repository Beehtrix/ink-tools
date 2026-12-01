// ui-kit is React Native code: its tests run in Bridge's suite, which has React Native (#93).
const snAdapter = require('./sn-adapter/plugin-config');
const uiKit = require('./ui-kit/plugin-config');

// West of UTC, where a date read as UTC midnight shows the day before: the tests see the zone bugs
// a UTC runner hides (#679). Workers inherit it, as the config loads before they start.
process.env.TZ = 'America/Sao_Paulo';

module.exports = {
  // The load-scaled time limit every plugin's suite uses too (#422).
  testTimeout: uiKit.testTimeout(),
  // A `*.types.ts` file in __tests__ is a type check that `tsc` runs, not a Jest suite (#302).
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/ui-kit/', '/__tests__/.*\\.types\\.ts$'],
  // The SDK and the native module registry are not installed here: the packages' own tests call
  // the official tier and the device tier against these stand-ins (#142). tsconfig.base.json maps
  // the same names for the type check.
  moduleNameMapper: {
    '^sn-plugin-lib$': snAdapter.jestSdkMock,
    '^react-native$': '<rootDir>/sn-adapter/testing/react-native.ts',
  },
};
