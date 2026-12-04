/**
 * The one rounded group that SegmentedTabs and HistoryPill share (#719, the Image Editing design's
 * version 6.5): one ink outline with the selection border's corners, a thin ink line between two
 * segments, and the press bar along a segment's bottom edge, as `Button` shows a press (#287). The
 * outline clips what a segment fills to its corners.
 */
import {StyleSheet} from 'react-native';
import {metrics} from './metrics';

export const segmentGroup = StyleSheet.create({
  group: {
    flexDirection: 'row',
    minHeight: metrics.controlHeight,
    borderWidth: metrics.border,
    borderColor: metrics.ink,
    borderRadius: metrics.selectionRadius,
    overflow: 'hidden',
    backgroundColor: metrics.paper,
  },
  segment: {
    minWidth: metrics.touchTarget,
    minHeight: metrics.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {borderLeftWidth: metrics.border, borderColor: metrics.ink},
  label: {textAlign: 'center'},
  pressBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: metrics.pressBar,
    backgroundColor: metrics.ink,
  },
  // On a black segment the bar is paper, so the press still shows.
  pressBarOnInk: {backgroundColor: metrics.paper},
  // A segment or card that cannot act: the kit's dashed grey outline inside it, so the group's own
  // outline stays whole, as the tablet draws an Undo that cannot run (#233, #719).
  offOutline: {
    ...StyleSheet.absoluteFillObject,
    margin: metrics.controlPadding / 2,
    borderWidth: metrics.border,
    borderStyle: 'dashed',
    borderColor: metrics.context,
    borderRadius: metrics.selectionRadius,
  },
});
