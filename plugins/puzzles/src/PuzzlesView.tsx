/**
 * The Puzzles full view (#453), every control from ui-kit (#273): the title bar with its ×, then the
 * game list. Opening a game first checks what it needs (`requirements.ts`): the plugin's declared
 * permissions and the game's own. While that runs, the Loading state; a missing one, the Needs
 * state with its fix; a check the host could not answer, the Error state with Retry (#245).
 * Each press of the button first reads the page on screen: a page a puzzle game made opens straight
 * on that game's view, whose «Check» and «Show Solution» come first; any other page, or one that
 * cannot be read, opens on the game list (#601). The list shows one tab of games at a time, Logic,
 * Words, Mazes or Two players, and opens on the tab last chosen, kept across a restart (#665). Its
 * bar's «Settings» opens My Languages, the list every Ink Tools tool follows (#726).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import {
  closePluginView,
  hasPermission,
  onButtonEvent,
  requestPermission,
} from '@ink-tools/sn-adapter/official';
import {
  brokenFeatures,
  REGISTRY_ITEMS,
  type RegistryItem,
} from '@ink-tools/sn-adapter/registry';
import {
  Chevron,
  ErrorView,
  ListRow,
  LoadingView,
  Needs,
  PagedList,
  RowGroup,
  shared,
  Tabs,
  firmwareProblem,
  TitleBar,
  useBackKey,
  type DeveloperToolsPort,
  type MyLanguagesDeps,
  type Problem,
} from '@ink-tools/ui-kit';
import {knownPageLayout, pageCodeParts, parsePuzzleCode} from '@ink-tools/puzzle-core';
import {copy} from './copy';
import {STILL_WORKS, WATCH} from './firmware';
import {GAMES, type Game, type OpenedPage} from './games';
import {PuzzlesSettings} from './PuzzlesSettings';
import {Opening} from './play/GameView';
import {deviceKept, LIST_KEY, type KeptChoices} from './play/kept';
import {CATEGORIES, type Category} from './play/puzzle';
import {devicePages, puzzlesLog, type PagePorts} from './play/pages';
import {deviceSpace, spaceText, type SpaceReader} from './play/space';
import {
  CHECK_FAILED,
  checkRequirements,
  needsProblem,
  PLUGIN_REQUIREMENTS,
  type RequirementPorts,
} from './requirements';

/** sn-adapter's Back key module, as `PuzzlesPackage.java` registers it (#300). */
export const BACK_MODULE = 'PuzzlesBack';

const DEVICE_PORTS: RequirementPorts = {
  has: hasPermission,
  request: requestPermission,
  log: puzzlesLog,
};

/** What the view reads of the page on screen when it opens: the same reads «Check» makes (#601). */
export type PageReader = Pick<PagePorts, 'here' | 'codeOf' | 'log'>;

export type PuzzlesViewProps = {
  /** Closes the plugin view; tests pass a fake. */
  close?: () => void;
  ports?: RequirementPorts;
  games?: readonly Game[];
  /** The page on screen; tests pass fake pages. */
  pages?: PageReader;
  /** The registry's items; tests pass fakes (#492). */
  items?: readonly RegistryItem[];
  /** The space Puzzles' files use, shown at the list's foot (#541); tests pass a fake. */
  space?: SpaceReader;
  /** Where the list's last tab is kept (#665); tests pass a fake. */
  kept?: KeptChoices;
  /** The Settings' My Languages file and check (#726); tests and renders pass fakes. */
  myLanguages?: MyLanguagesDeps;
  /** The Settings' Developer Tools (#766); tests and renders pass ui-kit's in-memory one. */
  developer?: DeveloperToolsPort;
};

/**
 * The game list's last tab, or the first for a list never opened, a tab no longer offered or a
 * file that cannot be read, which is logged (#665).
 */
export async function lastTab(kept: KeptChoices): Promise<Category> {
  let last: Awaited<ReturnType<KeptChoices['recall']>>;
  try {
    last = await kept.recall(LIST_KEY);
  } catch (error) {
    last = {ok: false, code: 0, message: String(error)};
  }
  if (!last.ok) {
    console.log(`Puzzles: the last tab was not read, so the first shows: ${last.message}`);
    return CATEGORIES[0];
  }
  return CATEGORIES.find(category => category === last.value?.tab) ?? CATEGORIES[0];
}

/**
 * The game of `games` that made the page whose background is named `name`, or null for a page no
 * game of the list made (#601). The name is read as «Check» reads it: a page of an older layout,
 * with no `-L` mark or an older one, is its game's too; one a newer Puzzles drew opens on the list.
 * Only the code is read, never the puzzle made, so the view opens at once (#595).
 */
