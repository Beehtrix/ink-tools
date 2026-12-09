/**
 * Device Link's Developer Tools (#766): plugin-files' store, run log and export over its own module,
 * `RelayLocalSend`, whose paths may be the private folder or shared storage, EXPORT too (#302).
 */
import {developerTools} from '@ink-tools/plugin-files';
import {getPluginDirPath} from '@ink-tools/sn-adapter/official';
import plugin from '../PluginConfig.json';
import {relay} from './native';

const native = relay();

export const DEVELOPER_TOOLS = developerTools(plugin, {
  privateDir: getPluginDirPath,
  readText: path => native.readText(path),
  writeText: (path, text) => native.writeText(path, text),
});
