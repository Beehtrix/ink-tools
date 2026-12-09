/**
 * The Developer Tools of every plugin's Settings (#766, owner 2026-12-09): a «Show Developer Tools»
 * switch at the end of About, as Leve's About ends with its debug switch, and while it is on a
 * «Developer Tools» section after About: Detailed Logs, Export Logs, the plugin's own test rows,
 * the Logs page (the run log newest first, in the one box for raw text) and «Turn Off Developer
 * Tools». plugin-files' `developerTools` fits `tools`; ui-kit imports no file module, so the plugin
 * passes it in, as `StorageGroup` takes its measure.
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {CodeBlock} from './CodeBlock';
import {ABOUT_TEXT, DEVELOPER_TEXT} from './controlsCopy';
import {ReportBugRow} from './ReportBugRow';
import {ActionRow, RowGroup, SwitchRow} from './SettingRows';
import type {SettingsSection, SettingsSubPage} from './SplitSettings';

export type DeveloperToolsState = {show: boolean; detailed: boolean};

type Failure = {ok: false; message: string};

/** What the section reads and calls: plugin-files' `DeveloperTools`. */
export type DeveloperToolsPort = {
  read: () => Promise<DeveloperToolsState>;
  save: (next: DeveloperToolsState) => Promise<{ok: true} | Failure>;
  /** The run log, newest first. */
  lines: () => string[];
  onLines: (listener: (lines: string[]) => void) => () => void;
  /** Answers the written file's path. */
  exportLogs: () => Promise<{ok: true; value: string} | Failure>;
};

export type DeveloperToolsProps = {
  /** The plugin's PluginConfig.json: its name and version fill «Report a Bug». */
  config: {name: string; versionName: string};
  tools: DeveloperToolsPort;
  /** The plugin's own test rows, the extension point: shown in their own group of the section. */
  rows?: React.ReactNode;
  /**
   * The plugin's own test pages, each a row of the section that opens it, before Logs, for options
   * too many to fit the section's one screen, such as Account Sync's Test Mode (#768).
   */
  pages?: SettingsSubPage[];
  /**
   * Whether the plugin's calls go through plugin-files' `logged`, whose answers Detailed Logs
   * widens; without it the switch would change nothing, so it does not show.
   */
  detailedLogs?: boolean;
  /** Turns the plugin's own test options off with the section, so none keeps acting unseen. */
  onTurnOff?: () => void;
  /** Told each failure the person sees only in short, so the plugin logs it under its own prefix. */
  log?: (line: string) => void;
};

/** The keys of the two sections, which tests and the renders open them by. */
export const ABOUT_KEY = 'about';
export const DEVELOPER_KEY = 'developer';
export const LOGS_KEY = 'logs';

/** The Logs page: the run log newest first, kept current while the page shows. */
function LogsPage({tools}: {tools: DeveloperToolsPort}): React.JSX.Element {
  const [lines, setLines] = useState(() => tools.lines());
  useEffect(() => tools.onLines(setLines), [tools]);
  return lines.length ? <CodeBlock lines={lines} label={DEVELOPER_TEXT.logsLabel} /> : <RowGroup note={DEVELOPER_TEXT.logsEmpty} />;
}

/**
 * The sections that end a plugin's Settings: About, and Developer Tools while its switch is on. Put
 * them last: `[...ownSections, ...useDeveloperTools({config, tools})]`.
 */
export function useDeveloperTools({config, tools, rows, pages = [], detailedLogs = false, onTurnOff, log = console.log}: DeveloperToolsProps): SettingsSection[] {
  const [state, setState] = useState<DeveloperToolsState | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  // The Logs row's count, kept current as lines come, as the Logs page is.
  const [count, setCount] = useState(() => tools.lines().length);
  useEffect(() => tools.onLines(lines => setCount(lines.length)), [tools]);
  const logRef = useRef(log);
  logRef.current = log;
  useEffect(() => {
    let live = true;
    const show = (read: DeveloperToolsState) => {
      if (live) {
        setState(read);
      }
    };
    tools.read().then(show, error => {
      logRef.current(`developer tools: not read: ${String(error)}`);
      show({show: false, detailed: false});
    });
    return () => {
      live = false;
    };
  }, [tools]);
  const change = useCallback(
    async (next: DeveloperToolsState) => {
      setState(next);
      const saved = await tools.save(next);
      setNotSaved(!saved.ok);
      if (!saved.ok) {
        logRef.current(`developer tools: ${saved.message}`);
      }
    },
    [tools],
  );
  // Hiding the section turns its options off too, from About's switch or its own row, so none
  // keeps acting unseen.
  const turnOff = () => {
    onTurnOff?.();
    setExported(null);
    change({show: false, detailed: false});
  };
  const exportLogs = async () => {
    const done = await tools.exportLogs();
    if (!done.ok) {
      logRef.current(`developer tools: export failed: ${done.message}`);
    }
    setExported(done.ok ? DEVELOPER_TEXT.exported(done.value) : DEVELOPER_TEXT.exportFailed);
  };
  const about: SettingsSection = {
    key: ABOUT_KEY,
    label: ABOUT_TEXT,
    icon: 'about',
    content: (
      <>
        <RowGroup>
          <ReportBugRow plugin={config.name} version={config.versionName} />
        </RowGroup>
        <RowGroup note={notSaved ? DEVELOPER_TEXT.notSaved : undefined}>
          <SwitchRow
            title={DEVELOPER_TEXT.show}
            subtitle={DEVELOPER_TEXT.showNote}
            value={state?.show ?? false}
            // Grey until the stored switch is read, so a press never saves over it.
            disabled={state === null}
            onChange={show => state && (show ? change({...state, show}) : turnOff())}
          />
        </RowGroup>
      </>
    ),
  };
  if (!state?.show) {
    return [about];
  }
  const developer: SettingsSection = {
    key: DEVELOPER_KEY,
    label: DEVELOPER_TEXT.section,
    icon: 'developer',
    returnTo: ABOUT_KEY,
    content: (
      <>
        <RowGroup>
          {detailedLogs && (
            <SwitchRow
              title={DEVELOPER_TEXT.detailed}
              subtitle={DEVELOPER_TEXT.detailedNote}
              value={state.detailed}
              onChange={detailed => change({...state, detailed})}
            />
          )}
          <ActionRow
            title={DEVELOPER_TEXT.export}
            subtitle={exported ?? DEVELOPER_TEXT.exportNote}
            action={{label: DEVELOPER_TEXT.exportAction, accessibilityLabel: DEVELOPER_TEXT.export, onPress: () => {
              exportLogs();
            }}}
          />
        </RowGroup>
        {rows !== undefined && rows !== null && rows !== false && <RowGroup>{rows}</RowGroup>}
      </>
    ),
    pages: [
      ...pages,
      {
        key: LOGS_KEY,
        label: DEVELOPER_TEXT.logs,
        value: count ? DEVELOPER_TEXT.lineCount(count) : DEVELOPER_TEXT.logsEmpty,
        content: <LogsPage tools={tools} />,
      },
    ],
    after: (
      <RowGroup>
        <ActionRow
          title={DEVELOPER_TEXT.turnOff}
          subtitle={DEVELOPER_TEXT.turnOffNote}
          action={{label: DEVELOPER_TEXT.turnOffAction, accessibilityLabel: DEVELOPER_TEXT.turnOff, onPress: turnOff}}
        />
      </RowGroup>
    ),
  };
  return [about, developer];
}