export function gameOfPage(name: string | null, games: readonly Game[]): Game | null {
  if (name === null || !knownPageLayout(name)) {return null;}
  let id: string;
  try {
    id = parsePuzzleCode(pageCodeParts(name).code).game;
  } catch {
    // A background no game made: its name is no puzzle code.
    return null;
  }
  // A pass-and-play board's name is no puzzle code, so only a puzzle game can match (#402).
  return games.find(game => game.id === id) ?? null;
}

/** The game the page on screen holds and that read, or null; a page that cannot be read logs why and holds none. */
async function pageGame(pages: PageReader, games: readonly Game[]): Promise<{game: Game; opened: OpenedPage} | null> {
  const here = await pages.here();
  if (!here.ok) {
    pages.log(`the page was not read, so the game list shows: ${here.message}`);
    return null;
  }
  const code = await pages.codeOf(here.value);
  if (!code.ok) {
    pages.log(`page ${here.value.page} was not read, so the game list shows: ${code.message}`);
    return null;
  }
  const game = gameOfPage(code.value, games);
  // The page only: a note's name can be personal, and logs keep no personal data.
  pages.log(`opened on page ${here.value.page}: ${game ? `${code.value}, a ${game.id} page` : 'no puzzle of the list'}`);
  return game && code.value !== null ? {game, opened: {here: here.value, name: code.value}} : null;
}

type Screen =
  /** The page read as the view opens, and a game's requirements checked after it: no mark, as the wait is short (#601). */
  | {kind: 'opening'}
  | {kind: 'list'}
  /** Settings, opened from the game list's bar (#726). */
  | {kind: 'settings'}
  | {kind: 'checking'}
  /** `next`, for a notice that stops nothing: its × goes on to what the press opens, never out of the plugin (#492). */
  | {kind: 'needs'; problem: Problem; next?: () => void}
  | {kind: 'error'; retry: () => void}
  | {kind: 'game'; game: Game; opened?: OpenedPage};

export function PuzzlesView({
  close = () => closePluginView(),
  ports = DEVICE_PORTS,
  games = GAMES,
  pages: given,
  items = REGISTRY_ITEMS,
  space: givenSpace,
  kept: givenKept,
  myLanguages,
  developer,
}: PuzzlesViewProps): React.JSX.Element {
  const space = useMemo(() => givenSpace ?? deviceSpace(), [givenSpace]);
  const kept = useMemo(() => givenKept ?? deviceKept(), [givenKept]);
  const [tab, setTab] = useState<Category>(CATEGORIES[0]);
  /** Whether `tab` holds the kept one or the player's pick, so a later press reads no file. */
  const tabKnown = useRef(false);
  /** Shows `chosen` and keeps it; a failed write is logged and changes nothing shown (#665). */
  const choose = useCallback(
    (chosen: Category) => {
      tabKnown.current = true;
      setTab(chosen);
      kept.keep(LIST_KEY, {tab: chosen}).then(
        done => {
          if (!done.ok) {console.log(`Puzzles: the tab was not kept: ${done.message}`);}
        },
        error => console.log(`Puzzles: the tab was not kept: ${String(error)}`),
      );
    },
    [kept],
  );
  const pages = useMemo(() => given ?? devicePages(), [given]);
  // The title bar alone while the page is read, so the list never shows and then turns into a game (#601).
  const [screen, setScreen] = useState<Screen>({kind: 'opening'});
  const list = useCallback(() => setScreen({kind: 'list'}), []);

  /**
   * Checks what `game` needs, then opens it, or shows the Needs or Error state that stops it; `opened`
   * when the view opens on the game's page, whose check shows no Loading after the page read (#601).
   */
  const open = useCallback(
    (game: Game, opened?: OpenedPage) => {
      const run = () => {
        setScreen(opened ? {kind: 'opening'} : {kind: 'checking'});
        checkRequirements([...PLUGIN_REQUIREMENTS, ...(game.requires ?? [])], ports).then(
          found => {
            if (found.kind === 'met') {
              setScreen({kind: 'game', game, opened});
            } else if (found.kind === 'unmet') {
              const problem = needsProblem(found.missing, ports, {
                granted: run,
                refused: refused => setScreen({kind: 'needs', problem: refused}),
              });
              setScreen({kind: 'needs', problem});
            } else {
              setScreen({kind: 'error', retry: run});
            }
          },
          error => {
            ports.log(`check failed: ${String(error)}`);
            setScreen({kind: 'error', retry: run});
          },
        );
      };
      run();
    },
    [ports],
  );

  /** The last page read started; an older read that answers after it changes nothing. */
  const reads = useRef(0);
  /** Reads the page on screen, then opens its game, or the game list for a page with none (#601). */
  const start = useCallback(async () => {
    const read = ++reads.current;
    setScreen({kind: 'opening'});
    // A feature a Supernote update turned off shows its Needs notice first, whatever the page (#492).
    const firmware = brokenFeatures(WATCH, items, puzzlesLog).then(
      broken => firmwareProblem(broken, STILL_WORKS),
      error => {
        console.log(`Puzzles: firmware check failed: ${String(error)}`);
        return null;
      },
    );
    // Read while the page is, so the list never shows one tab and then turns to another (#665).
    const recalled = tabKnown.current ? null : lastTab(kept);
    let found: Awaited<ReturnType<typeof pageGame>> = null;
    try {
      found = await pageGame(pages, games);
    } catch (error) {
      pages.log(`the page was not read, so the game list shows: ${String(error)}`);
    }
    const problem = await firmware;
    const last = await recalled;
    if (read !== reads.current) {return;}
    if (last !== null && !tabKnown.current) {
      tabKnown.current = true;
      setTab(last);
    }
    const go = found ? () => open(found.game, found.opened) : list;
    if (problem !== null) {
      // The games still work (STILL_WORKS): the notice is read once, then the press goes on.
      setScreen({kind: 'needs', problem, next: go});
    } else {
      go();
    }
  }, [games, items, kept, list, open, pages]);

  useEffect(() => {
    start();
  }, [start]);
  // The view outlives a close and the page can turn before the next press, so each press reads the
  // page again, never ending on the screen the last one ended on, such as a solution (device round,
  // #386); `src/toolbar.ts` lets the press reach here (#539).
  useEffect(
    () =>
      onButtonEvent(() => {
        start();
      }),
    [start],
  );

  switch (screen.kind) {
    case 'opening':
      return <Opening title={copy.title} onClose={close} />;
    case 'checking':
      return <LoadingView title={copy.title} onClose={close} />;
    case 'needs':
      return <Needs problem={screen.problem} onClose={screen.next ?? close} />;
    case 'error':
      return <ErrorView title={copy.title} problem={CHECK_FAILED} onRetry={screen.retry} onBack={list} onClose={close} />;
    case 'game': {
      const {View: GameView} = screen.game;
      return <GameView onBack={list} onClose={close} opened={screen.opened} />;
    }
    case 'settings':
      return <PuzzlesSettings onBack={list} onClose={close} myLanguages={myLanguages} developer={developer} />;
    case 'list':
      return (
        <GameList
          games={games}
          tab={tab}
          onTab={choose}
          close={close}
          open={open}
          space={space}
          settings={() => setScreen({kind: 'settings'})}
        />
      );
  }
}

