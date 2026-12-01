#!/usr/bin/env node
/**
 * Image Editing's native code: its pixel module in native/src with Ink2Pic's pixel code from
 * picture-search and the file module from plugin-files, reused unchanged (#136, #142, #623), built
 * by the shared light native build, packages/native-build/native-build.cjs (#231), which documents
 * the commands.
 */
const path = require('node:path');
const {defineBuild} = require('../../../packages/native-build/native-build.cjs');
const hostTools = require('./host-tools.cjs');
const {nativeSources} = require('../../../packages/picture-search/plugin-config');
const pluginFiles = require('../../../packages/plugin-files/plugin-config').nativeSources;
// sn-adapter's Java: the Back key module, shared with Device Link (#300).
const snAdapter = require('../../../packages/sn-adapter/plugin-config').nativeSources;

const root = path.resolve(__dirname, '..');
/** The shared classes the pure JVM tests need, by package: no Android or React type (#623). */
const PURE_SHARED = [
  [pluginFiles, ['Registry', 'SafePaths']],
  [nativeSources, ['EinkPixels', 'ThumbMeasures', 'Decolor', 'Contour']],
];

module.exports = defineBuild(
  {
    root,
    hostTools,
    packageClass: 'com.retouch.image.RetouchPackage',
    sources: [path.join(root, 'native/src'), pluginFiles, nativeSources, snAdapter],
    test: ({jvmTests, javaSources}) =>
      jvmTests({
        prefix: 'retouch',
        files: [
          path.join(root, 'native/src/com/retouch/image/Retouch.java'),
          path.join(root, 'native/src/com/retouch/image/Png.java'),
          path.join(root, 'native/src/com/retouch/image/GraphCut.java'),
          ...PURE_SHARED.flatMap(([folder, names]) => names.map(name => path.join(folder, `com/inktools/files/${name}.java`))),
          ...javaSources(path.join(root, 'native/tests')),
        ],
        mains: ['com.retouch.image.RetouchTest'],
      }),
  },
  require.main === module,
);
