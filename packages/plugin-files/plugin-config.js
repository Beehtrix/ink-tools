/**
 * How a plugin reads `@ink-tools/plugin-files` (#623), for its Metro and Jest configs, as
 * `picture-search/plugin-config.js` does: Metro bundles the package's TypeScript from this folder
 * into the .snplg, and Jest maps the name to its source. The plugin's tsconfig.json maps the same
 * name by `paths`. Its tests run in the packages gate. The Java in `native/` (the native file
 * module and `FilesPackage`, #142, #623) is compiled by the plugin's `scripts/native-build.cjs`; the
 * JVM tests of `native-tests/` run in the packages gate (`jvmTests` below, #254).
 */
const path = require('path');

const NAME = '@ink-tools/plugin-files';
const SOURCE = path.join(__dirname, 'src');

/** The Java a plugin's native build compiles: the native file module and its package (#623). */
exports.nativeSources = path.join(__dirname, 'native');

/** The JVM tests of that Java, which need only a JDK. */
exports.nativeTests = path.join(__dirname, 'native-tests');

/**
 * What the packages gate's JVM tests compile and run (#254): the Android-free classes of
 * `native/`, then every test in `native-tests/`, and the mains to run.
 */
exports.jvmTests = {
  prefix: 'plugin-files',
  files: ['Registry', 'SafePaths', 'ThumbGate', 'PngTail', 'Workers', 'FileWrites', 'StickerCollection', 'NotePictures'].map(name =>
    path.join(exports.nativeSources, `com/inktools/files/${name}.java`),
  ),
  mains: [
    'SafePathsTest', 'ThumbGateTest', 'PngTailTest', 'WorkersTest', 'FileWritesTest', 'StickerCollectionTest',
    'NotePicturesTest',
  ].map(name => `com.inktools.files.${name}`),
};

/**
 * Adds the package to another Metro config part: Metro's mergeConfig replaces `watchFolders` and
 * `extraNodeModules` rather than joining them.
 */
exports.metro = part => ({
  ...part,
  watchFolders: [...(part.watchFolders || []), __dirname],
  resolver: {
    ...part.resolver,
    extraNodeModules: {...(part.resolver || {}).extraNodeModules, [NAME]: __dirname},
  },
});

/** The Jest moduleNameMapper part. */
exports.jestModuleNameMapper = {[`^${NAME}$`]: SOURCE};
