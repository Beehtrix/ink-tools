/** Provider-agnostic two-way task sync. Pure apart from the injected provider and device store. */

/** What the sync compares and copies. Anything else (priority, labels) is left to each side. */
export interface TaskContent {
  title: string;
  detail: string;
  /** Due time in epoch milliseconds, or null. */
  due: number | null;
  completed: boolean;
}

/**
 * The service's list a task belongs to (a Todoist project), so the tablet files it in a To-Do list of
 * the same name (#212). `inbox` marks the service's own unfiled list.
 */
export interface TaskList {
  name: string;
  inbox: boolean;
}

export interface RemoteTask extends TaskContent {
  remoteId: string;
  /** Absent when the service does not say; the tablet then files it as an Inbox task. */
  list?: TaskList;
  /** Epoch ms of the last change on the service; 0 when the service does not say. */
  modified: number;
}

export interface DeviceTask extends TaskContent {
  localId: string;
  /** Epoch ms of the last change on the tablet. */
  modified: number;
  /** The tablet's soft-delete flag. A deleted task is propagated, never re-created. */
  deleted: boolean;
}

/** The seam to a task service. Todoist is one implementation; another service replaces it. */
export interface TaskProvider {
  /** Every open task. Completed tasks are fetched one by one with `get`. */
  list(): Promise<RemoteTask[]>;
  /** One task by id, completed or not; null when it no longer exists. */
  get(remoteId: string): Promise<RemoteTask | null>;
  create(content: TaskContent): Promise<RemoteTask>;
  /**
   * Writes the content; null when the task no longer exists on the service. A service may still
   * list a task it already answers 404 for: Todoist did for about 20 minutes after its project was
   * deleted (device round 6, #370).
   */
  update(remoteId: string, content: TaskContent): Promise<RemoteTask | null>;
  remove(remoteId: string): Promise<void>;
}

/** The seam to the tablet's To-Do (sn-adapter implements it over the content provider). */
/** What a store's `repair` answers (#212). */
export interface TaskRepair {
  /** The new local id of each given link whose tablet row now reads as another id. */
  moved: Record<string, string>;
  /** Unlinked service tasks whose tablet row the store found by its own marks on the row. */
  found: {remoteId: string; localId: string}[];
}

export interface DeviceTaskStore {
  list(): Promise<DeviceTask[]>;
  /**
   * `list` is the service list the task comes from; the store files it there (#212). `remoteId` is
   * the service task's id, which the store may mark on the row so `repair` finds it again.
   */
  create(content: TaskContent, list?: TaskList, remoteId?: string): Promise<DeviceTask>;
  /**
   * Bring the rows this tool wrote to the shape the tablet app shows, and find the service task
   * behind each of them, before the pass reads the tablet (#212). The links live in memory, so a
   * pass after a restart starts with none: without this, every pulled task would be pulled again.
   */
  repair?(remotes: RemoteTask[], links: TaskLink[]): Promise<TaskRepair>;
  update(localId: string, content: TaskContent): Promise<DeviceTask>;
  /** Soft delete. */
  remove(localId: string): Promise<void>;
  /**
   * True when this tool created the task from the service, read from the row itself, so the proof
   * survives a restart, when the links in memory are gone (#423). Absent, only a link proves it.
   */
  fromService?(task: DeviceTask): boolean;
}

/** One synced pair. `fingerprint` is the content both sides held after the last sync. */
export interface TaskLink {
  remoteId: string;
  localId: string;
  fingerprint: string;
  /** `service` when Bridge created the tablet task from the service; only those are removed at cleanup (#89). */
  origin?: 'service';
}

export function content(t: TaskContent): TaskContent {
  return {title: t.title, detail: t.detail, due: t.due, completed: t.completed};
}

export function fingerprint(t: TaskContent): string {
  return JSON.stringify([t.title, t.detail, t.due, t.completed]);
}

/**
 * Which tablet-only items a pass may send to the account (owner assumption, see docs/decisions.md):
 * none on the module's first pass, only those changed after the first link (`firstLinked`), or all
 * when the module's «Send tablet-only items» switch is on. shortcut: the tablet keeps no creation
 * time, so «created after the first link» is read as «changed after it»; switch to a creation time
 * if the provider ever exposes one.
 */
export interface TabletOnlyPolicy {
  /** Epoch ms of the module's first pass; absent before it, so the first pass only pulls. */
  firstLinked?: number;
  sendTabletOnly: boolean;
}

export const PULL_ONLY: TabletOnlyPolicy = {sendTabletOnly: false};

export function maySend(modified: number | undefined, policy: TabletOnlyPolicy): boolean {
  if (policy.sendTabletOnly) return true;
  return policy.firstLinked !== undefined && modified !== undefined && modified > policy.firstLinked;
}

