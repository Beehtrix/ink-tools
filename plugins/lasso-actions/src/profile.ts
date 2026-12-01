/**
 * Lookup's PluginProfile and its entry into picture-search's device and insert tiers (#142):
 * every Lookup file imports the file store, the settings, the log and the insert from here, so
 * the profile is set before any call. Lookup's folder is `MyStyle/Lookup`, beside Ink2Pic's, and
 * its native modules are registered as `LookupFiles` and `LookupImage` by `LookupFilesPackage`
 * (native/), so both plugins installed side by side never share a folder or a module name.
 */
import {
  createSettingsStore,
  pluginPath,
  PictureProfile,
  setPictureProfile,
  SHARED_ROOT,
} from '@ink-tools/picture-search/storage';
import {versionCode} from '../PluginConfig.json';
import nativeModules from '../native-modules.json';
import {LASSO_SETTINGS} from './settings';
import {USER_AGENT} from './userAgent';

export const LOOKUP_PROFILE: PictureProfile = {
  name: 'Lookup',
  folder: 'MyStyle/Lookup',
  filesModule: nativeModules.files,
  imageModule: nativeModules.image,
  userAgent: USER_AGENT,
  build: versionCode,
};

setPictureProfile(LOOKUP_PROFILE);

export * from '@ink-tools/picture-search/storage';
export * from '@ink-tools/picture-search/insert';

export const {getSettings, saveSettings, resetSettingsForTests} =
  createSettingsStore(LASSO_SETTINGS);

/** Lookup's own settings, as its searches read them (#306). */
export const getLookupSettings = async () => (await getSettings()).lookup;

/**
 * `<root>/MyStyle/Lookup/pictures`, where each prepared picture is written before it goes in the
 * note: the note app reads only shared storage (brief section 6.6).
 */
export function picturesDir(externalRoot = SHARED_ROOT): string {
  return pluginPath('pictures', externalRoot);
}
