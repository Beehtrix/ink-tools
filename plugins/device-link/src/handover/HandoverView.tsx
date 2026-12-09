import React, {useCallback, useEffect, useState} from 'react';
import {Text, View} from 'react-native';
import {Button, metrics, numberedSteps, RowGroup, shared} from '@ink-tools/ui-kit';
import {QrCode} from '@ink-tools/ui-kit/QrCode';
import {copy} from '../copy';
import {HandoverPorts, HandoverState, startHandover} from './handover';

/** The line a state shows under the steps; `open` shows the code instead. */
const LINES: Record<Exclude<HandoverState['kind'], 'open'>, string> = {
  starting: copy.handoverStarting,
  finishing: copy.handoverFinishing,
  noWifi: copy.handoverNoWifi,
  sent: copy.handoverSent,
  ended: copy.handoverEnded,
  refused: copy.handoverRefused,
  failed: copy.handoverFailed,
  writeFailed: copy.handoverWriteFailed,
  cancelled: copy.handoverCancelled,
  readOnly: copy.handoverReadOnly,
  offline: copy.handoverOffline,
  signInFailed: copy.handoverSignInFailed,
  staleLink: copy.handoverStaleLink,
};

/** The states that end a handover: they offer «Start Again». */
const OVER = new Set<HandoverState['kind']>(['noWifi', 'ended', 'refused', 'failed', 'writeFailed', 'cancelled', 'readOnly', 'offline', 'signInFailed', 'staleLink']);

const SERVICE = 'Todoist';

/** The code, its lines and its button, a control's gap apart, so a button never touches the text above. */
const STACK = {gap: metrics.controlGap};

/**
 * Settings › Connect an Account › Todoist for Account Sync (#714, #770): the steps, the QR code of
 * Todoist's own sign-in page, and a status line read out as it changes. «Use an API Token Instead»
 * shows the #714 route on the same one-time page: the code of its address and the steps to paste a
 * token. The page opens when this page shows and closes when it leaves, by its back row, the view's
 * × or Back, so nothing listens on the Wi-Fi with this page gone. After an end, «Start Again» opens
 * a new page.
 */
export function HandoverView({ports}: {ports: HandoverPorts}): React.JSX.Element {
  const [state, setState] = useState<HandoverState>({kind: 'starting'});
  const [round, setRound] = useState(0);
  const [token, setToken] = useState(false);
  useEffect(() => startHandover(ports, 'todoist', setState), [ports, round]);
  const again = useCallback(() => setRound(count => count + 1), []);
  const switchRoute = useCallback(() => setToken(on => !on), []);
  const over = OVER.has(state.kind);
  const signIn = state.kind === 'open' && state.signInUrl !== undefined && !token;
  const steps = signIn || (state.kind === 'starting' && !token) ? copy.signInSteps : copy.handoverSteps;
  return (
    <>
      {/* The steps as the group's note, as a Needs state lists its steps: text, not rows to press. */}
      {/* An end shows no code, so its steps, which say to scan one, go with it (#714). */}
      {(state.kind === 'starting' || state.kind === 'open') && <RowGroup note={numberedSteps(steps)}>{null}</RowGroup>}
      {state.kind === 'open' ? (
        <View style={STACK}>
          {signIn ? (
            <QrCode value={state.signInUrl!} caption={copy.signInCaption(SERVICE)} />
          ) : (
            <QrCode value={state.url} />
          )}
          <Text style={shared.hint} accessibilityLiveRegion="polite">
            {signIn ? copy.signInOpen : copy.handoverOpen}
          </Text>
          {state.signInUrl !== undefined && (
            <Button label={token ? copy.useSignIn(SERVICE) : copy.useToken} onPress={switchRoute} />
          )}
        </View>
      ) : (
        <View style={STACK}>
          <Text style={shared.text} accessibilityLiveRegion="polite">
            {LINES[state.kind]}
          </Text>
          {over && <Button label={copy.handoverAgain} onPress={again} />}
        </View>
      )}
    </>
  );
}
