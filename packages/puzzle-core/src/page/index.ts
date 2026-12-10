/** The Puzzles page renderer (#379): a game page in the Manta's 16 greys, as PNG bytes. */
export * from './look';
export { createRaster, assertNativeGreys, fillRect, fillPolygon, fillDisc, fillRingArc, RING_ARC_MAX_TURN, strokeLine, type Raster } from './raster';
export { encodePng } from './png';
// The one base64 encoder of the shared packages (#535), read from its folder as look.ts reads ink-core.
export { toBase64 } from '../../../base64/src';
export { drawText, drawCentredText, measureText, pageText, foldAccents, fontLacks, capHeight, FONT_WEIGHTS, type FontWeight, type TextAlign, type TextStyle } from './font';
export * from './grid';
export * from './layout';
export * from './boards';
export * from './view';
