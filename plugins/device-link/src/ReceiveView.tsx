import React from 'react';
import {Text, View} from 'react-native';
import {Button, shared, TitleBar} from '@ink-tools/ui-kit';
import {copy} from './copy';
import {ALIAS} from './run';
import {ReceiveState} from './receive/session';

/**
 * While a receive runs (#49): who the tablet is to the sender, and «Stop». The title bar's × and
 * Back only close the view: the receiver goes on with the view closed and places what arrives in
 * the open note (#289); a tap on «Receive» shows this view again.
 */
export function ReceiveView({
  state,
  onStop,
  onClose,
}: {
  state: ReceiveState;
  onStop: () => void;
  onClose: () => void;
}) {
  return (
    <View style={shared.screen}>
      <TitleBar title={copy.title} onClose={onClose} />
      <Text accessibilityLiveRegion="polite" style={shared.text}>
        {state === 'ready' ? copy.ready(ALIAS) : copy.starting}
      </Text>
      <Text style={shared.hint}>{copy.readyHint}</Text>
      <Button label={copy.stop} onPress={onStop} />
    </View>
  );
}
