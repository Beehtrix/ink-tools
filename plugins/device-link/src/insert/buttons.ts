/**
 * The three insert buttons follow their Settings switches (#710), as Lasso Actions' buttons do
 * (`plugins/lasso-actions/src/buttons.ts`): each exists only while its switch is on. At start-up the
 * saved switches register them; a switch turned in Settings registers or removes its button at once.
 * Only a button this runtime registered is removed: on this firmware an `unregisterButton` of an id
 * the plugin does not hold never answers (`docs/supernote.md` › Plugins, #226).
 */
import {Image} from 'react-native';
import {
  BUTTON_TYPE_SIDEBAR,
  registerButton,
  resultLine,
  SHOW_NO_VIEW,
  unregisterButton,
} from '@ink-tools/sn-adapter/official';
import {copy} from '../copy';
import {ADD_PAGE_ID, INSERT_PAGE_ID, INSERT_PICTURE_ID} from '../run';
import type {InsertSwitch, Settings} from '../settings/device';

/** One insert button: its switch, its id and name, the toolbar it is on, and whether its press opens the view. */
export type InsertButton = {
  key: InsertSwitch;
  id: number;
  name: string;
  /** The note's toolbar, or the Document app's. */
  where: 'NOTE' | 'DOC';
  opensView: boolean;
};

export const INSERT_BUTTONS: readonly InsertButton[] = [
  {key: 'insertPicture', id: INSERT_PICTURE_ID, name: copy.insertPictureButton, where: 'NOTE', opensView: true},
  {key: 'insertPage', id: INSERT_PAGE_ID, name: copy.insertPageButton, where: 'NOTE', opensView: true},
  {key: 'addPageToNote', id: ADD_PAGE_ID, name: copy.addPageButton, where: 'DOC', opensView: false},
];

export type InsertButtonDeps = {
  register: typeof registerButton;
  unregister: typeof unregisterButton;
  log: (line: string) => void;
};

const DEVICE: InsertButtonDeps = {
  register: registerButton,
  unregister: unregisterButton,
  log: line => console.log(`Relay: ${line}`),
};

/** The insert buttons the host holds now, as this runtime registered them. */
const registered = new Set<number>();

const describe = resultLine;

/**
 * Each insert button follows its switch in `settings`; a failed call is logged and leaves the state
 * as it was, so the next change tries again. Off and on again leaves one button, never two.
 */
export async function syncInsertButtons(
  settings: Pick<Settings, InsertSwitch>,
  deps: InsertButtonDeps = DEVICE,
): Promise<void> {
  for (const button of INSERT_BUTTONS) {
    const on = settings[button.key];
    if (on === registered.has(button.id)) {
      continue;
    }
    // shortcut: Receive's icon stands in until an insert icon is drawn; draw one before a release.
    const result = on
      ? await deps.register(
          BUTTON_TYPE_SIDEBAR,
          [button.where],
          {
            id: button.id,
            name: button.name,
            icon: Image.resolveAssetSource(require('../../assets/receive.png'))?.uri,
            showType: SHOW_NO_VIEW,
          },
          ...(button.opensView ? [{opensView: true}] : []),
        )
      : await deps.unregister(button.id);
    deps.log(describe(`${on ? 'register' : 'unregister'} ${button.name}`, result));
    if (result.ok) {
      if (on) {
        registered.add(button.id);
      } else {
        registered.delete(button.id);
      }
    }
  }
}

export function resetInsertButtonsForTests(): void {
  registered.clear();
}
