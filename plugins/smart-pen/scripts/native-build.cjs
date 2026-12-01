#!/usr/bin/env node
/**
 * Smart Pen's native code: plugin-files' file module with its own `SmartPenFilesPackage`, which
 * registers it as `SmartPenFiles`, and no picture-search class (#623); Smart Pen uses only the
 * small text reads and writes, for its settings file (#305) and the pen replay's
 * request file (#298), and sn-adapter's `TickModule` as `SmartPenTicks`. Their JVM tests run in
 * the packages gate (#254), built by the shared light native build,
 * packages/native-build/native-build.cjs (#231), which documents the commands.
 */
const path = require('node:path');
const {defineBuild} = require('../../../packages/native-build/native-build.cjs');
const hostTools = require('./host-tools.cjs');
const {nativeSources} = require('../../../packages/plugin-files/plugin-config');

const root = path.resolve(__dirname, '..');

module.exports = defineBuild(
  {
    root,
    hostTools,
    packageClass: 'com.smartpen.files.SmartPenFilesPackage',
    // sn-adapter's native timer ticks the pen replay's action channel with no view open (#298).
    sources: [nativeSources, require('../../../packages/sn-adapter/plugin-config').nativeSources, path.join(root, 'native')],
  },
  require.main === module,
);
