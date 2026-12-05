/**
 * «Insert PDF Page…»'s question (#710): which page of the picked PDF goes onto the note. The
 * title bar's × cancels and its «Insert» places the page; ui-kit's `Pager` picks the number, so the
 * page stays from 1 to the last and no keyboard opens; «−10» and «+10» reach a far page in few taps.
 */
import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Button, Pager, shared, TitleBar} from '@ink-tools/ui-kit';
import {copy} from './copy';
import {onPageAskState, PageAskState, pageAskState} from './insert/pickPage';

/** The page question's state, followed while the view shows. */
export function usePageAsk(): PageAskState {
  const [asking, setAsking] = useState<PageAskState>(pageAskState());
  useEffect(() => onPageAskState(setAsking), []);
  return asking;
}

/** The pages «−10» and «+10» move. */
export const PAGE_STEP = 10;

export type PageNumberViewProps = {
  /** The PDF's file name. */
  name: string;
  /** Its page count, two or more. */
  count: number;
  onInsert: (page: number) => void;
  onCancel: () => void;
};

export function PageNumberView({name, count, onInsert, onCancel}: PageNumberViewProps): React.JSX.Element {
  const [page, setPage] = useState(1);
  return (
    <View style={shared.screen}>
      <TitleBar
        title={copy.insertPageTitle}
        onClose={onCancel}
        action={{label: copy.insertPageAction, onPress: () => onInsert(page)}}
      />
      <Text style={shared.text}>{name}</Text>
      <Text style={shared.hint}>{copy.insertPageHint}</Text>
      <Pager page={page} total={count} onPage={setPage} />
      {count > PAGE_STEP && (
        <View style={[shared.row, styles.centred]}>
          <Button
            label={`−${PAGE_STEP}`}
            accessibilityLabel={copy.pagesBack(PAGE_STEP)}
            disabled={page === 1}
            onPress={() => setPage(Math.max(1, page - PAGE_STEP))}
          />
          <Button
            label={`+${PAGE_STEP}`}
            accessibilityLabel={copy.pagesForward(PAGE_STEP)}
            disabled={page === count}
            onPress={() => setPage(Math.min(count, page + PAGE_STEP))}
          />
        </View>
      )}
    </View>
  );
}

/** The steps sit under the pager's centre, as the pager does. */
const styles = StyleSheet.create({centred: {justifyContent: 'center'}});
