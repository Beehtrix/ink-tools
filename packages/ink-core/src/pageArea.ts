/**
 * The part of a note page an Ink Tools tool may draw or place on (#577): the note's page bar
 * covers a page's bottom 116 px, measured on the Manta (`docs/supernote.md` › the page bar, #553),
 * so nothing a tool places reaches into it. The note's toolbar covers a 116 px band at a page's left
 * or right edge (`docs/supernote.md` › Screen and units, #577).
 */
import type {Rect, Size} from './lasso';

/** The page bar's height over a page's bottom edge, in page pixels [measured, Manta, #553]. */
export const PAGE_BAR_PX = 116;

/** The page's area above the page bar, from its top-left corner. */
export function writableSize(page: Size): Size {
  return {width: page.width, height: Math.max(0, page.height - PAGE_BAR_PX)};
}

/**
 * The note toolbar's band over a page's side, in page pixels: x 0 to 116 with the toolbar on the
 * left, x 1804 to 1920 on the right [measured, Manta, 2026-11-28, #577]. shortcut: a plugin reads
 * neither the toolbar's side nor whether it shows, so a tool keeps clear of both side bands; read
 * the side once the host answers it.
 */
export const TOOLBAR_PX = 116;

/**
 * The space a tool keeps between the toolbar's band and what it places beside it: a heading sent
 * to x 96 had its first letter under the left toolbar (tablet shift 36, #577).
 */
export const TOOLBAR_CLEARANCE_PX = 12;

/** The left and right edge a tool's placement keeps on a page: past each side's toolbar band. */
export const SIDE_MARGIN_PX = TOOLBAR_PX + TOOLBAR_CLEARANCE_PX;

/**
 * The page's safe area (#577): the rect a tool may place in, above the page bar and `SIDE_MARGIN_PX`
 * in from each side, past either toolbar band. Every placement reads it, so no tool drifts apart.
 */
export function safeArea(page: Size): Rect {
  const left = Math.min(SIDE_MARGIN_PX, Math.floor(page.width / 2));
  return {left, top: 0, right: page.width - left, bottom: writableSize(page).height};
}
