/**
 * sn-plugin-lib 0.2.3's element types and the pen values a new stroke takes, owned here so no
 * plugin or package writes its own copy (#295). `boundaries.py`'s `elements` rule fails a copy.
 */
/** `Element.TYPE_STROKE` (#187). */
export const STROKE_TYPE = 0;
/** `Element.TYPE_PICTURE` (brief section 4.7). */
export const PICTURE_TYPE = 200;
/** `Element.TYPE_TEXT` (#187). */
export const TEXT_TYPE = 500;
/** `Element.TYPE_GEO`: a line, polygon, circle or ellipse the tablet keeps as a shape (#463). */
export const GEOMETRY_TYPE = 700;
/** The fineliner, pen type 10: a new stroke's penType 0 is refused (code 302, #249). */
export const FINELINER_PEN_TYPE = 10;
/** The pressure #148 wrote for a stroke whose pressures could not be read. */
export const DEFAULT_PRESSURE = 2000;
