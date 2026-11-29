/**
 * Lasso Actions' action inkctl runs by command, with no screen (#252): `settings` sets the settings
 * a device round needs and that have no Settings row, as `inkctl plugin action lasso-actions
 * settings --set KEY=VALUE`. The settings file lives in the plugin host's private folder, which adb
 * cannot write. The request file sits in Lasso Actions' folder of the hidden `.data/plugin/`, which
 * inkctl writes and Supernote Cloud does not sync; sn-adapter's channel owns the request and answer
 * format, and it reads the file on the native timer (`TICKS_MODULE`), which ticks with no view open.
 */
import {ACTION_FILE, ActionRefused, pluginDataFolder, type Action, type ActionResult} from '@ink-tools/sn-adapter/official';
import {MOVE_FIRST_DEFAULT_WAIT_MS, MOVE_FIRST_WAIT_MAX_MS, type LassoSettings} from './settings';

/** Lasso Actions' own folder in the hidden `.data/plugin/`; LookupFilesPackage.java `ACTION_HOME`. */
export const ACTION_HOME = pluginDataFolder('inktools-lasso-actions');
export const ACTION_PATH = `${ACTION_HOME}/${ACTION_FILE}`;
/** The native timer module; LookupFilesPackage.java `TICKS_MODULE`. */
export const TICKS_MODULE = 'LassoActionsTicks';

/** The keys `settings` sets: the measuring flag of Headings' press order (#252). */
export const ACTION_SETTINGS = ['headings.moveFirstWaitMs'] as const;
type ActionSetting = (typeof ACTION_SETTINGS)[number];

const isActionSetting = (key: string): key is ActionSetting => (ACTION_SETTINGS as readonly string[]).includes(key);

/** A whole ms from 0 to the bound; inkctl sends a number as its text. Null removes the flag. */
function waitOf(value: unknown): number | undefined {
  if (value === null) {
    return undefined;
  }
  const wait = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof wait !== 'number' || !Number.isInteger(wait) || wait < 0 || wait > MOVE_FIRST_WAIT_MAX_MS) {
    throw new ActionRefused(`headings.moveFirstWaitMs must be a whole ms from 0 to ${MOVE_FIRST_WAIT_MAX_MS}, or null`);
  }
  return wait;
}

export type SettingsHost = {
  getSettings(): Promise<LassoSettings>;
  saveSettings(next: LassoSettings): Promise<void>;
};

/** The `settings` action: each `set` key is checked before any is written, then saved at once. */
export function settingsAction(host: SettingsHost): Action {
  return async (args): Promise<ActionResult> => {
    const set = args.set;
    if (typeof set !== 'object' || set === null || Array.isArray(set) || !Object.keys(set).length) {
      throw new ActionRefused(`settings takes set: {${ACTION_SETTINGS.join(', ')}}`);
    }
    const asked = set as Record<string, unknown>;
    const unknown = Object.keys(asked).filter(key => !isActionSetting(key));
    if (unknown.length) {
      throw new ActionRefused(`settings sets only ${ACTION_SETTINGS.join(', ')}, not ${unknown.join(', ')}`);
    }
    const wait = waitOf(asked['headings.moveFirstWaitMs']);
    const current = await host.getSettings();
    const headings = {...current.headings};
    if (wait === undefined) {
      delete headings.moveFirstWaitMs;
    } else {
      headings.moveFirstWaitMs = wait;
    }
    await host.saveSettings({...current, headings});
    const shown = wait === undefined ? `${MOVE_FIRST_DEFAULT_WAIT_MS} ms (the default)` : `${wait} ms`;
    return {line: `Lookup: settings: headings.moveFirstWaitMs ${shown}`, keys: Object.keys(asked)};
  };
}
