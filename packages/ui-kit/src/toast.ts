/**
 * The one native toast (#775, packages/ui-kit/README.md › Layout): a passing result in a few words,
 * such as «Copied.» or «Synced at 14:02.». The system draws it, the tablet's own grey pill above the
 * page bar (native-catalog.md › Toast), so no plugin redraws it and no plugin calls `ToastAndroid`;
 * `scripts/boundaries.py` rule `toast-entry` fails one that does.
 *
 * A failure never shows only here: it stays in the module's status line or ui-kit's Error or Needs
 * state (rule `toast`, #259).
 */
import {ToastAndroid} from 'react-native';

/** Shows `text` in the system's short toast. */
export function showToast(text: string): void {
  ToastAndroid.show(text, ToastAndroid.SHORT);
}
