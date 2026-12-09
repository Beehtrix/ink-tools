/**
 * What each module's row says while Settings is open (#774): the line that replaces its last-run
 * status, and the running pass's count. Settings has no footer any more, so every line goes to the
 * row of the module it is about, and a line about no one module, such as a pass that did not start
 * or a save that failed, goes to every module it blocks: each module that is on, or the first one
 * when none is. A passing result is a toast (#775), never a line here.
 */
import {MODULE_PROVIDERS, MODULES} from '@ink-tools/sync-core/settings';
import {copy, format} from './copy';
import type {BridgeSettings, ModuleId, ProviderId} from '@ink-tools/sync-core/settings';

/** A module row's live state: a line over its last-run status, and the count of a running pass. */
export type ModuleLive = {line?: string; progress?: {done: number; total?: number}};

export type LiveInput = {
  /** Which modules are on. */
  on: Record<ModuleId, boolean>;
  /** The running pass's or removal's step and its module (`progressOf`). */
  progress?: {module: ModuleId; label: string; done: number; total?: number};
  /** A removal and its module: one waiting behind another module's pass is said in its own row too. */
  removal?: {state: 'waiting' | 'running'; module: ModuleId};
  /** The last pass's error line and its module (`lastErrorLine`). */
  lastError?: {module: ModuleId; line: string};
  /** A failure about one module, such as a removal that did not finish. */
  moduleLines?: {module: ModuleId; line: string}[];
  /** A failure about one provider, such as a sign-in drop that did not read: its modules' rows say it. */
  providerLines?: {provider: ProviderId; line: string}[];
  /** Failures about no one module: the pass did not start, a save failed. */
  blocking?: string[];
};

/**
 * The modules a settings change touched (#774): each whose switch, or one of whose providers'
 * switches, differs, so a change that failed to save is said in those rows, even on a module just
 * turned off. Empty for a change of no module's switch, such as the title marks.
 */
export function changedModules(before: BridgeSettings, next: BridgeSettings): ModuleId[] {
  return MODULES.filter(
    module =>
      before.modules[module] !== next.modules[module] ||
      MODULE_PROVIDERS[module].some(provider => before.providers[provider] !== next.providers[provider]),
  );
}

/** Each module's live state, by id; a module with nothing to say is absent. */
export function moduleLive({on, progress, removal, lastError, moduleLines = [], providerLines = [], blocking = []}: LiveInput): Partial<Record<ModuleId, ModuleLive>> {
  const lines: Partial<Record<ModuleId, string[]>> = {};
  const add = (module: ModuleId, line: string) => {
    lines[module] = [...(lines[module] ?? []), line];
  };
  const blocked = MODULES.filter(module => on[module]);
  for (const line of blocking) {
    (blocked.length ? blocked : MODULES.slice(0, 1)).forEach(module => add(module, line));
  }
  moduleLines.forEach(({module, line}) => add(module, line));
  if (removal?.state === 'waiting' && progress && progress.module !== removal.module) {
    add(removal.module, format('remove.waitingAlone', {app: copy[`app.${removal.module}`]}));
  }
  for (const {provider, line} of providerLines) {
    MODULES.filter(module => MODULE_PROVIDERS[module].includes(provider)).forEach(module => add(module, line));
  }
  if (lastError) {
    add(lastError.module, lastError.line);
  }
  const live: Partial<Record<ModuleId, ModuleLive>> = {};
  for (const module of MODULES) {
    const running = progress?.module === module ? progress : undefined;
    // A running step is the module's state now; else its first failure, the most urgent one.
    const line = running?.label ?? lines[module]?.[0];
    if (line !== undefined) {
      live[module] = running ? {line, progress: {done: running.done, total: running.total}} : {line};
    }
  }
  return live;
}