export interface SyncResult {
  links: TaskLink[];
  /** Tablet-only tasks the policy kept on the tablet this pass. */
  keptLocal: number;
  counts: {createdLocal: number; createdRemote: number; updatedLocal: number; updatedRemote: number; removedLocal: number; removedRemote: number};
  /** Per-task failures; one bad task never stops the others. */
  errors: string[];
  /** A task changed on both sides: which version was kept and the losing one's title (#87). */
  warnings: string[];
}

/**
 * Run one sync pass. Rules:
 * - a service task missing on the tablet is created there; a tablet task missing on the service is
 *   created there only when `policy` allows it (`maySend`), so a first pass never floods the account;
 * - a linked task is merged field by field: each field from the side that changed it; the same field
 *   changed on both sides takes the later `modified`, a tie the service's (#680);
 * - deleted (soft-delete flag on the tablet, gone on the service) removes it from the other, even
 *   when the other side changed it, with a warning naming the task (#680); a tablet
 *   row that is merely absent from the list is an error and removes nothing.
 */
export async function syncTasks(
  provider: TaskProvider,
  store: DeviceTaskStore,
  given: TaskLink[],
  policy: TabletOnlyPolicy = PULL_ONLY,
): Promise<SyncResult> {
  let previous = given;
  const result: SyncResult = {
    links: [],
    keptLocal: 0,
    counts: {createdLocal: 0, createdRemote: 0, updatedLocal: 0, updatedRemote: 0, removedLocal: 0, removedRemote: 0},
    errors: [],
    warnings: [],
  };
  const remoteList = await provider.list();
  const remotes = new Map(remoteList.map(t => [t.remoteId, t]));
  let found: TaskRepair['found'] = [];
  if (store.repair) {
    // A failed repair stops the pass: going on would pull again every task it had to find (#212).
    let repaired: TaskRepair;
    try {
      repaired = await store.repair(remoteList, previous);
    } catch (e) {
      throw new Error(`repair tablet rows: ${(e as Error).message}`);
    }
    previous = previous.map(l => (repaired.moved[l.localId] ? {...l, localId: repaired.moved[l.localId]} : l));
    found = repaired.found;
  }
  // Two rows may share one id, such as a deleted copy beside the task pulled again after
  // «Remove what Account Sync wrote»: the live one stands for the task, so a deleted copy is never
  // read as the person's delete and sent to the service (#423).
  const devices = new Map<string, DeviceTask>();
  for (const t of await store.list()) {
    const seen = devices.get(t.localId);
    if (!seen || (seen.deleted && !t.deleted)) devices.set(t.localId, t);
  }
  // A found pair starts from the tablet's content: a service change since then is copied to the
  // tablet, and nothing is sent to the service for a task it already holds.
  const taken = new Set([...previous.map(l => l.remoteId), ...previous.map(l => l.localId)]);
  for (const f of found) {
    const d = devices.get(f.localId);
    if (!d || taken.has(f.remoteId) || taken.has(f.localId)) continue;
    taken.add(f.remoteId).add(f.localId);
    previous = [...previous, {remoteId: f.remoteId, localId: f.localId, fingerprint: fingerprint(d), origin: 'service'}];
  }
  const linkedRemote = new Set(previous.map(l => l.remoteId));
  const linkedLocal = new Set(previous.map(l => l.localId));

  for (const link of previous) {
    try {
      const next = await syncLinked(provider, store, link, remotes, devices, result);
      if (next) result.links.push(next);
    } catch (e) {
      result.links.push(link); // keep the pair so the next pass retries it
      result.errors.push(`${link.remoteId}/${link.localId}: ${(e as Error).message}`);
    }
  }

  for (const r of remotes.values()) {
    if (linkedRemote.has(r.remoteId) || r.completed) continue; // a finished task is not worth importing
    try {
      const d = await store.create(content(r), r.list, r.remoteId);
      result.counts.createdLocal++;
      result.links.push({remoteId: r.remoteId, localId: d.localId, fingerprint: fingerprint(r), origin: 'service'});
    } catch (e) {
      result.errors.push(`create on device ${r.remoteId}: ${(e as Error).message}`);
    }
  }
  for (const d of devices.values()) {
    if (linkedLocal.has(d.localId) || d.deleted || d.completed) continue;
    if (!maySend(d.modified, policy)) {
      result.keptLocal++;
      continue;
    }
    try {
      const r = await provider.create(content(d));
      result.counts.createdRemote++;
      result.links.push({remoteId: r.remoteId, localId: d.localId, fingerprint: fingerprint(d)});
    } catch (e) {
      result.errors.push(`create on service ${d.localId}: ${(e as Error).message}`);
    }
  }
  return result;
}

