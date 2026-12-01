/**
 * Smart Pen carries plugin-files and no picture-search code (#623): its native build compiles no
 * picture-search Java, its bundle and test configs map no picture-search path, and an update keeps
 * the settings file and the module name an older install used.
 */
import fs from 'fs';
import path from 'path';
import {SMART_PEN_PROFILE} from '../src/profile';

const ROOT = path.join(__dirname, '..');
const PICTURE_SEARCH = path.join(ROOT, '../../packages/picture-search');

test('the native build compiles no picture-search Java', () => {
  const {sources} = require('../scripts/native-build.cjs');
  expect(sources.length).toBeGreaterThan(0);
  for (const folder of sources) {
    expect(path.relative(PICTURE_SEARCH, folder).startsWith('..')).toBe(true);
  }
});

test.each(['metro.config.js', 'jest.config.js', 'tsconfig.json'])(
  '%s names no picture-search path',
  file => {
    expect(fs.readFileSync(path.join(ROOT, file), 'utf8')).not.toMatch(/picture-search/);
  },
);

test('the profile keeps the folder and the files module an older install used', () => {
  expect(SMART_PEN_PROFILE).toMatchObject({
    name: 'SmartPen',
    folder: 'MyStyle/SmartPen',
    filesModule: 'SmartPenFiles',
  });
  expect(Object.keys(SMART_PEN_PROFILE).sort()).toEqual(['build', 'filesModule', 'folder', 'name']);
  const java = fs.readFileSync(
    path.join(ROOT, 'native/com/smartpen/files/SmartPenFilesPackage.java'),
    'utf8',
  );
  expect(java).toContain('super("SmartPenFiles", SafePaths.Roots.plugin(PLUGIN_ID, "SmartPen"');
});
