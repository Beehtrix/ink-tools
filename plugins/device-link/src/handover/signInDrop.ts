/**
 * The sign-in drop file Device Link's page on the local network writes for Account Sync (#714,
 * owner D173 B): the token a person pastes on the phone, in the file and folder Account Sync's
 * `importSecretDrops` and `inkctl secret set` use. sync-core owns the file name and the text's
 * rules; the folder is registry item storage.sign-in-drop-folder. Device Link never imports
 * Account Sync.
 */
import {REGISTRY} from '@ink-tools/sn-adapter/registry';
import {parseSecret, secretPath, SecretProvider} from '@ink-tools/sync-core/secrets';

export const SIGN_IN_DROP_FOLDER = REGISTRY.storageSignInDropFolder.folder;

/**
 * The drop file for a token pasted on the phone: spaces and line breaks around it are trimmed. An
 * empty token, or one with a control character inside, throws, and the message never holds it.
 */
export function signInDrop(provider: SecretProvider, pasted: string): {path: string; text: string} {
  return {path: secretPath(SIGN_IN_DROP_FOLDER, provider), text: parseSecret(pasted.trim())};
}
