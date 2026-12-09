/**
 * The Settings menu render rule (#773): the pane divider runs to the bottom of the screen, and no
 * menu item names a service. Fixtures in layout units, so the rule is shown to fail on each break.
 */
import {menuBreaks} from '../renders/rules';

const SCREEN = {left: 0, top: 0, right: 1024, bottom: 1365};
const pane = (bottom: number) => ({left: 27, top: 71, right: 267, bottom});
const SERVICES = ['Todoist', 'Google', 'iCloud', 'ICS'];

describe('menuBreaks (#773)', () => {
  it('passes a menu whose divider reaches the bottom and whose items name functions', () => {
    expect(menuBreaks({screen: SCREEN, menus: [{pane: pane(1365), labels: ['To-Do', 'Calendar', 'Physics Notes']}]}, SERVICES)).toEqual([]);
  });

  it('fails a divider that ends above the bottom of the screen', () => {
    expect(menuBreaks({screen: SCREEN, menus: [{pane: pane(1338), labels: ['To-Do']}]}, SERVICES)).toEqual([
      "the Settings menu's divider ends 27 units above the bottom of the screen: it runs to the bottom (#773)",
    ]);
  });

  it('fails an item that holds a service name, in any case', () => {
    expect(menuBreaks({screen: SCREEN, menus: [{pane: pane(1365), labels: ['Todoist Titles', 'icloud']}]}, SERVICES)).toEqual([
      'the Settings menu item «Todoist Titles» names the service «Todoist»: name what the section does (#773)',
      'the Settings menu item «icloud» names the service «iCloud»: name what the section does (#773)',
    ]);
  });

  it('finds nothing on a screen with no menu', () => {
    expect(menuBreaks({screen: SCREEN}, SERVICES)).toEqual([]);
  });
});
