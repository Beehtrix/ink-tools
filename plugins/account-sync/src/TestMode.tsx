/**
 * Account Sync's Test Mode page, opened from the Developer Tools (#768, owner 2026-12-09, which replaced D176 A of #423):
 * the Test Mode switch and, while it is on, each two-way module's «Send Tablet-Only Items», Fill Test
 * Project and Clear Test Project; then Forget Sync State and Last Sync in either mode. ui-kit's
 * `useDeveloperTools` shows them in its section; a test-only option never shows in the module pages
 * (#772). The banner says Test Mode is on over every page.
 */
import React, {useState} from 'react';
import {
  ActionRow,
  ConfirmedRow,
  ListRow,
  RowGroup,
  SwitchRow,
  type SettingsSubPage,
} from '@ink-tools/ui-kit';
import {
  TEST_FILL_TASKS,
  TEST_OBJECT_NAME,
  TODOIST_REQUESTS_PER_15_MINUTES,
} from '@ink-tools/sync-core';
import {
  setSendTabletOnly,
  setTestMode,
  TWO_WAY_MODULES,
  type BridgeSettings,
  type TwoWayModule,
} from '@ink-tools/sync-core/settings';
import {confirm} from '@ink-tools/sn-adapter/official';
import {copy, format, plural} from './copy';
import {tabletOnlyNotice} from './SettingsForm';
import {shownTime} from './statusText';
import type {Ask, ModuleRow} from './SettingsShell';
import type {LastPass, SyncRunner, TestProjectAction} from './sync';

const NAME = {name: TEST_OBJECT_NAME};
/** The Test Mode page's key, which tests and the renders open it by. */
export const TEST_MODE_KEY = 'test-mode';
const MS_PER_SECOND = 1000;

/**
 * Last Sync in one sentence: the mode it ran in and when, what it did, its time and its Todoist
 * requests. A pass with no module on synced nothing, so it reads as none.
 */
export function lastSyncLine(
  pass: LastPass | undefined,
  now: number = Date.now(),
): string {
  if (!pass || pass.runs.length === 0) {
    return copy['test.last.none'];
  }
  const sum = (count: (run: LastPass['runs'][number]) => number) =>
    String(pass.runs.reduce((total, run) => total + count(run), 0));
  return format('test.last.value', {
    mode: copy[pass.mode === 'test' ? 'test.last.test' : 'test.last.normal'],
    time: shownTime(Math.max(...pass.runs.map(run => run.at)), now),
    added: sum(run => run.counts.added),
    changed: sum(run => run.counts.changed),
    removed: sum(run => run.counts.removed),
    failed: sum(run => run.errors.length),
    seconds: (pass.ms / MS_PER_SECOND).toFixed(1),
    requests: String(pass.todoistRequests),
    limit: String(TODOIST_REQUESTS_PER_15_MINUTES),
  });
}

/** What a Fill, Clear or Forget said, under its own row until the next press. */
type Said = {row: TestProjectAction | 'forget'; line: string};

export type TestModeProps = {
  /** The saved settings; null while they load, when no row acts. */
  settings: BridgeSettings | null;
  /** Saves a change made to the settings as they are on disk, so no round's value is written over. */
  update: (
    change: (settings: BridgeSettings) => BridgeSettings,
  ) => Promise<void>;
  sync: Pick<SyncRunner, 'testProject' | 'forgetState'>;
  lastPass?: LastPass;
  /** Each module's row, for the tablet-only count its last run left. */
  modules: ModuleRow[];
  ask?: Ask;
  log: (line: string) => void;
};

/**
 * The page, a row of the Developer Tools with Test Mode's state as its value (its rows do not fit
 * the section's one screen on the turned Manta), the banner while Test Mode is on, and what «Turn Off Developer Tools» also turns off. */
