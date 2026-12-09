/**
 * The field-by-field merge every two-way module shares (#769, first in To-Do by #680). Each field of
 * a synced item comes from the side that changed it since the last pass; a field changed on both
 * sides to different values takes the newer side's value and is a conflict, whose older value the
 * log keeps; a field both sides changed to the same value needs no write.
 *
 * Generic: a module names its fields (`MergeField`), the keys each one reads and writes together and
 * how the log shows its value; the base is what both sides held after the last pass, kept in the
 * sync state (#765).
 */

/** The tablet's side or the service's. */
export type Side = 'local' | 'remote';

/** One field of a module's item, as the merge compares and copies it. */
export interface MergeField<T> {
  /** The field's name in the log, such as «title» or «date». */
  name: string;
  /** The keys the field reads and writes together, such as an event's start, end and all-day flag. */
  keys: readonly (keyof T)[];
  /** The field's value as the log shows it. */
  show(item: T): string;
}

/** A field changed on both sides to different values. */
export interface FieldConflict {
  field: string;
  /** The side whose value the field kept: the newer one. */
  kept: Side;
  /** The older value, as the field's `show` writes it. */
  lost: string;
}

/** Which side a field takes, and whether both sides changed it to different values. */
export interface FieldChoice {
  from: Side;
  conflict: boolean;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * One field's merge. `base` is the value both sides held after the last pass, absent when the pass
 * does not know it: the field then counts as changed on both sides, so the newer side wins. Equal
 * values, changed or not, take the remote side: there is nothing to send.
 */
export function mergeValue<V>(local: V, remote: V, localNewer: boolean, base?: {value: V}): FieldChoice {
  if (same(local, remote)) return {from: 'remote', conflict: false};
  const localChanged = !base || !same(local, base.value);
  const remoteChanged = !base || !same(remote, base.value);
  if (!localChanged) return {from: 'remote', conflict: false};
  if (!remoteChanged) return {from: 'local', conflict: false};
  return {from: localNewer ? 'local' : 'remote', conflict: true};
}

export interface FieldMerge<T> {
  /** The remote item with each field the merge took from the local side. */
  merged: T;
  conflicts: FieldConflict[];
}

/** Every field of `fields` merged by `mergeValue`; `base` is undefined when the last pass's item is not known. */
export function mergeFields<T extends object>(
  fields: readonly MergeField<T>[],
  local: T,
  remote: T,
  localNewer: boolean,
  base: T | undefined,
): FieldMerge<T> {
  const merged = {...remote};
  const conflicts: FieldConflict[] = [];
  for (const field of fields) {
    const read = (item: T) => field.keys.map(key => item[key]);
    const choice = mergeValue(read(local), read(remote), localNewer, base && {value: read(base)});
    if (choice.from === 'local') for (const key of field.keys) merged[key] = local[key];
    if (choice.conflict) conflicts.push({field: field.name, kept: choice.from, lost: field.show(choice.from === 'local' ? remote : local)});
  }
  return {merged, conflicts};
}

/**
 * The log line of a conflict (#87): the field, the item, which side's value was kept and the older
 * one. `sides` names each side in the module's words, such as «the tablet's» and «the service's».
 */
export function conflictLine(conflict: FieldConflict, item: string, sides: Record<Side, string>): string {
  const other: Side = conflict.kept === 'local' ? 'remote' : 'local';
  return `Changed on both sides: kept ${sides[conflict.kept]} ${conflict.field} of ${JSON.stringify(item)}; ${sides[other]} was ${conflict.lost}`;
}
