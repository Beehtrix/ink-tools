/** «Report a bug» opens the prefilled bug form (#659), and says where to go when the page does not open. */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {readFileSync} from 'fs';
import {join} from 'path';
import {REPORT_REPOSITORY, REPORT_SHORT_URL, REPORT_TEXT, ReportBugRow, reportBugUrl} from '../src/ReportBugRow';

const FORM = readFileSync(join(__dirname, '../../../.github/ISSUE_TEMPLATE/bug_report.yml'), 'utf8');

test('the repository is the one scripts/tool_facts.py owns (dry-check.json twins row)', () => {
  const facts = readFileSync(join(__dirname, '../../../scripts/tool_facts.py'), 'utf8');
  expect(facts).toContain(`REPOSITORY = "${REPORT_REPOSITORY}"`);
});

test('the address names the repository, the form, the title prefix and the version field', () => {
  const url = new URL(reportBugUrl('Lasso Actions', '0.2.0 beta 33'));
  expect(`${url.origin}${url.pathname}`).toBe('https://github.com/martonpaulo/ink-tools/issues/new');
  expect(url.searchParams.get('template')).toBe('bug_report.yml');
  expect(url.searchParams.get('title')).toBe('Lasso Actions: ');
  expect(url.searchParams.get('version')).toBe('0.2.0 beta 33');
  // Every field the address fills is a field id of the form, so GitHub fills it.
  for (const key of url.searchParams.keys()) {
    if (key !== 'template' && key !== 'title') {
      expect(FORM).toContain(`id: ${key}\n`);
    }
  }
});

test('«Open» opens the address; a refusal shows the address to type instead', async () => {
  const open = jest.fn().mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('no browser'));
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<ReportBugRow plugin="Smart Pen" version="0.1.0" open={open} />);
  });
  const press = () => tree.root.findAll(node => node.props.accessibilityLabel === REPORT_TEXT.title && typeof node.props.onPress === 'function')[0].props.onPress();
  const shown = () => JSON.stringify(tree.toJSON());
  await act(async () => press());
  expect(open).toHaveBeenCalledWith(reportBugUrl('Smart Pen', '0.1.0'));
  expect(shown()).toContain(REPORT_TEXT.subtitle);
  await act(async () => press());
  expect(shown()).toContain(REPORT_TEXT.failed(REPORT_SHORT_URL));
});
