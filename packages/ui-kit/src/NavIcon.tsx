/**
 * The icon of each Settings menu item (#773): every item of the native navigation list has one, in
 * the tablet's outline style (packages/ui-kit/native-catalog.md › Navigation list). Each icon is
 * redrawn with views from the tokens, never a native drawable, as `IconButton`'s are: rectangles,
 * rings and strokes on a grid of 24, its middle 20 scaled to the size asked, so the drawing fills it as
 * the native icon does, with the native mark stroke.
 * An icon names what a section does, never a service.
 */
import React from 'react';
import {View, type ViewStyle} from 'react-native';
import {metrics} from './metrics';

/** The grid every icon is drawn on: 24 units a side, as common outline icon sets use. */
const GRID = 24;
/** The grid's margin left out of the drawn box: each icon is drawn from 2 to 22. */
const MARGIN = 2;

/** A rectangle's outline, its corner radius in grid units; `fill` paints it ink, or paper to hide what lies under it. */
type Rect = {rect: [x: number, y: number, width: number, height: number, radius?: number]; fill?: 'ink' | 'paper'};
/** A ring around a centre, or a dot with `fill`. */
type Ring = {ring: [cx: number, cy: number, r: number]; fill?: 'ink' | 'paper'};
/** A straight stroke with round ends. */
type Line = {line: [x1: number, y1: number, x2: number, y2: number]};
type Part = Rect | Ring | Line;

/** A small dot's radius on the grid, as a list's bullet. */
const DOT_RADIUS = 0.9;
const dot = (cx: number, cy: number, r = DOT_RADIUS): Ring => ({ring: [cx, cy, r], fill: 'ink'});

/** Each icon by the function its section holds. */
const ICONS = {
  // A ticked box: To-Do.
  todo: [{rect: [3, 3, 18, 18, 3]}, {line: [7, 12.5, 10.5, 16]}, {line: [10.5, 16, 17, 8.5]}],
  // A page of a calendar with its two rings: Calendar.
  calendar: [{rect: [3, 5, 18, 16, 2]}, {line: [3, 10, 21, 10]}, {line: [8, 2.5, 8, 6.5]}, {line: [16, 2.5, 16, 6.5]}],
  // A page of written lines: Digest.
  digest: [{rect: [5, 3, 14, 18, 1.5]}, {line: [8.5, 8, 15.5, 8]}, {line: [8.5, 12, 15.5, 12]}, {line: [8.5, 16, 13, 16]}],
  // A list of titles: the To-Do titles' look.
  titles: [dot(5, 7), {line: [9, 7, 20, 7]}, dot(5, 12), {line: [9, 12, 20, 12]}, dot(5, 17), {line: [9, 17, 16, 17]}],
  // A flag: the marks a title carries.
  marks: [{line: [6, 3, 6, 21]}, {rect: [6, 4, 13, 9, 1]}],
  // Three drawers: what a tool keeps on the tablet.
  storage: [{rect: [4, 3, 16, 18, 2]}, {line: [4, 9, 20, 9]}, {line: [4, 15, 20, 15]}, {line: [10, 6, 14, 6]}, {line: [10, 12, 14, 12]}, {line: [10, 18, 14, 18]}],
  // The ⓘ: About.
  about: [{ring: [12, 12, 9]}, dot(12, 7.5), {line: [12, 11, 12, 17]}],
  // ‹/›: Developer Tools.
  developer: [{line: [8, 7, 3, 12]}, {line: [3, 12, 8, 17]}, {line: [16, 7, 21, 12]}, {line: [21, 12, 16, 17]}, {line: [14, 5, 10, 19]}],
  // Three sliders: a tool's general switches.
  general: [{line: [3, 6, 21, 6]}, dot(15, 6, 2.2), {line: [3, 12, 21, 12]}, dot(8, 12, 2.2), {line: [3, 18, 21, 18]}, dot(13, 18, 2.2)],
  // A globe: My Languages.
  languages: [{ring: [12, 12, 9]}, {line: [3, 12, 21, 12]}, {rect: [8, 3, 8, 18, 4]}],
  // Two cards, one on the other: the word packs.
  packs: [{rect: [7, 3, 14, 14, 1.5]}, {rect: [3, 7, 14, 14, 1.5], fill: 'paper'}],
  // A magnifier: Lookup.
  lookup: [{ring: [10, 10, 6.5]}, {line: [15, 15, 20.5, 20.5]}],
  // Two pages of words, one over the other: Translate.
  translate: [{rect: [3, 3, 11, 11, 1.5]}, {line: [6, 7, 11, 7]}, {rect: [10, 10, 11, 11, 1.5], fill: 'paper'}, {line: [13, 14, 18, 14]}, {line: [13, 17.5, 16, 17.5]}],
  // A picture with a sun and hills: where pictures come from.
  sources: [{rect: [3, 4, 18, 16, 2]}, {ring: [8.5, 9, 1.8]}, {line: [5, 18, 10, 12.5]}, {line: [10, 12.5, 13.5, 16]}, {line: [13.5, 16, 16, 13.5]}, {line: [16, 13.5, 19, 17]}],
  // An H: Headings.
  headings: [{line: [6, 4, 6, 20]}, {line: [18, 4, 18, 20]}, {line: [6, 12, 18, 12]}],
  // A T: handwriting turned to text.
  text: [{line: [4, 5, 20, 5]}, {line: [12, 5, 12, 20]}],
  // A ring and a square: Smart Shapes.
  shapes: [{ring: [9, 9, 6]}, {rect: [11, 11, 10, 10], fill: 'paper'}],
  // Rings around a tap: Gestures.
  gestures: [{ring: [12, 12, 9]}, {ring: [12, 12, 4.5]}, dot(12, 12, 1.2)],
  // A tablet and a phone: the devices sent to.
  devices: [{rect: [2, 3, 15, 18, 2]}, {rect: [14, 9, 8, 13, 1.5], fill: 'paper'}],
  // An arrow into a tray: Receive.
  receive: [{line: [12, 3, 12, 14]}, {line: [7.5, 10, 12, 14.5]}, {line: [16.5, 10, 12, 14.5]}, {line: [4, 15, 4, 20]}, {line: [4, 20, 20, 20]}, {line: [20, 20, 20, 15]}],
  // A button: the buttons a tool adds.
  buttons: [{rect: [3, 7, 18, 10, 5]}, dot(12, 12, 1.8)],
  // Two links of a chain: connecting an account.
  connect: [{rect: [2, 8, 12, 8, 4]}, {rect: [10, 8, 12, 8, 4]}],
  // A clock: the history of edits.
  history: [{ring: [12, 12, 9]}, {line: [12, 7, 12, 12]}, {line: [12, 12, 15.5, 14]}],
  // A sun: light and contrast.
  adjust: [
    {ring: [12, 12, 4]},
    {line: [12, 2.5, 12, 5]},
    {line: [12, 19, 12, 21.5]},
    {line: [2.5, 12, 5, 12]},
    {line: [19, 12, 21.5, 12]},
    {line: [5.3, 5.3, 7, 7]},
    {line: [17, 17, 18.7, 18.7]},
    {line: [5.3, 18.7, 7, 17]},
    {line: [17, 7, 18.7, 5.3]},
  ],
  // Two crop corners: Crop & Rotate.
  crop: [{line: [7, 3, 7, 17]}, {line: [7, 17, 21, 17]}, {line: [3, 7, 17, 7]}, {line: [17, 7, 17, 21]}],
  // Scissors: Cut Out.
  cut: [{ring: [7, 17, 3]}, {ring: [17, 17, 3]}, {line: [9, 14.5, 17, 3]}, {line: [15, 14.5, 7, 3]}],
  // A palette: Style.
  style: [{ring: [12, 12, 9]}, dot(8, 9), dot(12, 7), dot(16, 9), {ring: [15, 15, 1.8]}],
} satisfies Record<string, Part[]>;

