import {PluginManager} from 'sn-plugin-lib';
import {startConfigQueue} from './buttons';
import {resultLine} from './result';

/**
 * Registers the plugin's Settings entry and its listener only, and no note button, for a plugin
 * that never shows inside a note (Bridge). The click goes through the config queue, so a view that
 * PluginHost kept mounted hears the reopen with `onConfigClick`: a Settings reopen sends no
 * lifecycle 2 to it (#737).
 */
export async function registerSettingsEntry(onSettingsClick: () => void): Promise<void> {
  await PluginManager.init();
  const registered = await PluginManager.registerConfigButton();
  if (registered !== true) {
    throw new Error(`registerConfigButton answered ${String(registered)}`);
  }
  const listening = startConfigQueue(onSettingsClick);
  if (!listening.ok) {
    throw new Error(resultLine('registerConfigButtonListener', listening));
  }
}
