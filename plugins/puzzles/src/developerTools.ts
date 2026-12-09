/**
 * Puzzles' Developer Tools (#766): plugin-files' store, run log and export over its page file
 * module, `PuzzlesPages`. Puzzles keeps its files in its hidden folder beside `choices.json`, so
 * the switch's file lives there too, and the space line at the game list's foot counts it.
 */
import {developerTools} from '@ink-tools/plugin-files';
import {ok} from '@ink-tools/sn-adapter/official';
import plugin from '../PluginConfig.json';
import {deviceTextFiles} from './play/kept';
import {PUZZLES_FOLDER} from './play/space';

const files = deviceTextFiles();

export const DEVELOPER_TOOLS = developerTools(plugin, {
  privateDir: async () => ok(PUZZLES_FOLDER),
  readText: files.readText,
  writeText: files.writeText,
});
