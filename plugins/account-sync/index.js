/**
 * @format
 */

import {AppRegistry} from 'react-native';
import App from './App';
import {captureConsole} from '@ink-tools/plugin-files';
import {name as appName} from './app.json';
import {bridgeSync, todoCadence} from './src/service';
import {startAutoSync} from './src/sync';
import {watchProviders} from './src/providerWatch';
import {
  getPluginDirPath,
  nativeTimers,
  registerSettingsEntry,
  showPluginView,
  startActionChannel,
} from '@ink-tools/sn-adapter/official';
import {readActionFile, settingsAction, syncAction} from './src/actions';

// Every console line also goes to the run log the Developer Tools show (#766).
captureConsole();

AppRegistry.registerComponent(appName, () => App);

// Settings only: Bridge never shows inside a note (docs/architecture.md).
registerSettingsEntry(() => showPluginView()).catch(error => {
  console.error(`Bridge: ${error.message}`);
});

// A JS timer stops while no Account Sync view shows (#283): both timers below tick from the native
// BridgeTicks module (BridgeFilesPackage.TICKS_MODULE) instead.
const timers = nativeTimers('BridgeTicks');

// The automatic sync (#28, #44, #370, #764): one pass when PluginHost loads Bridge, then one every
// Settings' background interval while the host process lives, view or not (docs/supernote.md: every
// enabled plugin loads into one PluginHost process at its start). Its `foreground` takes the To-Do
// app's open and close from Ink Tools Helper (src/foreground.ts, #771) once #764 wires it.
startAutoSync(bridgeSync, timers, todoCadence);

// «Sync Now» by command from inkctl, with no screen (#283): `inkctl plugin action account-sync sync`;
// and the settings a device round sets and restores (#29): `… account-sync settings --set K=V`.
startActionChannel({
  plugin: 'account-sync',
  read: () => readActionFile(),
  actions: {sync: syncAction(bridgeSync), settings: settingsAction(getPluginDirPath)},
  timers,
});

// A tablet edit of the Calendar or the To-Do syncs at once, beside the timer (#296).
watchProviders(bridgeSync);
