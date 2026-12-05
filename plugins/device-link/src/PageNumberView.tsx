/**
 * «Insert Document Page…»'s question (#710): which page of the picked PDF goes onto the note. The
 * title bar's × cancels and its «Insert» places the page; ui-kit's `Pager` picks the number, so the
 * page stays from 1 to the last and no keyboard opens.
 */
import React, {useEffect, useState} from 'react';
import {Text, View} from 'react-native';
import {Pager, shared, TitleBar} from '@ink-tools/ui-kit';
import {copy} from './copy';
import {onPageAskState, PageAskState, pageAskState} from './insert/pickPage';

/** The page question's state, followed while the view shows. */
export function usePageAsk(): PageAskState {
  const [asking, setAsking] = useState<PageAskState>(pageAskState());
  useEffect(() => onPageAskState(setAsking), []);
  return asking;
}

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
    </View>
  );
}
