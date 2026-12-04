/** The sign-in drop Device Link writes for Account Sync's Todoist (#714). */
import {signInDrop, SIGN_IN_DROP_FOLDER} from '../src/handover/signInDrop';

const SYNTHETIC = 'synthetic-token-0000-wxyz';

test('a pasted token lands in the drop file Account Sync and inkctl use', () => {
  expect(signInDrop('todoist', SYNTHETIC)).toEqual({
    path: `${SIGN_IN_DROP_FOLDER}/todoist.secret`,
    text: SYNTHETIC,
  });
  // inkctl writes the same folder (#116, #294).
  const fs = require('fs');
  const path = require('path');
  const cli = fs.readFileSync(path.join(__dirname, '../../../cli/inkctl/src/inkctl'), 'utf8');
  expect(cli).toContain(`"folder": "${SIGN_IN_DROP_FOLDER}"`);
});

test('spaces and line breaks pasted on the phone are trimmed', () => {
  expect(signInDrop('todoist', `  ${SYNTHETIC}\r\n`).text).toBe(SYNTHETIC);
});

test('an empty token or one with a control character is refused without echoing it', () => {
  expect(() => signInDrop('todoist', ' \n ')).toThrow('empty');
  let message = '';
  try {
    signInDrop('todoist', `synthetic\tSECRETPART`);
  } catch (e) {
    message = (e as Error).message;
  }
  expect(message).toMatch(/control character/);
  expect(message).not.toContain('SECRETPART');
});
