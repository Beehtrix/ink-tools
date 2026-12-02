/**
 * «Report a bug» on every plugin's Settings (#659): one row whose «Open» opens this repository's bug
 * form, prefilled with the plugin's name and version through the shared form's field ids
 * (`.github/ISSUE_TEMPLATE/bug_report.yml`, martonpaulo/workbench#2406). It fills only what the
 * plugin knows and no personal data; the person reviews the form before sending. When the tablet
 * cannot open the page, the row shows the address to type on another device instead.
 */
import React, {useState} from 'react';
import {Linking} from 'react-native';
import {ActionRow, RowGroup} from './SettingRows';

/** The repository whose bug form the row opens. */
export const REPORT_REPOSITORY = 'martonpaulo/ink-tools';
/** The address to type when the page does not open: the repository's new-issue page. */
export const REPORT_SHORT_URL = `github.com/${REPORT_REPOSITORY}/issues/new`;

export const REPORT_TEXT = {
  title: 'Report a bug',
  subtitle: 'Opens the bug form on GitHub, with this plugin and its version filled in.',
  open: 'Open',
  failed: (address: string) => `The page did not open. Type ${address} on a phone or a computer.`,
} as const;

/**
 * The prefilled form's address: the `bug_report.yml` template, the title `<plugin>: ` and the
 * `version` field, each value URL-encoded into the field of its id.
 */
export function reportBugUrl(plugin: string, version: string): string {
  const query = [
    ['template', 'bug_report.yml'],
    ['title', `${plugin}: `],
    ['version', version],
  ]
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `https://github.com/${REPORT_REPOSITORY}/issues/new?${query}`;
}

export type ReportBugRowProps = {
  /** The plugin's name as Settings › Apps › Plugins shows it. */
  plugin: string;
  /** The plugin's version, its PluginConfig.json `versionName`. */
  version: string;
  /** Opens an address; React Native's `Linking.openURL` unless a test passes its own. */
  open?: (url: string) => Promise<unknown>;
};

export function ReportBugRow({plugin, version, open = url => Linking.openURL(url)}: ReportBugRowProps): React.JSX.Element {
  const [failed, setFailed] = useState(false);
  const press = () => {
    open(reportBugUrl(plugin, version)).then(
      () => setFailed(false),
      () => setFailed(true),
    );
  };
  return (
    <ActionRow
      title={REPORT_TEXT.title}
      subtitle={failed ? REPORT_TEXT.failed(REPORT_SHORT_URL) : REPORT_TEXT.subtitle}
      action={{label: REPORT_TEXT.open, onPress: press, accessibilityLabel: REPORT_TEXT.title}}
    />
  );
}

/** The row in its own group, as the last group of a plugin's Settings: `config` is its PluginConfig.json. */
export function ReportBugGroup({config}: {config: {name: string; versionName: string}}): React.JSX.Element {
  return (
    <RowGroup>
      <ReportBugRow plugin={config.name} version={config.versionName} />
    </RowGroup>
  );
}
