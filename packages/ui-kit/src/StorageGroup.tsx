/**
 * The space a plugin keeps on the tablet, in its Settings (#645, the rule of docs/product.md ›
 * Constraints, #485): one row per place with its size, and one action that frees what can be
 * rebuilt, asked first in the host's confirm dialog. plugin-files' `measureStorage` and
 * `freeRebuildable` fit `measure` and `free`; ui-kit imports no file module, so the plugin passes
 * them in.
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {ListRow} from './ListRow';
import {ConfirmedRow, RowGroup, type ConfirmAsk} from './SettingRows';
import {
  FREE_LABEL,
  FREEABLE_TITLE,
  freeSizeText,
  freeSpaceQuestion,
  freeSpaceSubtitle,
  keptText,
  STORAGE_CAPTION,
  STORAGE_MEASURING,
  STORAGE_NOT_READ,
  STORAGE_FREED_PLACES,
  STORAGE_KEPT_PLACES,
  storageFreeFailed,
} from './controlsCopy';

/** One place as `measureStorage` reports it: its size, or why it could not be read. */
export type StorageShownItem = {label: string; rebuildable: boolean} & (
  | {bytes: number}
  | {failure: string}
);

/** A place before it is measured: its name, and whether Free empties it. */
export type StoragePlaceLabel = {label: string; rebuildable: boolean};

export type StorageMeasure = () => Promise<{items: StorageShownItem[]}>;

export type StorageFree = () => Promise<
  {ok: true; value: {freedBytes: number}} | {ok: false; message: string}
>;

export type StorageGroupProps = {
  /** The plugin's name, as the total names it: «Smart Pen keeps 24 KB on the tablet». */
  tool: string;
  measure: StorageMeasure;
  free: StorageFree;
  ask: ConfirmAsk;
  /**
   * The places the plugin keeps, known before they are measured: while it measures, one row each
   * holds its place, with the Free row when one is rebuildable, so the page never grows on e-ink
   * once the sizes come; and they stay listed, not measured, when the whole measure fails.
   */
  places?: readonly StoragePlaceLabel[];
  /** What Free removes and how it comes back, in the plugin's words; «It is made again when needed.» by default. */
  removed?: string;
  /** The plugin's own notes under the group, after the total. */
  notes?: readonly string[];
  /**
   * Whether the group shows its «Storage» caption: false inside a two-pane Settings section of that
   * name, whose bar already says it (#705).
   */
  captioned?: boolean;
  /** Told each failure the person sees only in short, so the plugin logs it under its own prefix. */
  log?: (detail: string) => void;
};

const KILOBYTE = 1024;
/** From this many kilobytes a size shows in megabytes, with one decimal. */
const MEGABYTE_FROM = 1024;
const TENTHS = 10;

/** A size as the person reads it: whole kilobytes, rounded up, below 1 MB; megabytes with one decimal from it. */
export function sizeText(bytes: number): string {
  const kilobytes = bytes / KILOBYTE;
  if (kilobytes < MEGABYTE_FROM) {
    return `${Math.ceil(kilobytes)} KB`;
  }
  return `${Math.round((kilobytes / MEGABYTE_FROM) * TENTHS) / TENTHS} MB`;
}

const bytesOf = (item: StorageShownItem): number => ('bytes' in item ? item.bytes : 0);

const describe = (error: unknown) => String((error as Error)?.message ?? error);

/**
 * The Storage group: while it measures, one row per known place says so; then one row per place
 * and the Free row, grey while nothing rebuildable was measured. A place that could not be read
 * says so, never 0 KB, and its reason goes to the log; a measure that failed as a whole keeps the
 * known places, each not measured.
 */
export function StorageGroup(props: StorageGroupProps): React.JSX.Element {
  return useStorageGroup(props);
}

/**
 * The Storage group as a `RowGroup` element, for a `PagedColumn` to split over pages like any other
 * group: a `StorageGroup` element is one part that never splits, so with many places and notes it ran
 * under the pager on a short window (the Manta turned, the Nomad, #645). Call it in the view that
 * draws the column and put the element there.
 */
export function useStorageGroup(props: StorageGroupProps): React.JSX.Element {
  const {places, free, notes} = useStorageParts(props);
  return (
    <RowGroup caption={props.captioned === false ? undefined : STORAGE_CAPTION} note={notes}>
      {places.map(place => place.row)}
      {free}
    </RowGroup>
  );
}

/** A Storage section's content and its one page, as `SettingsSection` takes them. */
export type StorageSection = {
  content: React.JSX.Element;
  pages: {key: string; label: string; value?: string; content: React.JSX.Element}[];
};

/**
 * The Storage group as a Settings section whose places open as pages of their own (#715, #738): the
 * section keeps the total, the notes and the Free row, one row opens the places Free empties and
 * one the places it keeps, so a plugin that keeps many places fits one screen on the Manta turned
 * and the Nomad. The bar names each page, so none has a caption; a page with no place is left out.
 */
