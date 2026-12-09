/**
 * Account Sync's Developer Tools (#766): plugin-files' store, run log and export over its own file
 * module, `BridgeFiles`, whose folders include the private one and EXPORT (#302). Its own test rows,
 * Test Mode and the rest, join the section through ui-kit's `rows` (#768).
 */
import {developerTools} from '@ink-tools/plugin-files';
import {getPluginDirPath} from '@ink-tools/sn-adapter/official';
import plugin from '../PluginConfig.json';
import {callFiles} from './files';

export const DEVELOPER_TOOLS = developerTools(plugin, {
  privateDir: getPluginDirPath,
  readText: path => callFiles(files => files.readText(path)),
  writeText: (path, text) => callFiles(files => files.writeText(path, text)),
});
