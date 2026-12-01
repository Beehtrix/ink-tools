import React from 'react';
import {Text, View} from 'react-native';
import {shared, TitleBar} from '@ink-tools/ui-kit';
import {copy} from './copy';
import {Device} from './localsend/protocol';
import {PickDevice} from './PickDevice';
import {TextState} from './send/textSession';

/**
 * «Send Text» (#99): the recognised text, read before it is sent, with the saved devices and
 * «Other devices…», or the receivers found when none is saved, one tap each to send (#307, #670); an empty recognition shows only its line. The title bar's × is its one
 * Cancel, except while the text is read or sent, which ends by itself (#256, #526).
 */
export function TextView({
  state,
  onSend,
  onOthers,
  onCancel,
}: {
  state: TextState;
  onSend: (device: Device) => void;
  /** «Other devices…» under the saved devices (#670). */
  onOthers?: () => void;
  onCancel: () => void;
}) {
  const ready = state.phase === 'ready' && !state.searching;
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
            onPick={ready ? onSend : undefined}
            onOthers={ready && state.saved ? onOthers : undefined}
            searching={state.phase === 'ready' && state.searching === true}
            noOthers={state.phase === 'ready' && state.noOthers === true}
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
