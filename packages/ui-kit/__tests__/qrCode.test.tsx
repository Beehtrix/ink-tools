/** The QR code (#714): the modules of a sample address, its quiet zone, its text and its spoken name. */
import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {metrics} from '../src';
import {QR_CODE_ID, QrCode, qrRows, QUIET_MODULES} from '../src/QrCode';

/** A documentation address (RFC 5737), never a real network. */
const ADDRESS = 'http://192.0.2.23:53318/0f1e2d3c4b5a69788796a5b4c3d2e1f0';
/** Version 4 at level M holds 62 bytes in 33 x 33 modules; the sample address is 56 bytes. */
const VERSION_4_MODULES = 33;

function mount(value: string): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<QrCode value={value} />);
  });
  return tree;
}

describe('QrCode (#714)', () => {
  it('draws the smallest version that holds the address, inside a quiet zone of four modules', () => {
    const rows = qrRows(ADDRESS);
    const side = VERSION_4_MODULES + 2 * QUIET_MODULES;
    expect(rows).toHaveLength(side);
    for (const runs of rows) {
      expect(runs.reduce((sum, run) => sum + run.length, 0)).toBe(side);
    }
    // The quiet zone: the first and last four rows are one light run, every other row starts and ends light.
    for (const row of [...rows.slice(0, QUIET_MODULES), ...rows.slice(-QUIET_MODULES)]) {
      expect(row).toEqual([{start: 0, length: side, dark: false}]);
    }
    const inner = rows[QUIET_MODULES];
    expect(inner[0]).toEqual({start: 0, length: QUIET_MODULES, dark: false});
    // A finder pattern starts the first code row: seven dark modules.
    expect(inner[1]).toEqual({start: QUIET_MODULES, length: 7, dark: true});
  });

  it('draws a code row as its runs of dark and light modules', () => {
    // Code row 12 of the sample address, 1 a dark module, as qrcode-generator 2.0.4 encodes it.
    const golden = '100111110110011001010110011111001';
    const drawn = qrRows(ADDRESS)[QUIET_MODULES + 12]
      .map(run => (run.dark ? '1' : '0').repeat(run.length))
      .join('')
      .slice(QUIET_MODULES, QUIET_MODULES + VERSION_4_MODULES);
    expect(drawn).toBe(golden);
  });

  it('shows the address as text under the code, and names the address to a screen reader', () => {
    const tree = mount(ADDRESS);
    const code = tree.root.find(node => node.type === View && node.props.nativeID === QR_CODE_ID);
    expect(code.props.accessibilityLabel).toBe(`QR code for ${ADDRESS}`);
    expect(code.props.accessible).toBe(true);
    const side = (VERSION_4_MODULES + 2 * QUIET_MODULES) * metrics.qrModule;
    expect(StyleSheet.flatten(code.props.style)).toMatchObject({width: side, height: side});
    expect(tree.root.findByType(Text).props.children).toBe(ADDRESS);
    // The label already speaks the address, so the text is not read a second time.
    expect(tree.root.findByType(Text).props.importantForAccessibility).toBe('no');
  });
});
