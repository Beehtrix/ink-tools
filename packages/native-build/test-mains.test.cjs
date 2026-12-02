// The JVM test classes found by their files, so a new test runs without being listed (#302).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {testMains} = require('./native-build.cjs');

test('every *Test.java under the folder is a main, named by its package', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'native-build-mains-'));
  try {
    fs.mkdirSync(path.join(folder, 'com/example'), {recursive: true});
    fs.writeFileSync(path.join(folder, 'com/example/AlphaTest.java'), 'package com.example;\nclass AlphaTest {}\n');
    fs.writeFileSync(path.join(folder, 'com/example/Helper.java'), 'package com.example;\nclass Helper {}\n');
    fs.writeFileSync(path.join(folder, 'BareTest.java'), 'class BareTest {}\n');
    assert.deepEqual(testMains(folder).sort(), ['BareTest', 'com.example.AlphaTest']);
  } finally {
    fs.rmSync(folder, {recursive: true, force: true});
  }
});