/** The foot line: the space Puzzles' files use, or why it is not known; none while it is read. */
function useSpaceLine(space: SpaceReader): string | null {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    space().then(
      used => {
        if (!live) {return;}
        if (!used.ok) {console.log(`Puzzles: ${used.message}`);}
        setLine(used.ok ? copy['space.used'](spaceText(used.value)) : copy['space.failed']);
      },
      error => {
        console.log(`Puzzles: the space was not measured: ${String(error)}`);
        if (live) {setLine(copy['space.failed']);}
      },
    );
    return () => {
      live = false;
    };
  }, [space]);
  return line;
}

/** The game list's tabs, in their order (#665). */
const TABS = CATEGORIES.map(category => ({key: category, label: copy.categories[category]}));

/**
 * The game list; with no game, one line that says so, with no caption over an empty group. Else
 * ui-kit's tabs, and the open tab's games, or a line
 * for a tab with none (#665). Its foot shows the space Puzzles' files use (#541, owner D113 A).
 */
function GameList({
  games,
  tab,
  onTab,
  close,
  open,
  space,
  settings,
}: {
  games: readonly Game[];
  tab: Category;
  onTab: (tab: Category) => void;
  close: () => void;
  open: (game: Game) => void;
  space: SpaceReader;
  /** Opens Settings, the bar's action (#726). */
  settings: () => void;
}): React.JSX.Element {
  // Back closes the view and never reaches the note behind it (#204, #300).
  useBackKey(close);
  const spaceLine = useSpaceLine(space);
  const shown = games.filter(game => game.category === tab);
  const note = (line: string) => (spaceLine === null ? line : [line, spaceLine]);
  return (
    <View style={shared.screen}>
      <TitleBar title={copy.title} onClose={close} action={{label: copy.settings, onPress: settings}} />
      {games.length === 0 ? (
        <RowGroup note={note(copy['games.none'])} />
      ) : (
        <>
          <Tabs items={TABS} openKey={tab} onOpen={onTab} />
          {shown.length === 0 ? (
            <RowGroup note={note(copy['games.noneInTab'])} />
          ) : (
            // Nothing scrolls: the games page with ui-kit's Pager (#548).
            <PagedList key={tab} note={spaceLine ?? undefined}>
              {shown.map(game => (
                <ListRow key={game.id} title={game.title} subtitle={game.subtitle} trailing={<Chevron />} onPress={() => open(game)} />
              ))}
            </PagedList>
          )}
        </>
      )}
    </View>
  );
}

