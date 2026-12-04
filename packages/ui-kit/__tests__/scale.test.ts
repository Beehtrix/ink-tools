/**
 * The token scale's one owner (#295): the screen's pixels per inch is registry item system.screen,
 * and tokens.json's pxPerMm is that value per millimetre, rounded to the one decimal every measured
 * `mm` token was divided by. A screen of another density fails here before any size drifts.
 */
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import tokens from '../src/tokens.json';

const MM_PER_INCH = 25.4;

describe('the token scale (#295)', () => {
  it('is system.screen pixels per inch per millimetre, at one decimal', () => {
    const derived = Math.round((REGISTRY.systemScreen.pixelsPerInch / MM_PER_INCH) * 10) / 10;
    expect(tokens.pxPerMm.value).toBe(derived);
  });
});
