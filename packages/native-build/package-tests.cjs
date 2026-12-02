#!/usr/bin/env node
/**
 * The packages gate's JVM tests (#254): each shared package with Java lists its Android-free
 * classes and its tests in its `plugin-config.js` (`jvmTests`), and they run here with the JDK
 * alone, no Android SDK, through the native build's own runner. A plugin that compiles the Java
 * no longer owns its tests, so they keep running when a plugin is retired.
 *
 *   node native-build/package-tests.cjs     from packages/, as `npm run test:native`
 */
const fs = require('node:fs');
const path = require('node:path');
const {jvmTests} = require('./native-build.cjs');
const {jdkTool, JDK_MISSING} = require('./host-tools.cjs');

/** The packages whose Java has JVM tests: every folder with `native-tests/`, found, never listed (#302). */
const PACKAGES = fs
  .readdirSync(path.join(__dirname, '..'), {withFileTypes: true})
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(__dirname, '..', entry.name, 'native-tests')))
  .map(entry => entry.name);

try {
  for (const name of PACKAGES) {
    const folder = path.join(__dirname, '..', name);
    const config = require(path.join(folder, 'plugin-config.js'));
    const {prefix, files} = config.jvmTests;
    jvmTests({jdkTool, cwd: folder, prefix, files, tests: config.nativeTests});
  }
} catch (error) {
  // A missing JDK is one line saying what to install; anything else already printed its cause.
  console.error(error.message === JDK_MISSING ? `native: ${JDK_MISSING}` : 'native: a JVM test failed');
  process.exitCode = 1;
}
