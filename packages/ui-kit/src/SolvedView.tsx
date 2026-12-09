/**
 * The full view of a solved result (#753, owner D184 A): the title bar with its title, such as
 * «Solved», a large ✓ under it, one line that says what was found, and the page picture smaller
 * under that, so a solved result differs from every other result at first sight. Static: each
 * frame of an animation costs an e-ink refresh. Back and × act as on the screen it replaces.
 */
import React, {useState} from 'react';
import {LayoutChangeEvent, StyleSheet, Text, View} from 'react-native';
import {useBackKey} from './backKey';
import {SolvedMark} from './marks';
import {fitSize, MediaFrame} from './MediaFrame';
import {metrics} from './metrics';
import {shared} from './styles';
import {TitleBar} from './TitleBar';

export const SOLVED_VIEW_ID = 'solved-view';

export type SolvedViewProps = {
  title: string;
  /** What was found, read with the title. */
  note: string;
  /** What the picture is, such as «The checked page», for a screen reader: never the note again. */
  pictureLabel: string;
  /** The page picture, such as a `data:image/png;base64,…` URI, and its own size. */
  uri: string;
  width: number;
  height: number;
  onBack: () => void;
  onClose: () => void;
};

export function SolvedView({title, note, pictureLabel, uri, width, height, onBack, onClose}: SolvedViewProps): React.JSX.Element {
  useBackKey(onBack);
  // The page is fitted to the room under the line and placed at its top, so it reads with the
  // result instead of floating in the free space below it (#753 audit); its frame is the picture's
  // own size, so MediaFrame still centres it with no gap (#576). Nothing is drawn before the room is known.
  const [room, setRoom] = useState<{width: number; height: number} | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const {width: roomWidth, height: roomHeight} = event.nativeEvent.layout;
    setRoom(current => (current && current.width === roomWidth && current.height === roomHeight ? current : {width: roomWidth, height: roomHeight}));
  };
  const size = room ? fitSize({width, height}, room) : null;
  return (
    <View style={shared.screen} testID={SOLVED_VIEW_ID}>
      <TitleBar title={title} onBack={onBack} onClose={onClose} />
      <View style={styles.result} accessible accessibilityLabel={`${title}. ${note}`}>
        <SolvedMark />
        <Text style={shared.title}>{note}</Text>
      </View>
      <View style={styles.picture} onLayout={onLayout}>
        {size && (
          <View style={size}>
            <MediaFrame uri={uri} width={width} height={height} accessibilityLabel={pictureLabel} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  result: {alignItems: 'center', gap: metrics.loadingMarkGap, paddingVertical: metrics.sectionGap},
  /** Half the screen's width at most, so the picture is smaller than on a verdict that is not solved. */
  picture: {flex: 1, alignSelf: 'center', alignItems: 'center', width: '50%', marginBottom: metrics.sectionGap},
});
