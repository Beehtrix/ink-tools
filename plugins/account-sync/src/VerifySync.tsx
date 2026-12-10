/**
 * «Verify Sync» in Account Sync's Developer Tools (#790): one row that runs the runner's read-only
 * `verify`, shows its counts in one line under the row, and saves them to EXPORT. No task text
 * reaches the line, the log or the file.
 */
import React, {useState} from 'react';
import {ActionRow} from '@ink-tools/ui-kit';
import {MISMATCH_KINDS, verifyReport, type VerifyCounts} from '@ink-tools/sync-core';
import {copy, format} from './copy';
import type {SyncRunner} from './sync';

/** plugin-files' `exportText`: writes one `<plugin>-<kind>-<stamp>.txt` in EXPORT, answers its path. */
export type SaveText = (kind: string, text: string) => Promise<{ok: true; value: string} | {ok: false; message: string}>;

/** The export file's kind, in its name: `account-sync-verify-<stamp>.txt`. */
export const VERIFY_EXPORT_KIND = 'verify';

/** The counts in one line, as the row shows them. */
export function verifyLine(counts: VerifyCounts): string {
  const kinds = MISMATCH_KINDS.filter(kind => counts.mismatches[kind] > 0).map(
    kind => `${copy[`verify.kind.${kind}`]} ${counts.mismatches[kind]}`,
  );
  const numbers = Object.fromEntries(Object.entries(counts).filter(([, n]) => typeof n === 'number').map(([name, n]) => [name, String(n)]));
  return format('verify.done', {
    ...numbers,
    differ: kinds.length ? format('verify.differ', {kinds: kinds.join(', ')}) : copy['verify.same'],
  });
}

export type VerifySyncProps = {
  sync: Pick<SyncRunner, 'verify'>;
  /** Absent when the build has no export, which the line then says. */
  save?: SaveText;
  /** The plugin's name and version, for the export's first line. */
  plugin: {name: string; versionName: string};
  log: (line: string) => void;
};

/** The row, for `useDeveloperTools`' `rows`. */
export function VerifySyncRow({sync, save, plugin, log}: VerifySyncProps): React.JSX.Element {
  const [line, setLine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    setLine(null);
    try {
      const counts = await sync.verify();
      const header = `${plugin.name} ${plugin.versionName}, Verify Sync`;
      const saved = save
        ? await save(VERIFY_EXPORT_KIND, verifyReport(counts, header))
        : {ok: false as const, message: 'no export in this build'};
      if (!saved.ok) {
        log(`[Bridge] verify: the counts were not saved: ${saved.message}`);
      }
      setLine(`${verifyLine(counts)} ${saved.ok ? format('verify.saved', {file: saved.value.slice(saved.value.lastIndexOf('/') + 1)}) : format('verify.unsaved', {reason: saved.message})}`);
    } catch (e) {
      setLine(format('test.failed', {action: copy['verify.title'], reason: (e as Error).message}));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ActionRow
      title={copy['verify.title']}
      subtitle={busy ? copy['verify.running'] : line ?? copy['verify.about']}
      action={{label: copy['verify.button'], accessibilityLabel: copy['verify.title'], disabled: busy, onPress: run}}
    />
  );
}
