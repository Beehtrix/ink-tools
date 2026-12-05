/**
 * An editor's option (#719, the Image Editing design's version 6.5): a rounded ink-outlined card with
 * a fixed picture over a short label, every card of one width and, for a label of one or two lines,
 * one height; a longer label is never cut, its card grows instead, so labels stay short. `OptionGrid` is
 * the row that sets them centred and from the top, wrapping to a second row when they do not fit.
 * The picture shows the kind of effect, never the person's image, so a tab opens with nothing to
 * compute. The label is short («Flip ↔»); the screen reader hears the full name («Flip Horizontal»).
 * A press shows the press bar along the card's bottom edge, as `Button` does (#287). While a pen mode
 * runs, its tool's card is `active`: black, its word in white bold, spoken as selected; the other
 * cards are `disabled`: the card's own outline dashed in grey, a grey word, and no tap (#233).
 */
import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {metrics} from './metrics';
import {segmentGroup} from './segmentGroup';
import {shared} from './styles';

export type OptionCardProps = {
  /** The short word under the picture. */
  label: string;
  /** The full name for a screen reader, when the label is shortened; the label when left out. */
  spokenLabel?: string;
  /** The picture, such as a `data:image/png;base64,…` URI, shown at the design's 400 x 280 frame. */
  image: string;
  onPress: () => void;
  /** The tool whose pen mode runs: a black card (#719). */
  active?: boolean;
  /** A card that cannot act, as every other card while a pen mode runs (#719). */
  disabled?: boolean;
};

/** The `nativeID` of a card and of the row, which tests and the render rules find them by. */
export const OPTION_CARD_ID = 'option-card';
export const OPTION_GRID_ID = 'option-grid';

/** The picture frame's height over its width: the design's 400 x 280 pictures. */
const PICTURE_RATIO = 0.7;
/** Every card keeps room for two lines of label, so cards of short labels are one height. */
const LABEL_LINES = 2;

export function OptionCard({label, spokenLabel, image, onPress, active = false, disabled = false}: OptionCardProps): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spokenLabel ?? label}
      accessibilityState={{selected: active, disabled}}
      disabled={disabled}
      nativeID={OPTION_CARD_ID}
      style={[shared.outline, styles.card, active && styles.active, disabled && shared.disabledOutline]}
      onPress={onPress}>
      {({pressed}) => (
        <>
          <Image source={{uri: image}} style={styles.picture} resizeMode="contain" fadeDuration={0} />
          <Text style={[shared.subtitle, styles.label, active && styles.activeLabel, disabled && shared.disabledText]}>
            {label}
          </Text>
          {pressed && <View testID="press-bar" style={[segmentGroup.pressBar, active && segmentGroup.pressBarOnInk]} />}
        </>
      )}
    </Pressable>
  );
}

export type OptionGridProps = {children: React.ReactNode};

export function OptionGrid({children}: OptionGridProps): React.JSX.Element {
  return (
    <View nativeID={OPTION_GRID_ID} style={styles.grid}>
      {children}
    </View>
  );
}

const PADDING = metrics.controlPadding / 2;
const LABEL_HEIGHT = Math.ceil(metrics.fontSubtitle * 1.25) * LABEL_LINES;
const PICTURE_HEIGHT = (metrics.optionCard - 2 * PADDING) * PICTURE_RATIO;
/**
 * The card's height with a label of one or two lines, written out so the size rules read the card
 * as a touch target as they read a button (screenBreaks, #672); a longer label still grows it.
 */
const CARD_HEIGHT = Math.ceil(2 * PADDING + PICTURE_HEIGHT + PADDING + LABEL_HEIGHT);

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: metrics.controlGap,
  },
  card: {
    width: metrics.optionCard,
    minHeight: CARD_HEIGHT,
    padding: PADDING,
    gap: PADDING,
    alignItems: 'center',
    borderRadius: metrics.selectionRadius,
    // The press bar stays inside the rounded corners.
    overflow: 'hidden',
    backgroundColor: metrics.paper,
  },
  picture: {width: metrics.optionCard - 2 * PADDING, height: PICTURE_HEIGHT},
  label: {textAlign: 'center', minHeight: LABEL_HEIGHT},
  active: {backgroundColor: metrics.ink},
  activeLabel: {color: metrics.paper, fontWeight: 'bold'},
});
