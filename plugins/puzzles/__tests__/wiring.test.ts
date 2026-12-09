import {readFileSync} from 'fs';
import {join} from 'path';
import config from '../PluginConfig.json';
import {PLUGIN_REQUIREMENTS} from '../src/requirements';
import {copy} from '../src/copy';
import {BACK_MODULE} from '../src/PuzzlesView';
import {LANGUAGES_MODULE, platformLanguageNames} from '../src/PuzzlesSettings';
import {createRandom} from '@ink-tools/puzzle-core';

test('every declared permission has its Settings name, so Needs never shows a raw key (#541)', () => {
  for (const permission of config['uses-permissions']) {
    expect(copy.permissionNames[permission]).toBeDefined();
  }
});

test('the view checks exactly the permissions PluginConfig.json declares', () => {
  expect(PLUGIN_REQUIREMENTS.map(need => need.permission)).toEqual(config['uses-permissions']);
});

test('the Back key module has one name in Java and TypeScript', () => {
  const java = readFileSync(join(__dirname, '../native/com/puzzles/view/PuzzlesPackage.java'), 'utf8');
  expect(java).toContain(`BACK_MODULE = "${BACK_MODULE}"`);
});

test('the language facts module has one name in Java and TypeScript, and a missing one is logged (#500)', () => {
  const java = readFileSync(join(__dirname, '../native/com/puzzles/view/PuzzlesPackage.java'), 'utf8');
  expect(java).toContain(`LANGUAGES_MODULE = "${LANGUAGES_MODULE}"`);
  const log = jest.fn();
  expect(platformLanguageNames(['xx-XX'], {}, log)).toEqual({});
  expect(log).toHaveBeenCalledWith(expect.stringContaining('MISSING'));
  const names = {'xx-XX': 'Own name'};
  expect(platformLanguageNames(['xx-XX'], {[LANGUAGES_MODULE]: {names: () => names, plural: jest.fn()}}, log)).toBe(names);
});

test('the plugin resolves @ink-tools/puzzle-core, where the games live', () => {
  expect(createRandom('G1').int(1000)).toBe(createRandom('G1').int(1000));
});

test('Metro watches ink-core, whose page bar height the page look reads (#577)', () => {
  const {metro} = require('../../../packages/puzzle-core/plugin-config');
  const folders: string[] = metro({}).watchFolders;
  expect(folders.some(folder => folder.endsWith('/packages/ink-core'))).toBe(true);
  expect(folders.some(folder => folder.endsWith('/packages/puzzle-core'))).toBe(true);
});
