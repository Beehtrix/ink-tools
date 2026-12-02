/**
 * Bridge's Settings view: the title bar and the states a Settings screen needs, with every size and
 * colour from the shared ui-kit (#93): loading, with the module switches at their defaults (#528), an error with a retry, and the modules, which `SettingsForm` draws as one group each (#411). The title bar carries ui-kit's ×,
 * since Back never reaches the view on the Manta (#204, #266, #274), and the screen's one action,
 * «Sync now», at its trailing edge, as the native title bar puts a screen's action (#411). A
 * settings read that failed is ui-kit's Error state with its reason and Retry, and «Connect» opens
 * the provider's form, typed on the tablet (#487), or, for a provider that cannot connect on the
 * tablet yet, the Needs state that says why (#256); each keeps the ×.
 */
import React, {useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {ErrorView, metrics, Needs, ProgressSlot, shared, TitleBar} from '@ink-tools/ui-kit';
import type {Problem} from '@ink-tools/ui-kit';
import type {Result} from '@ink-tools/sn-adapter/official';
import type {ModuleStatus, SignIn} from '@ink-tools/sync-core';
import type {SecretProvider} from '@ink-tools/sync-core/secrets';
import {copy, format} from './copy';
import {ConnectForm} from './ConnectForm';
import {SIGN_IN_FORMS} from './signInForms';

export type ModuleRow = {
  id: string;
  name: string;
  /** Off, blocked by the device probe with its reasons (#67), waiting, or its last run (#88). */
  status: ModuleStatus;
  /** Removes the rows Bridge wrote for this module; offered only while the module is off (#89). */
  onRemoveWritten?: () => void;
  /** The sign-in of each provider of the module that needs a secret (#90). */
  signIns?: ProviderSignIn[];
};

export type ProviderSignIn = {
  /** The provider's id, the name of its secret file. */
  id: SecretProvider;
  name: string;
  signIn: SignIn;
  onSignOut: () => void;
  /** Saves the sign-in typed in its «Connect» form (#487); throws with the reason when it fails. */
  onConnect?: (secret: string) => Promise<void>;
};

/**
 * «Sync now» (#40): «Syncing…» while a pass runs, with its step and count (#675), why the last pass
 * did not start, and the last error until a pass ends with none.
 */
export type SyncControl = {
  running: boolean;
  onSyncNow: () => void;
  problem?: string;
  /** The step a running pass shows, in words, with its count. */
  progress?: {label: string; step: string; done: number; total?: number};
  /**
   * «Remove what Account Sync wrote» running: the title bar says «Removing…» (#685). A removal that
   * waits behind a pass says so in `progress`.
   */
  removal?: 'running';
  /**
   * The last pass's error in one sentence with its time (`lastErrorLine`): a status line beside a
   * usable screen, as `problem` is, never the Error state.
   */
  lastProblem?: string;
};

export type ShellState =
  | {kind: 'loading'}
  | {kind: 'error'; reason: string; onRetry: () => void}
  /** `notice`: a problem that leaves the screen usable, such as a save that failed (#40). */
  | {kind: 'ready'; notice?: string; sync?: SyncControl};

/**
 * Asks a destructive question: true for the action, false for Cancel; a failure when the dialog
 * could not be shown. sn-adapter's `confirm`, the host's dialog, unless a test passes its own (#296).
 */
export type Ask = (
  question: string,
  action: string,
  cancel: string,
) => Promise<Result<boolean>>;

/** The provider whose «Connect» was pressed, set by the form; its Needs state shows until its ×. */
export type Connect = (provider: ProviderSignIn) => void;

export function SettingsShell({
  state,
  renderForm,
  renderTitles,
  onClose,
}: {
  state: ShellState;
  /**
   * The modules (#40, #411); it gets the «Connect» handler. While the settings load it draws the
   * module switches with their defaults (owner D101 A, #528).
   */
  renderForm?: (onConnect: Connect, onOpenTitles: () => void) => React.ReactNode;
  /** The «Todoist titles» page (#681), which its × closes back to the modules. */
  renderTitles?: (onBack: () => void) => React.ReactNode;
  /** What the title bar's × does: the same as Back (#266). */
  onClose: () => void;
}): React.JSX.Element {
  const [connecting, setConnecting] = useState<ProviderSignIn | null>(null);
  const [titles, setTitles] = useState(false);
  if (state.kind === 'error') {
    return (
      <ErrorView
        problem={{what: copy['settings.error'], reason: state.reason}}
        onRetry={state.onRetry}
        onClose={onClose}
      />
    );
  }
  if (connecting !== null) {
    const form = SIGN_IN_FORMS[connecting.id];
    const onConnect = connecting.onConnect;
    if (form?.kind === 'typed' && onConnect) {
      return (
        <ConnectForm
          provider={{...connecting, onConnect}}
          form={form}
          onClose={() => setConnecting(null)}
        />
      );
    }
    return <Needs problem={connectProblem(connecting)} onClose={() => setConnecting(null)} />;
  }
  if (titles && state.kind === 'ready' && renderTitles) {
    return <>{renderTitles(() => setTitles(false))}</>;
  }
  const sync = state.kind === 'ready' ? state.sync : undefined;
  return (
    <View style={shared.screen}>
      <TitleBar
        title={copy.title}
        onClose={onClose}
        action={
          sync &&
          (sync.running
            ? {label: copy[sync.removal ? 'remove.running' : 'sync.running']}
            : {label: copy['sync.button'], onPress: sync.onSyncNow})
        }
      />
      {/* One group per module outgrows the Manta's height (#274): the form pages its groups (#548). */}
      <View style={[styles.rows, styles.gap]}>
        {state.kind === 'ready' && state.notice && (
          <Text accessibilityRole="alert" style={shared.text}>
            {state.notice}
          </Text>
        )}
        {sync?.lastProblem && (
          <Text accessibilityRole="alert" style={shared.text}>
            {sync.lastProblem}
          </Text>
        )}
        {sync && !sync.running && sync.problem && (
          <Text accessibilityRole="alert" style={shared.text}>
            {format('sync.problem', {reason: sync.problem})}
          </Text>
        )}
        {renderForm?.(setConnecting, () => setTitles(true))}
      </View>
      {/* Below the form, so a pass's step never moves the paged groups above it (#675). */}
      {sync && <ProgressSlot progress={sync.running ? sync.progress : undefined} />}
    </View>
  );
}

/** A provider that cannot connect on the tablet yet (#256, #487): what is missing and why, no step. */
export function connectProblem(provider: ProviderSignIn): Problem {
  const form = SIGN_IN_FORMS[provider.id];
  return {
    what: format('connect.what', {provider: provider.name}),
    reason: form?.kind === 'unavailable' ? copy[form.reason] : undefined,
  };
}

const styles = StyleSheet.create({
  rows: {flex: 1},
  /** The screen's own gap between its parts. */
  gap: {gap: metrics.sectionGap},
});