export function useTestMode({
  settings,
  update,
  sync,
  lastPass,
  modules,
  ask = confirm,
  log,
}: TestModeProps): {
  page: SettingsSubPage;
  banner?: string;
  turnOff: () => void;
} {
  const [said, setSaid] = useState<Said | null>(null);
  // The row whose work waits for a sync or runs: it says so, and no second press queues more (#768).
  const [busy, setBusy] = useState<Said['row'] | null>(null);
  const on = settings?.testMode === true;
  const mode = {mode: copy[on ? 'test.in.test' : 'test.in.normal']};
  const turn = (next: boolean) => {
    setSaid(null);
    update(s => setTestMode(s, next));
  };
  const act = async (row: Said['row'], work: () => Promise<string>) => {
    if (busy) {
      return;
    }
    setSaid(null);
    setBusy(row);
    try {
      setSaid({row, line: await work()});
    } catch (e) {
      log(`[Bridge] test mode: ${row}: ${(e as Error).message}`);
      setSaid({
        row,
        line: format('test.failed', {
          action: copy[`test.${row}`],
          reason: (e as Error).message,
        }),
      });
    } finally {
      setBusy(null);
    }
  };
  const project = (action: TestProjectAction) =>
    act(action, async () => {
      const result = await sync.testProject(action);
      const tasks = plural('item.task', result.done);
      return result.errors.length
        ? format(`test.${action}.partial`, {
            tasks,
            failed: String(result.errors.length),
          })
        : format(`test.${action}.done`, {tasks});
    });
  const note = (row: Said['row'], about: string) =>
    busy === row ? copy['test.running'] : said?.row === row ? said.line : about;
  // An array, not a fragment: RowGroup draws its line between the children it is given (#275).
  const rows = [
    <SwitchRow
      key="test-mode"
      title={copy['test.mode']}
      subtitle={format(on ? 'test.mode.aboutOn' : 'test.mode.about', NAME)}
      value={on}
      disabled={!settings}
      onChange={turn}
    />,
    ...(on && settings
      ? TWO_WAY_MODULES.map((module: TwoWayModule) => (
          <SwitchRow
            key={`send-${module}`}
            title={copy[`test.send.${module}`]}
            subtitle={
              settings.modules[module]
                ? tabletOnlyNotice(
                    module,
                    settings,
                    modules.find(row => row.id === module),
                  )
                : format('test.send.off', {
                    switch: format('module.switch', {
                      module: copy[`module.${module}`],
                    }),
                  })
            }
            value={settings.sendTabletOnly[module]}
            disabled={!settings.modules[module]}
            onChange={next => update(s => setSendTabletOnly(s, module, next))}
          />
        ))
      : []),
    on && (
      <ActionRow
        key="fill"
        title={copy['test.fill']}
        subtitle={note(
          'fill',
          format('test.fill.about', {
            ...NAME,
            tasks: plural('item.task', TEST_FILL_TASKS),
          }),
        )}
        action={{
          label: copy['test.fill.button'],
          accessibilityLabel: copy['test.fill'],
          disabled: busy !== null,
          onPress: () => project('fill'),
        }}
      />
    ),
    on && (
      <ConfirmedRow
        key="clear"
        title={copy['test.clear']}
        subtitle={note('clear', format('test.clear.about', NAME))}
        label={copy['test.clear.button']}
        accessibilityLabel={copy['test.clear']}
        question={format('test.clear.confirm', NAME)}
        yes={copy['test.clear.yes']}
        disabled={busy !== null}
        onConfirm={() => project('clear')}
        onAskFailed={detail =>
          log(`[Bridge] test mode: the question did not show: ${detail}`)
        }
        ask={ask}
      />
    ),
    <ConfirmedRow
      key="forget"
      title={copy['test.forget']}
      subtitle={note('forget', format('test.forget.about', mode))}
      label={copy['test.forget.button']}
      accessibilityLabel={copy['test.forget']}
      question={format('test.forget.confirm', mode)}
      yes={copy['test.forget.yes']}
      disabled={busy !== null}
      onConfirm={() =>
        act('forget', async () => {
          await sync.forgetState();
          return copy['test.forget.done'];
        })
      }
      onAskFailed={detail =>
        log(`[Bridge] test mode: the question did not show: ${detail}`)
      }
      ask={ask}
    />,
    <ListRow
      key="last"
      title={copy['test.last']}
      subtitle={lastSyncLine(lastPass)}
    />,
  ].filter(Boolean);
  return {
    page: {
      key: TEST_MODE_KEY,
      label: copy['test.mode'],
      value: copy[on ? 'test.page.on' : 'test.page.off'],
      content: <RowGroup>{rows}</RowGroup>,
    },
    banner: on ? format('test.banner', NAME) : undefined,
    // Hiding the Developer Tools turns Test Mode off too, so it never keeps acting unseen (#766).
    turnOff: () => {
      if (on) {
        turn(false);
      }
    },
  };
}
