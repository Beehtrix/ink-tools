// Tests of npm_patches.cjs (#721, #723), run by the packages gate after its install.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { applyPatches } = require('./npm_patches.cjs');

const PACKAGES = path.resolve(__dirname, '..', 'packages');

function tempRoot(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-patches-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function writeModule(root, file, text) {
  const full = path.join(root, 'node_modules', file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
  return full;
}

test('patches each installed file once, skips a missing one, and leaves a patched one alone', (t) => {
  const root = tempRoot(t);
  const helpers = writeModule(root, 'jest-runtime/build/helpers.js', 'x = _glob()\n  .default.sync(`a.*`);\n');
  assert.deepEqual(applyPatches(root), []);
  const once = fs.readFileSync(helpers, 'utf8');
  assert.ok(!once.includes('.default.sync('));
  assert.deepEqual(applyPatches(root), []);
  assert.equal(fs.readFileSync(helpers, 'utf8'), once);
});

test('fails when a tool update moved the line', (t) => {
  const root = tempRoot(t);
  writeModule(root, 'metro/src/Assets.js', 'const getImageSize = require("image-size/v3");\n');
  const problems = applyPatches(root);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /metro\/src\/Assets\.js/);
});

test('Metro measures a picture by its path or its bytes through the image-size 2 API', (t) => {
  const root = tempRoot(t);
  const assets = writeModule(
    root,
    'metro/src/Assets.js',
    'const fs = require("fs");\nconst getImageSize = require("image-size");\nmodule.exports = getImageSize;\n',
  );
  assert.deepEqual(applyPatches(root), []);
  const seen = [];
  const fakeImageSize = {
    imageSize(input) {
      assert.ok(Buffer.isBuffer(input), 'image-size 2 takes bytes only');
      seen.push(input.toString());
      return { width: 2, height: 3 };
    },
  };
  const module = { exports: {} };
  const load = new Function('require', 'module', fs.readFileSync(assets, 'utf8'));
  load((name) => (name === 'image-size' ? fakeImageSize : require(name)), module);
  const picture = path.join(root, 'picture.png');
  fs.writeFileSync(picture, 'path bytes');
  assert.deepEqual(module.exports(picture), { width: 2, height: 3 });
  assert.deepEqual(module.exports(Buffer.from('zip bytes')), { width: 2, height: 3 });
  assert.deepEqual(seen, ['path bytes', 'zip bytes']);
});

test('the installed Jest finds a sibling file through glob 14', (t) => {
  // packages' postinstall patched its node_modules; the hint is the one jest-runtime glob call.
  const glob = require(require.resolve('glob', { paths: [PACKAGES] }));
  assert.equal(typeof glob.default, 'undefined', 'glob 14 has no default export');
  // jest-runtime exports only its index; helpers.js sits beside it in build/.
  const runtimeIndex = require.resolve('jest-runtime', { paths: [PACKAGES] });
  const { findSiblingsWithFileExtension } = require(path.join(path.dirname(runtimeIndex), 'helpers.js'));
  const root = tempRoot(t);
  fs.writeFileSync(path.join(root, 'sibling.ts'), '');
  const hint = findSiblingsWithFileExtension(['js'], path.join(root, 'from.js'), './sibling');
  assert.match(hint, /Jest was able to find:\n\t'\.\/sibling\.ts'/);
});
