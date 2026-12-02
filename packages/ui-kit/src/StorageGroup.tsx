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
  freeSpaceQuestion,
  freeSpaceSubtitle,
  keptText,
  STORAGE_CAPTION,
  STORAGE_MEASURING,
  STORAGE_NOT_READ,
  storageFreeFailed,
} from './controlsCopy';

/** One place as `measureStorage` reports it: its size, or why it could not be read. */
export type StorageShownItem = {label: string; rebuildable: boolean} & (
  | {bytes: number}
  | {failure: string}
);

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

/**
 * The Storage group: while it measures, its note says so; then one row per place and, when a
 * rebuildable place holds anything, the Free row. A place that could not be read says so, never
 * 0 KB, and its reason goes to the log.
 */
export function StorageGroup({tool, measure, free, ask, log = console.log}: StorageGroupProps): React.JSX.Element {
  const [items, setItems] = useState<StorageShownItem[] | null>(null);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  // The log is read through a ref, so a new function each render never measures again.
  const logRef = useRef(log);
  logRef.current = log;
  const read = useCallback(async () => {
    try {
      const report = await measure();
      report.items
        .filter(item => 'failure' in item)
        .forEach(item => logRef.current(`storage: ${item.label}: ${'failure' in item ? item.failure : ''}`));
      return report.items;
    } catch (error) {
      logRef.current(`storage: not measured: ${String((error as Error)?.message ?? error)}`);
      return [];
    }
  }, [measure]);
  useEffect(() => {
    let live = true;
    read().then(found => {
      if (live) {
        setItems(found);
      }
    });
    return () => {
      live = false;
    };
  }, [read]);
  if (items === null) {
    return <RowGroup caption={STORAGE_CAPTION} note={STORAGE_MEASURING}>{null}</RowGroup>;
  }
  const total = items.reduce((sum, item) => sum + bytesOf(item), 0);
  const freeable = items.filter(item => item.rebuildable).reduce((sum, item) => sum + bytesOf(item), 0);
  const kept = items.filter(item => !item.rebuildable).map(item => item.label.toLowerCase());
  const onFree = async () => {
    const done = await free();
    if (!done.ok) {
      log(`storage: free failed: ${done.message}`);
      setProblem(storageFreeFailed);
    } else {
      setProblem(undefined);
    }
    setItems(await read());
  };
  return (
    <RowGroup caption={STORAGE_CAPTION} note={problem ?? keptText(tool, sizeText(total), items.filter(item => 'failure' in item).length)}>
      {items.map(item => (
        <ListRow
          key={item.label}
          title={item.label}
          subtitle={'bytes' in item ? sizeText(item.bytes) : STORAGE_NOT_READ}
        />
      ))}
      {freeable > 0 && (
        <ConfirmedRow
          title={FREEABLE_TITLE}
          subtitle={freeSpaceSubtitle(sizeText(freeable), kept)}
          label={FREE_LABEL}
          accessibilityLabel={`${FREE_LABEL} ${sizeText(freeable)}`}
          question={freeSpaceQuestion(sizeText(freeable))}
          yes={FREE_LABEL}
          ask={ask}
          onAskFailed={detail => log(`storage: confirm dialog not shown: ${detail}`)}
          onConfirm={() => {
            onFree();
          }}
        />
      )}
    </RowGroup>
  );
}