export function useStorageSection(props: StorageGroupProps): StorageSection {
  const {places, free, notes} = useStorageParts(props);
  // Each page's row shows its places' total, as a sub-page row shows its value (#738): none while
  // measuring, since the Free row already says so, «not read» when one place could not be read,
  // never a partial sum.
  const page = (key: string, label: string, rebuildable: boolean) => {
    const shown = places.filter(place => place.rebuildable === rebuildable);
    const value = shown.some(place => place.bytes === null)
      ? undefined
      : shown.every(place => typeof place.bytes === 'number')
      ? sizeText(shown.reduce((sum, place) => sum + (place.bytes as number), 0))
      : STORAGE_NOT_READ;
    return shown.length ? [{key, label, value, content: <RowGroup>{shown.map(place => place.row)}</RowGroup>}] : [];
  };
  return {
    content: <RowGroup note={notes}>{free}</RowGroup>,
    pages: [...page('freed', STORAGE_FREED_PLACES, true), ...page('kept', STORAGE_KEPT_PLACES, false)],
  };
}

/** The group's parts, measured and kept current: a row per place, the Free row, and the notes. */
function useStorageParts({
  tool,
  measure,
  free,
  ask,
  places = [],
  removed,
  notes = [],
  log = console.log,
}: StorageGroupProps): {places: {rebuildable: boolean; bytes: number | null | undefined; row: React.JSX.Element}[]; free: React.JSX.Element | false; notes: string[]} {
  const [items, setItems] = useState<StorageShownItem[] | null>(null);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  // Read through refs, so a new function or array each render never measures again.
  const logRef = useRef(log);
  logRef.current = log;
  const placesRef = useRef(places);
  placesRef.current = places;
  const read = useCallback(async (): Promise<StorageShownItem[] | 'failed'> => {
    try {
      const report = await measure();
      report.items
        .filter(item => 'failure' in item)
        .forEach(item => logRef.current(`storage: ${item.label}: ${'failure' in item ? item.failure : ''}`));
      return report.items;
    } catch (error) {
      logRef.current(`storage: not measured: ${describe(error)}`);
      return 'failed';
    }
  }, [measure]);
  const [failed, setFailed] = useState(false);
  const show = useCallback(
    (found: StorageShownItem[] | 'failed') => {
      setFailed(found === 'failed');
      // Never «0 KB»: a failed measure keeps every known place, each not measured.
      setItems(found === 'failed' ? placesRef.current.map(place => ({...place, failure: 'not measured'})) : found);
    },
    [],
  );
  useEffect(() => {
    let live = true;
    read().then(found => {
      if (live) {
        show(found);
      }
    });
    return () => {
      live = false;
    };
  }, [read, show]);
  const rows: readonly StoragePlaceLabel[] = items ?? places;
  const measured = (items ?? []).filter(item => 'bytes' in item);
  const unread = (items ?? []).length - measured.length;
  const total = measured.reduce((sum, item) => sum + bytesOf(item), 0);
  const rebuildable = (items ?? []).filter(item => item.rebuildable);
  const freeable = rebuildable.reduce((sum, item) => sum + bytesOf(item), 0);
  const rebuildableUnread = rebuildable.some(item => 'failure' in item);
  const freeSize = freeSizeText(sizeText(freeable), rebuildableUnread);
  const kept = rows.filter(item => !item.rebuildable).map(item => item.label.toLowerCase());
  const onFree = async () => {
    try {
      const done = await free();
      if (!done.ok) {
        log(`storage: free failed: ${done.message}`);
      }
      setProblem(done.ok ? undefined : storageFreeFailed);
    } catch (error) {
      log(`storage: free failed: ${describe(error)}`);
      setProblem(storageFreeFailed);
    }
    show(await read());
  };
  const note =
    items === null
      ? STORAGE_MEASURING
      : problem ?? (failed ? STORAGE_NOT_READ : keptText(tool, sizeText(total), unread));
  return {
    notes: [note, ...notes],
    places: rows.map(item => ({
      rebuildable: item.rebuildable,
      // null while measuring, undefined when the place could not be read.
      bytes: items === null ? null : 'bytes' in item ? (item.bytes as number) : undefined,
      row: (
        <ListRow
          key={item.label}
          title={item.label}
          subtitle={items === null ? STORAGE_MEASURING : 'bytes' in item ? sizeText(item.bytes as number) : STORAGE_NOT_READ}
        />
      ),
    })),
    free: rows.some(item => item.rebuildable) && (
      <ConfirmedRow
        title={FREEABLE_TITLE}
        subtitle={
          items === null
            ? STORAGE_MEASURING
            : freeable === 0 && rebuildableUnread
            ? STORAGE_NOT_READ
            : freeSpaceSubtitle(freeSize, kept, removed)
        }
        label={FREE_LABEL}
        accessibilityLabel={`${FREE_LABEL} ${freeSize}`}
        question={freeSpaceQuestion(freeSize, removed)}
        yes={FREE_LABEL}
        ask={ask}
        // Grey until something rebuildable was measured: nothing to free yet.
        disabled={freeable === 0}
        onAskFailed={detail => log(`storage: confirm dialog not shown: ${detail}`)}
        onConfirm={() => {
          onFree();
        }}
      />
    ),
  };
}
