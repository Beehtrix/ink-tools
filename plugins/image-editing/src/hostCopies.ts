/**
 * The host's picture copies Retouch's lasso reads make (#641): each `getLassoElements` that holds a
 * picture leaves a copy at the root of `.data/plugin/`, and a press reads two or more times. Every
 * read goes through {@link noting}, which keeps the copies it names; the press removes them once
 * its work is done (press.ts), through sn-adapter's `removeHostCopies`, which removes only those
 * names and only while FILE:DELETE is on Allow.
 *
 * shortcut: a read with no press after it (an editor view opened and closed) keeps its copy until
 * the next press of the session ends; a cleanup at the view's close is the upgrade.
 */
import {
  hostCopiesOf,
  removeHostCopies,
  Result,
  type HostCopyRemoval,
} from '@ink-tools/sn-adapter/official';

const pending = new Set<string>();

/** `read`, keeping the host copies each answer names for {@link dropHostCopies}. */
export function noting(
  read: () => Promise<Result<object[]>>,
): () => Promise<Result<object[]>> {
  return async () => {
    const answer = await read();
    if (answer.ok) {
      hostCopiesOf(answer.value).forEach(path => pending.add(path));
    }
    return answer;
  };
}

/** Removes the copies kept since the last call, and logs one line a device round can check. */
export async function dropHostCopies(
  log: (line: string) => void,
  remove: (paths: readonly string[]) => Promise<HostCopyRemoval> = removeHostCopies,
): Promise<void> {
  const paths = [...pending];
  pending.clear();
  if (paths.length === 0) {
    return;
  }
  const done = await remove(paths);
  log(`host copies: removed ${done.removed} of ${done.of}${done.kept ? `; kept: ${done.kept}` : ''}`);
}
