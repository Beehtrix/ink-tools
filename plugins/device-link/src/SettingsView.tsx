import React, {useCallback, useEffect, useState} from 'react';
import {Text, ToastAndroid, View} from 'react-native';
import {Button, ChoiceList, shared, RowGroup, SwitchRow, TitleBar} from '@ink-tools/ui-kit';
import {copy} from './copy';
import {Device} from './localsend/protocol';
import {Relay} from './native';
import {ALIAS, noteHost} from './run';
import {onBackgroundSwitch, setBackground} from './receive/background';
import {discoverDevices} from './send/sendPng';
import {BACKGROUND_DEFAULT, ownFingerprint, loadSettings, renamed, trusted, saveSettings, Settings} from './settings/device';

/** Two receivers with one alias are told apart by their address (Plan › Review focus). */
export function deviceLabel(device: Device, all: Device[]): string {
  const twins = all.filter(other => other.alias === device.alias).length;
  return twins > 1 ? `${device.alias} · ${device.ip}` : device.alias;
}

/**
 * `afterEmptySend`: a send's own search found no receiver (#638, #639). The view says nothing was
 * sent and shows that result at once, with no second search; «Search again» still searches.
 */
export function SettingsView({
  native,
  close,
  afterEmptySend = false,
}: {
  native: Relay;
  close: () => void;
  afterEmptySend?: boolean;
}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [devices, setDevices] = useState<Device[] | null>(afterEmptySend ? [] : null);

  const search = useCallback(
    async (current: Settings) => {
      setDevices(null);
      const found = await discoverDevices(native, {
        alias: ALIAS,
        fingerprint: await ownFingerprint(native, current),
      });
      setDevices(found.ok ? found.value : []);
      // The chosen receiver, renamed since, is named as it is now (#98); read again first, so a
      // switch turned meanwhile is kept.
      const fresh = found.ok ? renamed(await loadSettings(native), found.value) : null;
      if (fresh !== null) {
        setSettings(shown => (shown === null ? shown : {...shown, pins: fresh.pins, last: fresh.last}));
        saveSettings(native, fresh);
      }
    },
    [native],
  );

  useEffect(() => {
    loadSettings(native).then(loaded => {
      setSettings(loaded);
      if (!afterEmptySend) {
        search(loaded);
      }
    });
  }, [native, search, afterEmptySend]);

  // A background receive that ended («Stop», or a receiver that could not start) reads off here too.
  useEffect(
    () =>
      onBackgroundSwitch(on =>
        setSettings(current => (current === null ? current : {...current, background: on})),
      ),
    [],
  );

  const choose = (device: Device) => {
    if (settings === null) {
      return;
    }
    const next = trusted(settings, device);
    setSettings(next);
    saveSettings(native, next);
  };

  // «Receive in the background» (#289): saved, then the receiver starts or stops at once.
  const switchBackground = (on: boolean) => {
    if (settings === null) {
      return;
    }
    setSettings({...settings, background: on});
    const onItem = (line: string) => ToastAndroid.show(line, ToastAndroid.SHORT);
    setBackground({native, host: noteHost, alias: ALIAS, onItem}, on).then(saved => {
      if (!saved) {
        // Not saved: the switch shows what is saved.
        setSettings(current => (current === null ? current : {...current, background: !on}));
      }
    });
  };

  return (
    <SettingsForm
      settings={settings}
      devices={devices}
      nothingSent={afterEmptySend}
      onChoose={choose}
      onSearch={() => settings !== null && search(settings)}
      onBackground={switchBackground}
      onClose={close}
    />
  );
}

/**
 * Settings (#307, #289): «Receive in the background» first, in its own group with its note, so it
 * stays in place while the search below fills in; then the receivers found, the one listed first on
 * the next send chosen, named as its row is, and «Search Again». Until the saved values are read
 * (`settings` null) the switch shows its default, off, grey and not acting, as every plugin's
 * settings do (owner D101 A, D152 A, #528); `devices` is null while the search runs.
 */
export function SettingsForm({
  settings,
  devices,
  nothingSent = false,
  onChoose,
  onSearch,
  onBackground,
  onClose,
}: {
  settings: Settings | null;
  devices: Device[] | null;
  /** A send found no receiver: the empty result says that nothing was sent (#638). */
  nothingSent?: boolean;
  onChoose: (device: Device) => void;
  onSearch: () => void;
  onBackground: (on: boolean) => void;
  onClose: () => void;
}) {
  if (settings === null) {
    // Not read yet: the switch in its place with the default, grey, so a press never writes over the file.
    return (
      <View style={shared.screen}>
        <TitleBar title={copy.title} onClose={onClose} />
        <RowGroup note={copy.receiveInBackgroundNote}>
          <SwitchRow
            title={copy.receiveInBackground}
            subtitle={copy.receiveInBackgroundHint}
            value={BACKGROUND_DEFAULT}
            onChange={onBackground}
            disabled
          />
        </RowGroup>
      </View>
    );
  }
  const chosen = settings.last;
  return (
    <View style={shared.screen}>
      <TitleBar title={copy.title} onClose={onClose} />
      <RowGroup note={copy.receiveInBackgroundNote}>
        <SwitchRow
          title={copy.receiveInBackground}
          subtitle={copy.receiveInBackgroundHint}
          value={settings.background}
          onChange={onBackground}
        />
      </RowGroup>
      {devices === null ? (
        <RowGroup caption={copy.searchHeading}>
          <Text style={shared.text}>{copy.searching}</Text>
        </RowGroup>
      ) : devices.length === 0 ? (
        // No receiver: read out when it replaces «Searching»; after a send it is there from the start (#636, #639).
        <RowGroup caption={copy.searchHeading}>
          <Text style={shared.text} accessibilityLiveRegion="polite">
            {nothingSent ? copy.noDeviceNothingSent : copy.noDevice}
          </Text>
        </RowGroup>
      ) : (
        <ChoiceList
          // Any number of receivers: the values page above the button, never run under it (#548).
          paged
          title={copy.listedFirst}
          choices={devices.map(device => ({
            value: device.fingerprint,
            label: deviceLabel(device, devices),
          }))}
          value={chosen?.fingerprint ?? null}
          note={chosen === null ? undefined : copy.chosen(deviceLabel(chosen, devices))}
          onChange={fingerprint => {
            const device = devices.find(
              each => each.fingerprint === fingerprint,
            );
            if (device) {
              onChoose(device);
            }
          }}
        />
      )}
      <Button
        label={copy.searchAgain}
        disabled={devices === null}
        onPress={onSearch}
      />
    </View>
  );
}
