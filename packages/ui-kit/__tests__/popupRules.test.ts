/**
 * The tool popup render rule (#777): an open popup stays on the screen, never covers the row that
 * opened it, and its pointer stands between that row and its box. Fixtures in layout units.
 */
import {popupBreaks} from '../renders/rules';

const SCREEN = {left: 0, top: 0, right: 1024, bottom: 1365};
const box = (left: number, top: number, right: number, bottom: number) => ({left, top, right, bottom});
const ROW = box(294, 400, 997, 486);

describe('popupBreaks (#777)', () => {
  it('passes a popup below its row, its pointer between them', () => {
    expect(popupBreaks({screen: SCREEN, popups: [{anchor: ROW, pointer: box(880, 496, 890, 518), box: box(637, 518, 997, 900)}]})).toEqual([]);
  });

  it('passes a popup above its row', () => {
    expect(popupBreaks({screen: SCREEN, popups: [{anchor: ROW, pointer: box(880, 368, 890, 390), box: box(637, 100, 997, 368)}]})).toEqual([]);
  });

  it('fails a popup that covers its row, runs off the screen, or whose pointer stands apart', () => {
    expect(popupBreaks({screen: SCREEN, popups: [{anchor: ROW, pointer: box(880, 600, 890, 622), box: box(637, 450, 997, 1400)}]})).toEqual([
      'the tool popup runs off the screen (#777)',
      'the tool popup covers the row that opened it (#777)',
      "the tool popup's pointer does not stand between its row and its box (#777)",
    ]);
  });

  it('finds nothing with no popup open', () => {
    expect(popupBreaks({screen: SCREEN})).toEqual([]);
  });
});
