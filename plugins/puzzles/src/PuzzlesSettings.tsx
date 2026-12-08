/**
 * Puzzles' Settings (#726), opened by «Settings» in the game list's title bar: ui-kit's two panes,
 * with My Languages, the list every Ink Tools tool follows, which the word games read, and About.
 * The view owns Back and the ×; Back on the list returns to the game list.
 */
import React, {useState} from 'react';
import {
  myLanguagesCheck,
  ReportBugGroup,
  SplitSettings,
  useMyLanguagesSection,
  type MyLanguagesDeps,
} from '@ink-tools/ui-kit';
import {languageNames, probeSharedFolder, requestPermission} from '@ink-tools/sn-adapter/official';
import {myLanguagesStore} from '@ink-tools/ink-core/languages';
import plugin from '../PluginConfig.json';
import {copy} from './copy';
import {deviceTextFiles} from './play/kept';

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
};

export function PuzzlesSettings({onBack, onClose, myLanguages}: PuzzlesSettingsProps): React.JSX.Element {
  const [deps] = useState<MyLanguagesDeps>(() => myLanguages ?? deviceMyLanguages());
  const languages = useMyLanguagesSection(deps);
  return (
    <SplitSettings
      title={copy.title}
      sections={[languages, {key: 'about', label: copy['settings.about'], content: <ReportBugGroup config={plugin} />}]}
      onClose={onClose}
      onBack={onBack}
    />
  );
}