/** The name of a Settings menu icon. */
export type NavIconName = keyof typeof ICONS;

/** Every icon's name, for the tests that draw each one. */
export const NAV_ICON_NAMES = Object.keys(ICONS) as NavIconName[];

/** The `testID` of a drawn icon, `nav-icon-<name>`. */
export const navIconId = (name: NavIconName) => `nav-icon-${name}`;

function drawn(part: Part, scale: number, stroke: number, key: number): React.JSX.Element {
  const fill = (kind?: 'ink' | 'paper') => (kind === 'ink' ? metrics.ink : kind === 'paper' ? metrics.paper : 'transparent');
  if ('line' in part) {
    const [x1, y1, x2, y2] = part.line;
    const length = Math.hypot(x2 - x1, y2 - y1) * scale + stroke;
    const style: ViewStyle = {
      position: 'absolute',
      left: ((x1 + x2) / 2 - MARGIN) * scale - length / 2,
      top: ((y1 + y2) / 2 - MARGIN) * scale - stroke / 2,
      width: length,
      height: stroke,
      borderRadius: stroke / 2,
      backgroundColor: metrics.ink,
      transform: [{rotate: `${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI}deg`}],
    };
    return <View key={key} style={style} />;
  }
  const [x, y, width, height, radius] =
    'ring' in part ? [part.ring[0] - part.ring[2], part.ring[1] - part.ring[2], 2 * part.ring[2], 2 * part.ring[2], part.ring[2]] : part.rect;
  const style: ViewStyle = {
    position: 'absolute',
    left: (x - MARGIN) * scale - stroke / 2,
    top: (y - MARGIN) * scale - stroke / 2,
    width: width * scale + stroke,
    height: height * scale + stroke,
    borderRadius: (radius ?? 0) * scale + stroke / 2,
    borderWidth: part.fill === 'ink' ? 0 : stroke,
    borderColor: metrics.ink,
    backgroundColor: fill(part.fill),
  };
  return <View key={key} style={style} />;
}

/** One Settings menu icon, `size` square, the native navigation list's by default. */
export function NavIcon({name, size = metrics.navIcon}: {name: NavIconName; size?: number}): React.JSX.Element {
  const scale = size / (GRID - 2 * MARGIN);
  return (
    <View testID={navIconId(name)} importantForAccessibility="no-hide-descendants" style={{width: size, height: size}}>
      {ICONS[name].map((part, index) => drawn(part, scale, metrics.markStroke, index))}
    </View>
  );
}
