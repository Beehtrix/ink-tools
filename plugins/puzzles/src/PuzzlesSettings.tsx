/**
 * Puzzles' Settings (#726), opened by «Settings» in the game list's title bar: ui-kit's two panes,
 * with My Languages, the list every Ink Tools tool follows, which the word games read, About and,
 * behind its switch, the Developer Tools (#766). The view owns Back and the ×; Back on the list
 * returns to the game list.
 */
import React, {useState} from 'react';
import {
  myLanguagesCheck,
  SplitSettings,
  useDeveloperTools,
  useMyLanguagesSection,
  type DeveloperToolsPort,
  type MyLanguagesDeps,
} from '@ink-tools/ui-kit';
import {languageNames, probeSharedFolder, requestPermission} from '@ink-tools/sn-adapter/official';
import {myLanguagesStore} from '@ink-tools/ink-core/languages';
import plugin from '../PluginConfig.json';
import {copy} from './copy';
import {DEVELOPER_TOOLS} from './developerTools';
import {deviceTextFiles} from './play/kept';
import {puzzlesLog} from './play/pages';

/** sn-adapter's language facts module, as `PuzzlesPackage.java` registers it (#500). */
export const LANGUAGES_MODULE = 'PuzzlesLanguages';

/**
 * The tablet's own name of each language (#500); on a failure, logged, ink-core's table names
 * them, so the screen still lists every language.
 */
export function platformLanguageNames(
  tags: readonly string[],
  modules?: Record<string, unknown>,
  log: (line: string) => void = line => console.log(line),
): Readonly<Record<string, string>> {
  const names = languageNames(LANGUAGES_MODULE, tags, modules);
  if (names.ok) {
    return names.value;
  }
  log(`Puzzles: language names: ${names.message}`);
  return {};
}

/** The tablet's My Languages file, through the page file module, and the shared folder's probe. */
export const deviceMyLanguages = (): MyLanguagesDeps => ({
  ...myLanguagesStore(deviceTextFiles(), tags => platformLanguageNames(tags)),
  check: myLanguagesCheck(probeSharedFolder, permission => requestPermission(permission)),
});

export type PuzzlesSettingsProps = {
  /** Back to the game list. */
  onBack: () => void;
  /** Closes the plugin view. */
  onClose: () => void;
  /** The My Languages file and check; tests and renders pass fakes. */
  myLanguages?: MyLanguagesDeps;
  /** The Developer Tools' store, log and export (#766); tests and renders pass ui-kit's in-memory one. */
  developer?: DeveloperToolsPort;
};

export function PuzzlesSettings({onBack, onClose, myLanguages, developer = DEVELOPER_TOOLS}: PuzzlesSettingsProps): React.JSX.Element {
  const [deps] = useState<MyLanguagesDeps>(() => myLanguages ?? deviceMyLanguages());
  const languages = useMyLanguagesSection(deps);
  const developerSections = useDeveloperTools({config: plugin, tools: developer, log: puzzlesLog});
  return <SplitSettings title={copy.title} sections={[languages, ...developerSections]} onClose={onClose} onBack={onBack} />;
}
