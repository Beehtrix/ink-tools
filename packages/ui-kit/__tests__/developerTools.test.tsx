/**
 * The Developer Tools section (#766): the switch at the end of About, off by default; on, the
 * section with Detailed Logs, Export Logs, the plugin's own rows, the Logs page and «Turn Off
 * Developer Tools», which hides it and turns the plugin's own options off too.
 */
import React from 'react';
import renderer, {act, ReactTestRenderer} from 'react-test-renderer';
import {BackHandler, Linking, Text} from 'react-native';
import {forgetOpenSections, shared, SplitSettings, SwitchRow, useDeveloperTools, type DeveloperToolsPort, type DeveloperToolsProps} from '../src';
import {ABOUT_TEXT, DEVELOPER_TEXT} from '../src/controlsCopy';
import {expectDeveloperToolsSwitch, memoryDeveloperTools, pressableNamed, pressNamed} from '../src/developerToolsTest';
import {REPORT_TEXT, reportBugUrl} from '../src/ReportBugRow';
import {mockMantaWindow, openSection, sectionNames} from '../src/splitSettingsTest';

const CONFIG = {name: 'Sample Tool', versionName: '0.1.0 beta 1'};

function Sample(props: Omit<DeveloperToolsProps, 'config'>): React.JSX.Element {
  const developer = useDeveloperTools({config: CONFIG, ...props});
  return (
    <SplitSettings
      title="Sample Tool"
      sections={[{key: 'general', label: 'General', icon: 'general', content: <Text style={shared.text}>General body</Text>}, ...developer]}
      onClose={() => {}}
    />
  );
}

async function mount(props: Omit<DeveloperToolsProps, 'config'>): Promise<ReactTestRenderer> {
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Sample {...props} />);
  });
  return tree;
}

const texts = (tree: ReactTestRenderer) => tree.root.findAllByType(Text).map(node => [node.props.children].flat().join(''));

beforeEach(() => {
  forgetOpenSections();
  mockMantaWindow();
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation(() => ({remove: () => {}}));
});
afterEach(() => jest.restoreAllMocks());

test("About holds «Report a Bug», which opens the form with the plugin's name and version (#659)", async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const tree = await mount({tools: memoryDeveloperTools()});
  openSection(tree, ABOUT_TEXT);
  await pressNamed(tree, REPORT_TEXT.title);
  expect(open).toHaveBeenCalledWith(reportBugUrl(CONFIG.name, CONFIG.versionName));
});

test('the switch is off by default; on, the section follows About; Turn Off hides it', async () => {
  const tools = memoryDeveloperTools();
  const tree = await mount({tools});
  await expectDeveloperToolsSwitch(tree, tools);
});

test('turning the section off from inside it turns its options off and shows About, which reads off', async () => {
  const tools = memoryDeveloperTools({show: true, detailed: true});
  const onTurnOff = jest.fn();
  const tree = await mount({tools, onTurnOff});
  openSection(tree, DEVELOPER_TEXT.section);
  await pressNamed(tree, DEVELOPER_TEXT.turnOff);
  expect(onTurnOff).toHaveBeenCalledTimes(1);
  expect(tools.saved).toEqual([{show: false, detailed: false}]);
  expect(sectionNames(tree)).toEqual(['General', ABOUT_TEXT]);
  // The section asked to return to About, where its switch is, not to the first section.
  expect(pressableNamed(tree, DEVELOPER_TEXT.show)?.props.accessibilityState).toMatchObject({checked: false});
});

test("About's switch turned off turns the options off too, as Turn Off does, so none acts unseen", async () => {
  const tools = memoryDeveloperTools({show: true, detailed: true});
  const onTurnOff = jest.fn();
  const tree = await mount({tools, onTurnOff});
  openSection(tree, ABOUT_TEXT);
  await pressNamed(tree, DEVELOPER_TEXT.show);
  expect(onTurnOff).toHaveBeenCalledTimes(1);
  expect(tools.saved).toEqual([{show: false, detailed: false}]);
  expect(sectionNames(tree)).not.toContain(DEVELOPER_TEXT.section);
});

test("the Logs row's count follows new lines while the section shows", async () => {
  const tools = memoryDeveloperTools({show: true, detailed: false});
  const tree = await mount({tools});
  openSection(tree, DEVELOPER_TEXT.section);
  expect(pressableNamed(tree, `${DEVELOPER_TEXT.logs}, ${DEVELOPER_TEXT.logsEmpty}`)).toBeDefined();
  await act(async () => tools.add('+1ms first'));
  expect(pressableNamed(tree, `${DEVELOPER_TEXT.logs}, ${DEVELOPER_TEXT.lineCount(1)}`)).toBeDefined();
});

