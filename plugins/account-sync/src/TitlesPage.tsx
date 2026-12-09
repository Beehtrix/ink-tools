/**
 * The «Task Titles» page (#681): which Todoist fields the tablet's To-Do titles show, and with
 * which characters, with a live preview and Restore Defaults. Every change is checked with
 * sync-core's `titleMarksProblems`: a set that reads back without doubt is saved at once and the
 * next pass rewrites the titles; a refused one stays on the page with the reason, naming the
 * fields, and the saved marks stay as they were. It is a section of Account Sync's two-pane
 * Settings (#705): the sample and the state stay above its pages. A refused draft lasts while
 * Settings is open, through any section; the × and Back ask before they drop it (`leave`).
 */
import React, {useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {ChoiceList, ConfirmedRow, metrics, PreviewFrame, RowGroup, shared, SwitchRow, TaskPreview, type SettingsSection} from '@ink-tools/ui-kit';
import {confirm} from '@ink-tools/sn-adapter/official';
import {DEFAULT_TITLE_MARKS, PRIORITY_LEVELS, tabletTitle, titleMarksProblems} from '@ink-tools/sync-core';
import type {Mark, TitleField, TitleMarks, TitleMarksProblem, TitleParts} from '@ink-tools/sync-core';
import {copy, format, type CopyKey} from './copy';
import type {Ask} from './SettingsShell';

type Trailing = 'repeat' | 'comments' | 'attachments' | 'labels';
type Priority = keyof TitleMarks['priority'];

const PRIORITIES: readonly Priority[] = ['p1', 'p2', 'p3'];
const TRAILING: readonly Trailing[] = ['repeat', 'comments', 'attachments', 'labels'];
const TIME_FORMATS: readonly TitleMarks['time']['format'][] = ['24h', '12h'];

/** Characters the tablet's keyboard types, so a mark made of them can be typed by accident. */
const TYPED = /^[\x21-\x7e]+$/;

/** The sample tasks of the preview, one per mark and one with every mark, by their copy keys. */
export function previewParts(): {key: CopyKey; parts: TitleParts}[] {
  const name = (key: CopyKey) => copy[key];
  return [
    {key: 'titles.sample.plain', parts: {name: name('titles.sample.plain'), priority: 1}},
    {key: 'titles.sample.p1', parts: {name: name('titles.sample.p1'), priority: PRIORITY_LEVELS.p1}},
    {key: 'titles.sample.p2', parts: {name: name('titles.sample.p2'), priority: PRIORITY_LEVELS.p2}},
    {key: 'titles.sample.p3', parts: {name: name('titles.sample.p3'), priority: PRIORITY_LEVELS.p3}},
    {key: 'titles.sample.repeat', parts: {name: name('titles.sample.repeat'), priority: 1, recurring: true}},
    {key: 'titles.sample.comments', parts: {name: name('titles.sample.comments'), priority: 1, comments: 2}},
    {key: 'titles.sample.attachments', parts: {name: name('titles.sample.attachments'), priority: 1, attachments: 1}},
    {key: 'titles.sample.subtask', parts: {name: name('titles.sample.subtask'), priority: 1, parent: name('titles.sample.p1')}},
    {key: 'titles.sample.longParent', parts: {name: name('titles.sample.subtask'), priority: 1, parent: name('titles.sample.longParent')}},
    {
      key: 'titles.sample.all',
      parts: {
        name: name('titles.sample.all'),
        priority: PRIORITY_LEVELS.p1,
        parent: name('titles.sample.p1'),
        recurring: true,
        comments: 2,
        attachments: 2,
        time: '09:30',
        labels: [name('titles.sample.label')],
      },
    },
  ];
}

/** The samples each section's preview shows: the marks it sets, so each preview fits one screen (#715). */
const TITLE_SAMPLES: readonly CopyKey[] = ['titles.sample.plain', 'titles.sample.p1', 'titles.sample.p2', 'titles.sample.p3', 'titles.sample.subtask', 'titles.sample.longParent'];

const fieldName = (field: TitleField) => copy[`titles.field.${field}`];

/** The lines the slot under the bar keeps for the state, so a refusal never moves the page. */
const SLOT_LINES = 2;

/** The slot's refusal: «Not saved:», the first reason, how many more, and what the titles keep. */
export function refusalText(problems: readonly TitleMarksProblem[]): string {
  const more = problems.length > 1 ? format('titles.refused.more', {count: String(problems.length - 1)}) : '';
  return format('titles.refused', {reason: problemText(problems[0]), more});
}

/** The fields of the Subtasks page. */
const PARENT_FIELDS: readonly TitleField[] = ['separator', 'cut', 'parentLength'];

/**
 * The problems with those about `fields`, a page's own, first, so a page never opens on the
 * refusal of a field it does not show (#715); the order is otherwise kept.
 */
export function pageProblemsFirst(problems: readonly TitleMarksProblem[], fields: readonly TitleField[]): TitleMarksProblem[] {
  const own = (problem: TitleMarksProblem) => problem.fields.some(field => fields.includes(field));
  return [...problems.filter(own), ...problems.filter(problem => !own(problem))];
}

/** A refusal in one sentence, naming its field or its two fields. */
export function problemText(problem: TitleMarksProblem): string {
  const [first, second] = problem.fields.map(fieldName);
  return format(`titles.problem.${problem.problem}`, {first, second: second ?? ''});
}

export function useTitlesSection(
  /** The saved marks. */
  marks: TitleMarks,
  /** Saves a set that reads back without doubt. */
  onChange: (next: TitleMarks) => void,
  ask: Ask = confirm,
  /** A save that failed: the slot says it, never «Saved» (#774). */
  saveProblem?: string,
): Pick<SettingsSection, 'fixed' | 'content' | 'pages' | 'after'> & {marks: SettingsSection; leave: (then: () => void) => void} {
  // The last edit while Settings is open, refused or saved; the saved marks until the first one.
  const [edited, setDraft] = useState<TitleMarks | null>(null);
  const draft = edited ?? marks;
  const problems = titleMarksProblems(draft);
  const everything = previewParts().find(sample => sample.key === 'titles.sample.all')!;
  const edit = (next: TitleMarks) => {
    setDraft(next);
    if (!titleMarksProblems(next).length) {
      onChange(next);
    }
  };
  // Settings' × and Back: a refused draft never reached the saved marks, so they ask before it is lost (#681).
  // With nothing refused it leaves at once, in the same press.
  const leave = (then: () => void) => {
    if (!problems.length) {
      then();
      return;
    }
    ask(copy['titles.discard'], copy['titles.discard.yes'], copy.cancel).then(answer => {
      if (!answer.ok) {
        console.log(`[Bridge] titles: the discard dialog did not show: ${answer.message}`);
      } else if (answer.value) {
        then();
      }
    });
  };
  const priority = (key: Priority, mark: Mark) => edit({...draft, priority: {...draft.priority, [key]: mark}});
  const trailing = (key: Trailing, mark: Partial<TitleMarks['comments']>) => edit({...draft, [key]: {...draft[key], ...mark}});
  const parent = (part: Partial<TitleMarks['parent']>) => edit({...draft, parent: {...draft.parent, ...part}});
  // A fixed slot on each section and each page that edits: the sample with every mark, then the
  // state, so typing never repaginates. A page names its own fields' problem first (#715).
  const slotFor = (fields: readonly TitleField[]) => (
    <View style={styles.slot}>
      <PreviewFrame>
        <TaskPreview title={tabletTitle(everything.parts, draft)} />
      </PreviewFrame>
      <Text accessibilityRole={problems.length || saveProblem ? 'alert' : undefined} style={shared.subtitle} numberOfLines={SLOT_LINES}>
        {problems.length ? refusalText(pageProblemsFirst(problems, fields)) : saveProblem ?? copy['titles.saved']}
      </Text>
    </View>
  );
  const slot = slotFor([]);
  // A preview of the samples `shows` picks; it edits nothing, so it needs no slot above it.
  // Each section's preview has its own name, so two pages never share one title (#715).
  const preview = (label: string, shows: (sample: CopyKey) => boolean) => ({
    key: 'preview',
    label,
    content: (
      <View style={styles.slot}>
        <PreviewFrame>
          {previewParts()
            .filter(({key}) => shows(key))
            .map(({key, parts}) => (
              <TaskPreview key={key} title={tabletTitle(parts, draft)} />
            ))}
        </PreviewFrame>
        <Text style={shared.subtitle}>{copy['titles.preview.note']}</Text>
      </View>
    ),
  });
  return {
    leave,
    fixed: slot,
    // Two sections, each a row per group and each group its own page (#715, #738), so every page
    // fits one screen on the Manta turned and the Nomad: this one the priority, the subtasks, the
    // time and Restore Defaults; «Task Titles: Marks» the four marks after a title. Each page's
    // bar names its group, so no group repeats it as a caption.
    content: null,
    // Restore Defaults acts on every page of both sections, so it ends the page (#715).
    after: (
      <RowGroup>
        <ConfirmedRow
          title={copy['titles.restore']}
          subtitle={copy['titles.restore.about']}
          label={copy['titles.restore.button']}
          question={copy['titles.restore.confirm']}
          yes={copy['titles.restore.button']}
          ask={ask}
          onConfirm={() => edit(DEFAULT_TITLE_MARKS)}
          onAskFailed={detail => console.log(`[Bridge] titles: the Restore Defaults dialog did not show: ${detail}`)}
        />
      </RowGroup>
    ),
    pages: [
      preview(copy['titles.preview'], sample => TITLE_SAMPLES.includes(sample)),
      {
        key: 'priority',
        label: copy['titles.priority'],
        fixed: slotFor(PRIORITIES),
        content: (
          <RowGroup note={copy['titles.priority.note']}>
            {PRIORITIES.flatMap(key => [
              <SwitchRow
                key={key}
                title={copy[`titles.show.${key}`]}
                value={draft.priority[key].show}
                onChange={show => priority(key, {...draft.priority[key], show})}
              />,
              <MarkField
                key={`${key}-text`}
                field={key}
                value={draft.priority[key].text}
                disabled={!draft.priority[key].show}
                onChange={text => priority(key, {...draft.priority[key], text})}
              />,
            ])}
          </RowGroup>
        ),
      },
      {
        key: 'time',
        label: copy['titles.time'],
        fixed: slotFor([]),
        content: (
          <>
            <RowGroup>
              <SwitchRow title={copy['titles.show.time']} value={draft.time.show} onChange={show => edit({...draft, time: {...draft.time, show}})} />
            </RowGroup>
            {draft.time.show && (
              <ChoiceList
                title={copy['titles.timeFormat']}
                choices={TIME_FORMATS.map(value => ({value, label: copy[`titles.time.${value}`]}))}
                value={draft.time.format}
                onChange={formatted => edit({...draft, time: {...draft.time, format: formatted}})}
              />
            )}
          </>
        ),
      },
      {
        key: 'parent',
        label: copy['titles.parent'],
        fixed: slotFor(PARENT_FIELDS),
        content: (
          <RowGroup note={copy['titles.parent.note']}>
            <SwitchRow title={copy['titles.show.parent']} value={draft.parent.show} onChange={show => parent({show})} />
            <MarkField
              field="separator"
              value={draft.parent.separator}
              disabled={!draft.parent.show}
              typed={draft.parent.show && TYPED.test(draft.parent.separator)}
              typedNote={copy['titles.typed.separator']}
              onChange={separator => parent({separator})}
            />
            <MarkField field="cut" value={draft.parent.cut} disabled={!draft.parent.show} onChange={cut => parent({cut})} />
            <NumberField label={copy['titles.parent.min']} value={draft.parent.min} disabled={!draft.parent.show} onChange={min => parent({min})} />
            <NumberField label={copy['titles.parent.max']} value={draft.parent.max} disabled={!draft.parent.show} onChange={max => parent({max})} />
          </RowGroup>
        ),
      },
    ],
    marks: {
      key: 'marks',
      label: copy['titles.marks'],
      icon: 'marks',
      fixed: slot,
      content: null,
      pages: [
        preview(copy['titles.marks.preview'], sample => !TITLE_SAMPLES.includes(sample)),
        ...TRAILING.map(key => {
          const mark = draft[key];
          return {
            key,
            label: copy[`titles.${key}`],
            fixed: slotFor([key]),
            content: (
              <RowGroup>
                <SwitchRow title={copy[`titles.show.${key}`]} value={mark.show} onChange={show => trailing(key, {show})} />
                <MarkField
                  field={key}
                  value={mark.text}
                  disabled={!mark.show}
                  typed={mark.show && TYPED.test(mark.text)}
                  onChange={text => trailing(key, {text})}
                />
                {(key === 'comments' || key === 'attachments') && (
                  <SwitchRow
                    title={copy[`titles.count.${key}`]}
                    value={draft[key].count}
                    disabled={!mark.show}
                    onChange={count => trailing(key, {count})}
                  />
                )}
              </RowGroup>
            ),
          };
        }),
      ],
    },
  };
}

/** One mark's characters: any Unicode, typed or pasted, one or more. */
function MarkField({
  field,
  value,
  disabled,
  typed = false,
  typedNote = copy['titles.typed'],
  onChange,
}: {
  field: TitleField;
  typedNote?: string;
  value: string;
  disabled: boolean;
  /** The characters are on the tablet's keyboard: typing them by accident reads as this mark. */
  typed?: boolean;
  onChange: (text: string) => void;
}): React.JSX.Element {
  return (
    <InputRow label={fieldName(field)} note={typed ? typedNote : undefined} disabled={disabled}>
      <TextInput
        accessibilityLabel={fieldName(field)}
        accessibilityState={{disabled}}
        value={value}
        editable={!disabled}
        onChangeText={onChange}
        autoCapitalize="none"
        autoCorrect={false}
        selectionColor={metrics.selection}
        style={[shared.outline, shared.text, styles.field, disabled && shared.disabledOutline, disabled && shared.disabledText]}
      />
    </InputRow>
  );
}

/** A whole number of characters; an empty or partial entry is refused as the parent length. */
function NumberField({label, value, disabled, onChange}: {label: string; value: number; disabled: boolean; onChange: (n: number) => void}): React.JSX.Element {
  return (
    <InputRow label={label} disabled={disabled}>
      <TextInput
        accessibilityLabel={label}
        accessibilityState={{disabled}}
        value={Number.isFinite(value) ? String(value) : ''}
        editable={!disabled}
        keyboardType="number-pad"
        onChangeText={text => onChange(/^\d{1,3}$/.test(text) ? Number(text) : NaN)}
        selectionColor={metrics.selection}
        style={[shared.outline, shared.text, styles.field, styles.number, disabled && shared.disabledOutline, disabled && shared.disabledText]}
      />
    </InputRow>
  );
}

function InputRow({label, note, disabled, children}: {label: string; note?: string; disabled: boolean; children: React.ReactNode}): React.JSX.Element {
  return (
    <View style={styles.input}>
      <View style={shared.row}>
        <Text style={[shared.text, styles.label, disabled && shared.disabledText]}>{label}</Text>
        {children}
      </View>
      {note !== undefined && <Text style={shared.subtitle}>{note}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {paddingVertical: metrics.controlGap, gap: metrics.controlGap / 2},
  // Clear of the dotted line above and the group's line below, as a row's text is.
  input: {paddingVertical: metrics.controlGap, gap: metrics.controlGap},
  label: {flex: 1},
  field: {
    flex: 1,
    minHeight: metrics.controlHeight,
    paddingHorizontal: metrics.controlPadding,
    backgroundColor: metrics.paper,
  },
  number: {flex: 0, minWidth: metrics.controlHeight * 2},
});
