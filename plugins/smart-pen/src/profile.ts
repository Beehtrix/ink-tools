/**
 * Smart Pen's PluginProfile and its settings store (#305): every Smart Pen file reads the settings
 * from here, so the profile is set before plugin-files' tier runs (#623). Its native file module is
 * registered as `SmartPenFiles` by `SmartPenFilesPackage` (native/), so no other plugin installed
 * beside it shares a module name (#142). Smart Pen inserts no picture, so it has no image module.
 */
import {
  createSettingsStore,
  type PluginProfile,
  setPluginProfile,
} from '@ink-tools/plugin-files';
import {versionCode} from '../PluginConfig.json';
import {PEN_SETTINGS} from './settings';

export const SMART_PEN_PROFILE: PluginProfile = {
  name: 'SmartPen',
  folder: 'MyStyle/SmartPen',
  filesModule: 'SmartPenFiles',
  build: versionCode,
};

setPluginProfile(SMART_PEN_PROFILE);

export const {getSettings, saveSettings, resetSettingsForTests} =
  createSettingsStore(PEN_SETTINGS);
