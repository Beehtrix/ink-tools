// The JDK-only builds compile listed files, never a whole `native/` folder (#500): Handwriting
// Language's JVM tests broke on main when IcuPlatform (Android's ICU) and LanguagesModule (React
// Native) joined sn-adapter's `languages/` and its build compiled the folder. A listed file must
// import no Android or React Native class, and a language file left out must need one, so the list
// stays whole and a new Android-only file never reaches a plain-JDK javac.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const PLATFORM_IMPORT = /^import\s+(?:static\s+)?(?:android|androidx|com\.facebook)\./m;
const needsPlatform = file => PLATFORM_IMPORT.test(fs.readFileSync(file, 'utf8'));

const configs = fs
  .readdirSync(path.join(__dirname, '..'), {withFileTypes: true})
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(__dirname, '..', entry.name, 'plugin-config.js')))
  .map(entry => [entry.name, require(path.join(__dirname, '..', entry.name, 'plugin-config.js'))])
  .filter(([, config]) => config.jvmTests);

test('every file a package lists for the JVM tests imports no Android or React Native class', () => {
  assert.ok(configs.length > 0);
  for (const [name, config] of configs) {
    for (const file of config.jvmTests.files) {
      assert.equal(needsPlatform(file), false, `${name}: ${path.basename(file)} needs the Android or React Native class path`);
    }
  }
});

test("sn-adapter's languageSources are every plain-Java language file, and only those", () => {
  const snAdapter = require('../sn-adapter/plugin-config.js');
  const folder = path.join(snAdapter.nativeSources, 'com/inktools/languages');
  const plain = fs
    .readdirSync(folder)
    .filter(name => name.endsWith('.java'))
    .map(name => path.join(folder, name))
    .filter(file => !needsPlatform(file));
  assert.deepEqual([...snAdapter.languageSources].sort(), plain.sort());
  for (const file of snAdapter.languageSources) {
    assert.ok(snAdapter.jvmTests.files.includes(file), `${path.basename(file)} is missing from the packages gate's JVM tests`);
  }
});

test('the platform-import rule reads Android and React Native imports, not plain Java', () => {
  assert.ok(PLATFORM_IMPORT.test('package a;\nimport android.view.View;\n'));
  assert.ok(PLATFORM_IMPORT.test('package a;\nimport com.facebook.react.bridge.Promise;\n'));
  assert.ok(!PLATFORM_IMPORT.test('package a;\nimport java.util.List;\n// import android.view.View;\n'));
});
