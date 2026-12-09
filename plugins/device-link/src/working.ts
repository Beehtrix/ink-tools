/**
 * Device Link's «Loading…» strip (#103): Send Page and Send Selection run with no view, so
 * each shows it from the press to the toast (index.js), from the shared ui-kit.
 */
import {createWorking} from '@ink-tools/ui-kit';
import {showToast} from '@ink-tools/ui-kit/toast';
import {
  closePluginView,
  showPluginView,
} from '@ink-tools/sn-adapter/official';
import {copy} from './copy';

export const working = createWorking({
  show: showPluginView,
  close: closePluginView,
  toast: showToast,
  log: line => console.log(`Relay: ${line}`),
  copy: {failed: copy.workingFailed, timeout: copy.workingTimeout},
});
