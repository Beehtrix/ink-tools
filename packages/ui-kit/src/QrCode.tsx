/**
 * A QR code with its address as text under it (#714), so a phone opens a page the tablet serves
 * with no typing, and a person with no camera can type the address. The modules come from
 * `qrcode-generator` (MIT, `packages/ui-kit/NOTICE.md`); each module row is drawn as runs of ink
 * `View`s, one per run of dark modules, in whole device pixels, with the quiet zone of four modules
 * around it that the QR standard asks for. The screen reader reads the address, never the squares.
 *
 * It is its own entry, `@ink-tools/ui-kit/QrCode`, kept out of `index.ts`, so only a plugin that
 * shows a code bundles the encoder.
 */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import qrcode from 'qrcode-generator';
import {qrCodeLabel} from './controlsCopy';
import {metrics} from './metrics';
import {shared} from './styles';

/** The light modules around the code, as the QR standard asks (ISO/IEC 18004, section 6.3.8). */
export const QUIET_MODULES = 4;
/** The `nativeID` of the code's square, which tests and the renders find it by. */
export const QR_CODE_ID = 'qr-code';

export type QrCodeProps = {
  /** The text the code holds, and shows under it: an address a phone opens. */
  value: string;
  /**
   * What the code opens, shown and spoken in place of `value` when `value` is no address a person
   * would type, such as a service's sign-in URL of several hundred characters (#770).
   */
  caption?: string;
};

/** One run of modules in a row: where it starts, how many, and whether it is dark. */
export type QrRun = {start: number; length: number; dark: boolean};

/**
 * The code's rows as runs, quiet zone included: level M (15% of the code can be lost) and the
 * smallest version that holds `value` as bytes.
 */
export function qrRows(value: string): QrRun[][] {
  // shortcut: no length bound; a code past version 25 (about 1 KB) is wider than a Nomad window and
  // qrcode-generator throws past version 40 (about 2.3 KB). The callers show a one-time address of
  // about 60 bytes and a sign-in URL of about 350 (#770); bound the length here when a caller passes
  // text a person or a server chose.
  const code = qrcode(0, 'M');
  code.addData(value, 'Byte');
  code.make();
  const count = code.getModuleCount();
  const side = count + 2 * QUIET_MODULES;
  const rows: QrRun[][] = [];
  for (let row = 0; row < side; row += 1) {
    const runs: QrRun[] = [];
    for (let col = 0; col < side; col += 1) {
      const inside = row >= QUIET_MODULES && row < QUIET_MODULES + count && col >= QUIET_MODULES && col < QUIET_MODULES + count;
      const dark = inside && code.isDark(row - QUIET_MODULES, col - QUIET_MODULES);
      const last = runs[runs.length - 1];
      if (last && last.dark === dark) {
        last.length += 1;
      } else {
        runs.push({start: col, length: 1, dark});
      }
    }
    rows.push(runs);
  }
  return rows;
}

export function QrCode({value, caption}: QrCodeProps): React.JSX.Element {
  const shown = caption ?? value;
  const rows = React.useMemo(() => qrRows(value), [value]);
  const side = rows.length * metrics.qrModule;
  return (
    <View style={styles.box}>
      <View
        nativeID={QR_CODE_ID}
        accessible
        accessibilityRole="image"
        accessibilityLabel={qrCodeLabel(shown)}
        style={[styles.code, {width: side, height: side}]}
      >
        {rows.map((runs, row) => (
          <View key={row} style={styles.row}>
            {runs.map(run => (
              <View key={run.start} style={[{width: run.length * metrics.qrModule}, run.dark && styles.dark]} />
            ))}
          </View>
        ))}
      </View>
      {/* The image's label already speaks the address, so the screen reader skips this copy of it. */}
      <Text selectable importantForAccessibility="no" accessibilityElementsHidden style={[shared.text, styles.address]}>
        {shown}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {alignItems: 'center', gap: metrics.controlGap},
  code: {backgroundColor: metrics.paper},
  row: {flexDirection: 'row', height: metrics.qrModule},
  dark: {backgroundColor: metrics.ink},
  // Stretched to the box's width, so an address longer than a line wraps inside the screen instead
  // of growing the text past the box: the box centres its children, which sizes text to one line.
  address: {alignSelf: 'stretch', textAlign: 'center'},
});
