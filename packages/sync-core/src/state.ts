/**
 * Account Sync's state between passes, as one file keeps it per mode (#765): the task and list
 * links, the record of rows deleted on either side, the writes not confirmed yet (`outbox.ts`), the
 * Calendar's sync times and baseline, and the Digest's links. The plugin keeps it through
 * plugin-files' durable store; this file owns its shape, its version and the check that refuses a
 * malformed file, so a bad file stops the sync instead of deleting or sending tasks.
 *
 * Each mode keeps its own state, so a device round's Test Mode never mixes its links with the
 * person's own (#768 makes Test Mode a switch; today a round's `todoistProject` sets it).
 */
import type {CalendarEvent} from './calendar';
import type {OutboxEntry} from './outbox';
import type {BridgeState, CalendarState} from './run';
import {BridgeSettings, ProviderId, TwoWayModule} from './settings';
import type {ListLink, TaskLink} from './tasks';

export type SyncMode = 'normal' | 'test';
export const SYNC_MODES: readonly SyncMode[] = ['normal', 'test'];

/** The mode a pass runs in: Test Mode while a device round's project is set. */
export const syncMode = (settings: Pick<BridgeSettings, 'todoistProject'>): SyncMode => (settings.todoistProject ? 'test' : 'normal');

/** The state file's schema version; a missing file is the in-memory start, migrated to it. */
export const SYNC_STATE_VERSION = 1;

/**
 * The most bytes the service cache file may hold (#765, docs/storage.md). Past it, the cache is not
 * written and the next start reads the service in full once; the cache only saves reads.
 */
export const SYNC_CACHE_MAX_BYTES = 4 * 1024 * 1024;

/** The first code point that UTF-8 writes in two, three and four bytes. */
const UTF8_STEPS = [0x80, 0x800, 0x10000];

/** The UTF-8 bytes of a value written as JSON, as its file holds it. */
export function jsonBytes(value: unknown): number {
  let bytes = 0;
  for (const char of JSON.stringify(value) ?? '') {
    const code = char.codePointAt(0)!;
    bytes += 1 + UTF8_STEPS.filter(step => code >= step).length;
  }
  return bytes;
}

/** One synced pair of any module: its ids on each side and the content both held at the last pass. */
export interface SyncLink {
  remoteId: string;
  localId: string;
  /** The fields both sides held after the last pass, as JSON: the merge's base, field by field (#680). */
  fingerprint: string;
}

/**
 * Rows a pass deleted on one side because the other side deleted them (#765): a remote id removed
 * on the service is never imported again, and a local id removed on the tablet never sent again,
 * while that side still lists it. An id leaves the record once its side no longer lists it.
 */
export interface DeletedRows {
  remote: string[];
  local: string[];
}

export const noDeletedRows = (): DeletedRows => ({remote: [], local: []});

/** A malformed state file: the sync stops and Settings says why. */
class StateShapeError extends Error {}

type Check<T> = (value: unknown, at: string) => T;

const fail = (at: string, what: string): never => {
  throw new StateShapeError(`${at} is not ${what}`);
};
const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const object: Check<Record<string, unknown>> = (v, at) => (isObject(v) ? v : fail(at, 'an object'));
const text: Check<string> = (v, at) => (typeof v === 'string' ? v : fail(at, 'a text'));
const number: Check<number> = (v, at) => (typeof v === 'number' && Number.isFinite(v) ? v : fail(at, 'a number'));
const flag: Check<boolean> = (v, at) => (typeof v === 'boolean' ? v : fail(at, 'true or false'));
const optional = <T>(check: Check<T>): Check<T | undefined> => (v, at) => (v === undefined ? undefined : check(v, at));
const nullable = <T>(check: Check<T>): Check<T | null> => (v, at) => (v === null ? null : check(v, at));
const list = <T>(check: Check<T>): Check<T[]> => (v, at) => (Array.isArray(v) ? v.map((item, i) => check(item, `${at}[${i}]`)) : fail(at, 'a list'));
/** Copies only the fields `shape` names, each checked; an absent optional field stays absent. */
const fields = <T>(shape: {[K in keyof T]-?: Check<T[K]>}): Check<T> => (v, at) => {
  const raw = object(v, at);
  const out: Record<string, unknown> = {};
  for (const [key, check] of Object.entries(shape) as [string, Check<unknown>][]) {
    const value = check(raw[key], `${at}.${key}`);
    if (value !== undefined) out[key] = value;
  }
  return out as T;
};
const record = <T>(check: Check<T>): Check<Record<string, T>> => (v, at) =>
  Object.fromEntries(Object.entries(object(v, at)).map(([key, value]) => [key, check(value, `${at}.${key}`)]));

const taskLink: Check<TaskLink> = fields<TaskLink>({
  remoteId: text,
  localId: text,
  fingerprint: text,
  origin: optional((v, at) => (v === 'service' ? 'service' : fail(at, '"service"'))),
  list: (v, at) => (v === undefined ? undefined : nullable(text)(v, at)),
  seen: optional(flag),
});
const syncLink: Check<SyncLink> = fields<SyncLink>({remoteId: text, localId: text, fingerprint: text});
const listLink: Check<ListLink> = fields<ListLink>({remoteId: text, localId: text, name: text});
const outboxEntry: Check<OutboxEntry> = fields<OutboxEntry>({
  uuid: text,
  command: fields({type: text, args: object, temp_id: optional(text)}),
  localId: optional(text),
  fingerprint: optional(text),
  remoteId: optional(text),
});
const calendarEvent: Check<CalendarEvent> = fields<CalendarEvent>({
  eventId: text,
  calendarId: text,
  title: text,
  content: text,
  start: number,
  end: number,
  allDay: flag,
  modified: optional(number),
});
const calendarState: Check<CalendarState> = fields<CalendarState>({
  lastSync: optional(number),
  sourceSync: optional(record(number)) as Check<Partial<Record<ProviderId, number>> | undefined>,
  baseline: list(calendarEvent),
});
const bridgeState: Check<BridgeState> = fields<BridgeState>({
  calendar: calendarState,
  links: list(taskLink),
  listLinks: optional(list(listLink)),
  firstLinked: record(number) as Check<Partial<Record<TwoWayModule, number>>>,
  deleted: optional(fields<DeletedRows>({remote: list(text), local: list(text)})),
  outbox: optional(list(outboxEntry)),
  digest: optional(fields({links: list(syncLink)})),
});

/** The state before any file: no link, so the first pass only pulls, as after a restart before #765. */
export const initialBridgeState = (): BridgeState => ({calendar: {baseline: []}, links: [], firstLinked: {}});

/**
 * The state file's codec, the shape plugin-files' durable store takes. `decode` throws on any
 * malformed field; version 1 is the first, so no older version exists yet.
 */
export const bridgeStateCodec = {
  version: SYNC_STATE_VERSION,
  empty: initialBridgeState,
  encode: (state: BridgeState): unknown => state,
  decode: (data: unknown): BridgeState => bridgeState(data, 'state'),
};
