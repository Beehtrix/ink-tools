/**
 * Image Editing's Developer Tools (#766): plugin-files' store, run log and export over its own file
 * module, `RetouchFiles`, whose folders include the private one and EXPORT (#302). «Save Edit Input»
 * is its own row there (`EditsForm`).
 */
import {developerTools} from '@ink-tools/plugin-files';
import {getPluginDirPath} from '@ink-tools/sn-adapter/official';
import plugin from '../PluginConfig.json';
import {retouchNative} from './native';

const native = retouchNative();

export const DEVELOPER_TOOLS = developerTools(plugin, {
  privateDir: getPluginDirPath,
  readText: path => native.readText(path),
  writeText: (path, text) => native.writeText(path, text),
});