async function syncLinked(
  provider: TaskProvider,
  store: DeviceTaskStore,
  link: TaskLink,
  remotes: Map<string, RemoteTask>,
  devices: Map<string, DeviceTask>,
  result: SyncResult,
): Promise<TaskLink | null> {
  const device = devices.get(link.localId);
  // A finished task, unchanged on the tablet since the last pass, needs no request: the link is
  // dropped, so history never costs one `get` per pass (#92). A task reopened on the service
  // later is listed as an open task and imported as a new one.
  if (device && !device.deleted && device.completed && fingerprint(device) === link.fingerprint && !remotes.has(link.remoteId)) {
    return null;
  }
  // An open task absent from the list is either completed or deleted; `get` tells which.
  const remote = remotes.get(link.remoteId) ?? (await provider.get(link.remoteId));

  // A row missing from the list is not a delete: only the soft-delete flag is. An empty or failed
  // read must never remove real service tasks, so fail closed and keep the link (#69).
  if (!device) throw new Error('device row missing from the list; nothing removed, link kept');
  // A delete wins over a change on the other side, and the warning names the task (#680).
  if (device.deleted) {
    if (remote) {
      if (fingerprint(remote) !== link.fingerprint) result.warnings.push(`Deleted on the tablet though changed on the service: "${remote.title}"`);
      await provider.remove(link.remoteId);
      result.counts.removedRemote++;
    }
    return null;
  }
  if (!remote) {
    if (fingerprint(device) !== link.fingerprint) result.warnings.push(`Deleted on the service though changed on the tablet: "${device.title}"`);
    await store.remove(link.localId);
    result.counts.removedLocal++;
    return null;
  }

  // Field by field (#680): each field comes from the side that changed it; a field changed on both
  // sides to different values takes the later `modified`, a tie the service's.
  const base = baseFields(link.fingerprint);
  const tabletWins = device.modified > remote.modified;
  const merged = {...content(remote)} as TaskContent;
  for (const [i, field] of FIELDS.entries()) {
    const deviceChanged = !same(device[field], base[i]);
    const remoteChanged = !same(remote[field], base[i]);
    if (!deviceChanged) continue;
    if (remoteChanged && !same(device[field], remote[field])) {
      const [kept, other, lost] = tabletWins ? ["the tablet's", "the service's", remote] : ["the service's", "the tablet's", device];
      result.warnings.push(
        field === 'title'
          ? `Changed on both sides: kept ${kept} title; ${other} was "${lost.title}"`
          : `Changed on both sides: kept ${kept} ${FIELD_NAMES[field]} of "${remote.title}"`,
      );
      if (!tabletWins) continue;
    }
    (merged as unknown as Record<string, unknown>)[field] = device[field];
  }

  if (fingerprint(merged) !== fingerprint(remote)) {
    const updated = await provider.update(link.remoteId, merged);
    if (!updated) {
      // Gone on the service, though its list still showed it: the same rule as a task gone from
      // the list, the tablet row is removed (#370).
      await store.remove(link.localId);
      result.counts.removedLocal++;
      return null;
    }
    result.counts.updatedRemote++;
    // The service's own view differs from the tablet's, such as a field the service changed or a
    // title whose marks the tablet changed: the tablet takes it on the same pass, as the marks are
    // never the tablet's to edit (#680).
    if (fingerprint(updated) !== fingerprint(device)) {
      await store.update(link.localId, content(updated));
      result.counts.updatedLocal++;
    }
    return {...link, fingerprint: fingerprint(updated)};
  }
  if (fingerprint(remote) !== fingerprint(device)) {
    await store.update(link.localId, content(remote));
    result.counts.updatedLocal++;
    return {...link, fingerprint: fingerprint(remote)};
  }
  return fingerprint(remote) === link.fingerprint ? link : {...link, fingerprint: fingerprint(remote)};
}

const FIELDS = ['title', 'detail', 'due', 'completed'] as const;
const FIELD_NAMES: Record<(typeof FIELDS)[number], string> = {title: 'title', detail: 'notes', due: 'date', completed: 'done state'};
/** Equal to no field value, as its JSON `{}` is none of a string, a number, a boolean or null. */
const UNKNOWN = {};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The fields both sides held at the last pass, read from the link's fingerprint, so a link stored
 * before the field merge keeps working (#680). An unreadable one reads as no field known, so every
 * field counts as changed on both sides and the later change wins, the rule before the merge.
 */
function baseFields(fp: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(fp);
    if (Array.isArray(parsed) && parsed.length === FIELDS.length) return parsed;
  } catch {
    // fall through
  }
  return FIELDS.map(() => UNKNOWN);
}
