#!/usr/bin/env node
/**
 * Adapt the build and test tools to the fixed glob and image-size the overrides install (#721, #723).
 *
 *     node scripts/npm_patches.cjs [DIR]   # DIR holds node_modules; defaults to the current folder
 *
 * Each plugin's and packages' `postinstall` runs it. The `overrides` of package.json replace
 * image-size 1 (under Metro 0.82) with 2.0.3 and glob 7 (under Jest 29) with 14.0.6, the first
 * releases with the security fixes; no Metro or Jest release that React Native 0.79.2 accepts
 * depends on them. Both new majors export named functions only, so the three call sites below that
 * use the old default export are rewritten to the named one. Nothing else changes: Metro still gets
 * the same width and height for each bundled picture, Jest the same file list.
 *
 * A file that is not installed is skipped (packages has no Metro). A file already patched is left
 * alone. A file whose line is not found fails the install, so a tool update that moves the line is
 * seen at once instead of breaking the bundle later. Exit 0 when every installed file is patched.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const PATCHES = [
  {
    file: 'metro/src/Assets.js',
    from: 'const getImageSize = require("image-size");',
    to:
      'const { imageSize } = require("image-size");\n' +
      '// npm_patches.cjs (#721): image-size 2 reads a buffer, not a path.\n' +
      'const getImageSize = (input) =>\n' +
      '  imageSize(typeof input === "string" ? fs.readFileSync(input) : input);',
  },
  {
    file: 'jest-runtime/build/helpers.js',
    from: '.default.sync(',
    to: '.sync( /* npm_patches.cjs (#723): glob 14 has no default export */',
  },
  {
    file: '@jest/reporters/build/CoverageReporter.js',
    from: '.default.sync(',
    to: '.sync( /* npm_patches.cjs (#723): glob 14 has no default export */',
  },
];

/** Patch every installed file under root/node_modules; return a list of problems, empty on success. */
function applyPatches(root, patches = PATCHES) {
  const problems = [];
  for (const patch of patches) {
    const file = path.join(root, 'node_modules', patch.file);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    if (text.includes(patch.to)) continue;
    const count = text.split(patch.from).length - 1;
    if (count !== 1) {
      problems.push(`${patch.file}: expected the line ${JSON.stringify(patch.from)} once, found it ${count} times`);
      continue;
    }
    fs.writeFileSync(file, text.replace(patch.from, patch.to));
  }
  return problems;
}

if (require.main === module) {
  const root = path.resolve(process.argv[2] || '.');
  const problems = applyPatches(root);
  for (const problem of problems) console.error(`npm_patches: ${problem}`);
  process.exit(problems.length ? 1 : 0);
}

module.exports = { PATCHES, applyPatches };
