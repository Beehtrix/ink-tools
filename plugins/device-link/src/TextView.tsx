import React from 'react';
import {Text, View} from 'react-native';
import {shared, TitleBar} from '@ink-tools/ui-kit';
import {copy} from './copy';
import {Device} from './localsend/protocol';
import {PickDevice} from './PickDevice';
import {TextState} from './send/textSession';

/**
 * «Send Text» (#99): the recognised text, read before it is sent, with the receivers found, one
 * tap each to send (#307); an empty recognition shows only its line. The title bar's × is its one
 * Cancel, except while the text is read or sent, which ends by itself (#256, #526).
 */
export function TextView({
  state,
  onSend,
  onCancel,
}: {
  state: TextState;
  onSend: (device: Device) => void;
  onCancel: () => void;
}) {
  return (
    <View style={shared.screen}>
      <TitleBar
        title={copy.sendText}
        onClose={state.phase === 'ready' || state.phase === 'empty' ? onCancel : undefined}
      />
      {state.phase === 'ready' || state.phase === 'sending' ? (
        <>
          <Text style={shared.text}>{state.text}</Text>
          {state.phase === 'sending' && (
            <Text accessibilityLiveRegion="polite" style={shared.hint}>
              {copy.sending(state.to.alias)}
            </Text>
          )}
          <PickDevice
            devices={state.devices}
            onPick={state.phase === 'ready' ? onSend : undefined}
          />
        </>
      ) : state.phase === 'empty' ? (
        <>
          <Text accessibilityLiveRegion="polite" style={shared.text}>
            {copy.noText}
          </Text>
        </>
      ) : (
        <Text accessibilityLiveRegion="polite" style={shared.text}>
          {copy.readingText}
        </Text>
      )}
    </View>
  );
}
