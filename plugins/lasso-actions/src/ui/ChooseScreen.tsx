/**
 * «Choose picture»'s screen (#156): the search words, prefilled with the lassoed word and editable
 * (#673), Tabs between «Illustrations» and «Photos», one status line and a page of large tiles
 * for e-ink, as Ink2Pic's grid shows them: two per row, no scrolling, no animation, a white tile
 * behind a transparent picture. A tap inserts the picture at the lassoed word and closes the view;
 * the native pager turns the pages and never wraps (#673); the title bar's × inserts nothing, and
 * so does Back, except while an insert runs (#204, #256).
 * Sizes and colours come from ui-kit (#93).
 */
import React, {useEffect, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {PAGE_SIZE} from '@ink-tools/picture-search';
import {
  metrics,
  Pager,
  SearchField,
  shared,
  Tabs,
  TitleBar,
  useBackKey,
} from '@ink-tools/ui-kit';
import {
  Choice,
  ChooseList,
  chooseResults,
  closeChoose,
  insertChosen,
  Tile,
} from '../choose';
import {copy, pictureCopy} from '../copy';
import {MODES, type Mode} from '../modes';
import {LOOKUP_PROFILE} from '../profile';

/** Two tiles per row; the rows follow from PAGE_SIZE: three for six. */
const COLUMNS = 2;
const ROWS = Array.from(
  {length: Math.ceil(PAGE_SIZE / COLUMNS)},
  (_, row) => row,
);
const COLUMN_SLOTS = Array.from({length: COLUMNS}, (_, column) => column);
const WEB_HEADERS = {'User-Agent': LOOKUP_PROFILE.userAgent};

export type ChooseScreenProps = {
  choice: Choice;
  /** The mode's list for the search words; the renders pass a fixed one. */
  load?: (mode: Mode, query: string) => Promise<ChooseList | null>;
};

export function ChooseScreen({
  choice,
  load = chooseResults,
}: ChooseScreenProps): React.JSX.Element {
  const [modeIndex, setModeIndex] = useState(0);
  const [list, setList] = useState<ChooseList | null>(null);
  // The words searched, and the field's text, which runs only once submitted (#673).
  const [query, setQuery] = useState(choice.word);
  const [draft, setDraft] = useState(choice.word);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mode = MODES[modeIndex];
  const close = () => {
    if (!busy) {
      closeChoose();
    }
  };
  useBackKey(close);

  useEffect(() => {
    setQuery(choice.word);
    setDraft(choice.word);
  }, [choice.word]);

  useEffect(() => {
    let open = true;
    setList(null);
    setPage(1);
    setStatus(null);
    load(mode, query).then(next => {
      // Null: a newer list was asked for; that one sets the screen.
      if (open && next) {
        setList(next);
      }
    });
    return () => {
      open = false;
    };
  }, [mode, query, load]);

  const tiles = list?.tiles ?? [];
  const pages = Math.max(1, Math.ceil(tiles.length / PAGE_SIZE));
  const shown = tiles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const line =
    status ??
    (list === null ? pictureCopy[mode.kind]['search.running'] : list.text);

  const search = () => {
    const words = draft.trim();
    if (!busy && words.length > 0) {
      setQuery(words);
    }
  };

  const pick = (tile: Tile) => {
    setBusy(true);
    setStatus(copy['choose.inserting']);
    insertChosen(mode, tile).then(answer => {
      // Null: another tap runs, or the word is gone; that tap sets the screen.
      if (answer && !answer.ok) {
        setStatus(answer.text);
      }
      setBusy(false);
    });
  };

  return (
    <View style={shared.screen}>
      <TitleBar title={copy['choose.title'](query)} onClose={busy ? undefined : close} />
      <SearchField
        value={draft}
        onChangeText={setDraft}
        placeholder={copy['choose.search']}
        onSubmit={search}
        disabled={busy}
        submitLabel={copy['choose.searchButton']}
      />
      <View style={styles.modes}>
        <Tabs
          items={MODES.map(each => ({
            key: each.kind,
            label: copy[`choose.${each.kind}`],
          }))}
          openKey={mode.kind}
          onOpen={key => setModeIndex(MODES.findIndex(each => each.kind === key))}
          disabled={busy}
        />
      </View>
      <Text
        accessibilityLiveRegion="polite"
        style={[shared.text, shared.statusLine]}>
        {line ?? ''}
      </Text>
      {/*
        The grid takes the height the title, tabs and buttons leave, and its rows share it, so
        the pager always sits below the last tile, never over it (#169), as Ink2Pic's grid
        does since its build 0.1.0 (6). Square tiles at half the width overflowed 1920 x 2560.
      */}
      <View testID="grid" style={styles.grid}>
        {ROWS.map(row => (
          <View key={row} style={styles.row}>
            {COLUMN_SLOTS.map(column => {
              const tile = shown[row * COLUMNS + column];
              return tile ? (
                <Pressable
                  key={tile.result.id}
                  accessibilityRole="button"
                  accessibilityLabel={copy['choose.tile'](
                    tile.result.title,
                    tile.result.source,
                  )}
                  accessibilityState={{disabled: busy}}
                  disabled={busy}
                  onPress={() => pick(tile)}
                  style={[
                    shared.outline,
                    styles.tile,
                    // The Button's disabled look while a pick runs (interface rule 16, #233).
                    busy && shared.disabledOutline,
                  ]}>
                  <Image
                    source={
                      tile.uri.startsWith('http')
                        ? {uri: tile.uri, headers: WEB_HEADERS}
                        : {uri: tile.uri}
                    }
                    resizeMode="contain"
                    // No fade-in: each fade step is a refresh on e-ink (brief 8.4).
                    fadeDuration={0}
                    style={styles.image}
                  />
                </Pressable>
              ) : (
                // An empty cell keeps every tile the same size on a short page.
                <View key={`empty-${column}`} style={styles.empty} />
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.nav}>
        {pages > 1 ? (
          <Pager page={page} total={pages} onPage={setPage} disabled={busy} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flex: 1,
    alignSelf: 'stretch',
    gap: metrics.tileGap,
    marginTop: metrics.sectionGap,
  },
  row: {flex: 1, flexDirection: 'row', gap: metrics.tileGap},
  tile: {flex: 1, backgroundColor: metrics.paper},
  empty: {flex: 1},
  modes: {marginTop: metrics.sectionGap},
  nav: {marginTop: metrics.sectionGap},
  image: {
    flex: 1,
    backgroundColor: metrics.paper,
  },
});