test('the switch stays grey until the stored value is read, so a press never saves over it', async () => {
  let answer!: (state: {show: boolean; detailed: boolean}) => void;
  const tools: DeveloperToolsPort = {...memoryDeveloperTools(), read: () => new Promise(resolve => (answer = resolve))};
  const tree = await mount({tools});
  openSection(tree, ABOUT_TEXT);
  expect(pressableNamed(tree, DEVELOPER_TEXT.show)?.props.accessibilityState).toMatchObject({disabled: true});
  await act(async () => answer({show: true, detailed: false}));
  expect(sectionNames(tree)).toContain(DEVELOPER_TEXT.section);
});

test('Detailed Logs saves the level, and the plugin rows show in the section', async () => {
  const tools = memoryDeveloperTools({show: true, detailed: false});
  const rows = <SwitchRow title="Save Sample Input" value={false} onChange={() => {}} />;
  const tree = await mount({tools, rows, detailedLogs: true});
  openSection(tree, DEVELOPER_TEXT.section);
  expect(pressableNamed(tree, 'Save Sample Input')).toBeDefined();
  await pressNamed(tree, DEVELOPER_TEXT.detailed);
  expect(tools.saved).toEqual([{show: true, detailed: true}]);
});

test('Detailed Logs shows only for a plugin whose calls it widens', async () => {
  const tree = await mount({tools: memoryDeveloperTools({show: true, detailed: false})});
  openSection(tree, DEVELOPER_TEXT.section);
  expect(pressableNamed(tree, DEVELOPER_TEXT.detailed)).toBeUndefined();
  expect(pressableNamed(tree, DEVELOPER_TEXT.export)).toBeDefined();
});

test('Export Logs names the written file, or says it failed and logs why', async () => {
  const tools = memoryDeveloperTools({show: true, detailed: false});
  const log = jest.fn();
  const tree = await mount({tools, log});
  openSection(tree, DEVELOPER_TEXT.section);
  await pressNamed(tree, DEVELOPER_TEXT.export);
  expect(texts(tree)).toContain(DEVELOPER_TEXT.exported('/storage/emulated/0/EXPORT/sample-logs.txt'));
  tools.exportLogs = async () => ({ok: false, message: 'OUTSIDE_ROOTS: refused'});
  await pressNamed(tree, DEVELOPER_TEXT.export);
  expect(texts(tree)).toContain(DEVELOPER_TEXT.exportFailed);
  expect(log).toHaveBeenCalledWith('developer tools: export failed: OUTSIDE_ROOTS: refused');
});

test('a switch that could not be saved says so under it', async () => {
  const tools = {...memoryDeveloperTools(), save: async () => ({ok: false as const, message: 'IO: locked'})};
  const log = jest.fn();
  const tree = await mount({tools, log});
  expect(log).not.toHaveBeenCalled();
  openSection(tree, ABOUT_TEXT);
  await pressNamed(tree, DEVELOPER_TEXT.show);
  openSection(tree, ABOUT_TEXT);
  expect(texts(tree)).toContain(DEVELOPER_TEXT.notSaved);
  expect(log).toHaveBeenCalledWith('developer tools: IO: locked');
  // The change lasts for the session.
  expect(sectionNames(tree)).toContain(DEVELOPER_TEXT.section);
});

test('the Logs page lists the run log newest first and follows new lines', async () => {
  const tools = memoryDeveloperTools({show: true, detailed: false});
  tools.add('+1ms first');
  const tree = await mount({tools});
  openSection(tree, DEVELOPER_TEXT.section);
  await pressNamed(tree, `${DEVELOPER_TEXT.logs}, ${DEVELOPER_TEXT.lineCount(1)}`);
  await act(async () => tools.add('+2ms second'));
  const shown = texts(tree);
  expect(shown.indexOf('+2ms second')).toBeLessThan(shown.indexOf('+1ms first'));
});

test('an empty log says so, with no empty box', async () => {
  const tools = memoryDeveloperTools({show: true, detailed: false});
  const tree = await mount({tools});
  openSection(tree, DEVELOPER_TEXT.section);
  await pressNamed(tree, `${DEVELOPER_TEXT.logs}, ${DEVELOPER_TEXT.logsEmpty}`);
  expect(texts(tree)).toContain(DEVELOPER_TEXT.logsEmpty);
});

test("a plugin's own page is a row of the section, before Logs, and opens its rows (#768)", async () => {
  const tools = memoryDeveloperTools({show: true, detailed: false});
  const content = <SwitchRow title="Sample Option" value={false} onChange={() => {}} />;
  const tree = await mount({tools, pages: [{key: 'sample', label: 'Sample Mode', value: 'Off', content}]});
  openSection(tree, DEVELOPER_TEXT.section);
  const shown = texts(tree);
  expect(shown.indexOf('Sample Mode')).toBeGreaterThan(-1);
  expect(shown.indexOf('Sample Mode')).toBeLessThan(shown.indexOf(DEVELOPER_TEXT.logs));
  expect(shown).not.toContain('Sample Option');
  await pressNamed(tree, 'Sample Mode, Off');
  expect(texts(tree)).toContain('Sample Option');
});
