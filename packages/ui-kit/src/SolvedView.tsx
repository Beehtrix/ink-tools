/**
 * The full view of a solved result (#753, owner D184 A): the title bar with its title, such as
 * «Solved», a large ✓ under it, one line that says what was found, and the page picture smaller
 * under that, so a solved result differs from every other result at first sight. Static: each
 * frame of an animation costs an e-ink refresh. Back and × act as on the screen it replaces.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useBackKey} from './backKey';
import {SolvedMark} from './marks';
import {MediaFrame} from './MediaFrame';
import {metrics} from './metrics';
import {shared} from './styles';
import {TitleBar} from './TitleBar';

export const SOLVED_VIEW_ID = 'solved-view';

export type SolvedViewProps = {
  title: string;
  /** What was found, read by a screen reader as the picture's label too. */
  note: string;
  /** The page picture, such as a `data:image/png;base64,…` URI, and its own size. */
  uri: string;
  width: number;
  height: number;
  onBack: () => void;
  onClose: () => void;
};

export function SolvedView({title, note, uri, width, height, onBack, onClose}: SolvedViewProps): React.JSX.Element {
  useBackKey(onBack);
  return (
    <View style={shared.screen} testID={SOLVED_VIEW_ID}>
      <TitleBar title={title} onBack={onBack} onClose={onClose} />
      <View style={styles.result} accessible accessibilityLabel={`${title}. ${note}`}>
        <SolvedMark />
        <Text style={shared.title}>{note}</Text>
      </View>
      <View style={styles.picture}>
        <MediaFrame uri={uri} width={width} height={height} accessibilityLabel={note} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  result: {alignItems: 'center', gap: metrics.loadingMarkGap, paddingVertical: metrics.sectionGap},
  /** Half the screen's width at most, so the picture is smaller than on a verdict that is not solved. */
  picture: {flex: 1, alignSelf: 'center', width: '50%', marginBottom: metrics.sectionGap},
});
