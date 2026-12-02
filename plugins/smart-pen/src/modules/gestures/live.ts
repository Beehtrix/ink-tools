/**
 * The one Gestures instance of the plugin's runtime (#270): `index.js` starts and stops it, and the
 * Settings view reads its last check, so opening Settings does not check again (#686).
 */
import {DEVICE} from './device';
import {checkGestures, knownOrCheck, type GestureCheck} from './requirement';
import {createGestures} from './run';

export const gestures = createGestures(DEVICE);

export const checkForSettings = (): Promise<GestureCheck> =>
  knownOrCheck(gestures.check, () => checkGestures(DEVICE.requirements, DEVICE));
