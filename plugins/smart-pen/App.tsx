import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import {
  PagedColumn,
  ReportBugGroup,
  Choice,
  ChoiceList,
  RowGroup,
  shared,
  SwitchRow,
  TitleBar,
  useArmOnRoot,
  useBackKey,
  useStorageGroup,
  useWorking,
  WorkingStrip,
  type ConfirmAsk,
  type StorageFree,
  type StorageMeasure,
  type Working,
} from '@ink-tools/ui-kit';
import plugin from './PluginConfig.json';
import {armBackKey, closePluginView, confirm} from '@ink-tools/sn-adapter/official';
import {copy} from './src/copy';
import {MODULES} from './src/modules';
import {copy as textCopy} from './src/modules/text/copy';
import type {Spacing, Wait} from './src/modules/text/settings';
import {copy as shapesCopy} from './src/modules/shapes/copy';
import type {ShapeKind} from './src/modules/shapes/recognize';
import {MIN_SIZE_CHOICES_MM} from './src/modules/shapes/settings';
import {getSettings, saveSettings} from './src/profile';
import {applySettings} from './src/runtime';
import {DEFAULT_PEN_SETTINGS, type PenSettings} from './src/settings';
import {copy as gestureCopy} from './src/modules/gestures/copy';
import {
  GESTURES,
  TOOL_ACTIONS,
  type ToolAction,
} from './src/modules/gestures/settings';
import {describeCheck, type GestureCheck} from './src/modules/gestures/requirement';
import {checkForSettings} from './src/modules/gestures/live';
import {penLog, working as deviceWorking} from './src/working';
import {freePenStorage, measurePenStorage, PEN_PLACE_LABELS} from './src/storage';

const SPACINGS: Choice<Spacing>[] = [
  {value: 'tight', label: textCopy['value.tight']},
  {value: 'normal', label: textCopy['value.normal']},
  {value: 'wide', label: textCopy['value.wide']},
];
const WAITS: Choice<Wait>[] = [
  {value: 'short', label: textCopy['value.short']},
  {value: 'normal', label: textCopy['value.normal']},
  {value: 'long', label: textCopy['value.long']},
];
/** The five shapes in the order #253 names them. */
const SHAPES: ShapeKind[] = ['triangle', 'circle', 'square', 'rect', 'arrow'];
const SIZES = MIN_SIZE_CHOICES_MM.map(mm => ({
  value: mm,
  label: shapesCopy['value.mm'].replace('{mm}', String(mm)),
}));

const TOOL_CHOICES: Choice<ToolAction>[] = TOOL_ACTIONS.map(action => ({
  value: action,
  label: gestureCopy[`action.${action}`],
}));

/** A button's failure holds the view on ui-kit's Error state until Close (#257); else Settings. */
/** sn-adapter's Back key module, as `SmartPenFilesPackage.java` registers it (#300). */
export const BACK_MODULE = 'SmartPenBack';

export default function App(props: SettingsProps & {working?: Working}) {
  const {working = deviceWorking, ...settings} = props;
  // Back stays in the view and never reaches the note behind it (#300).
  useArmOnRoot(rootTag => armBackKey(BACK_MODULE, rootTag));
  if (useWorking(working)) {
    return <WorkingStrip working={working} />;
  }
  return <Settings {...settings} />;
}

type SettingsProps = {
  /** Closes the plugin view; tests pass a fake. */
  close?: () => void;
  /** The settings store and the runtime; tests pass fakes. */
  load?: () => Promise<PenSettings>;
  save?: (next: PenSettings) => Promise<void>;
  apply?: (next: PenSettings) => Promise<void>;
  /** What Gestures need, checked as the view opens; tests pass a fake. */
  checkGestures?: () => Promise<GestureCheck>;
  /** The Storage group's measure, free and confirm dialog (#645); tests pass fakes. */
  measureStorage?: StorageMeasure;
  freeStorage?: StorageFree;
  ask?: ConfirmAsk;
};

/**
 * Smart Pen's Settings view (#305), every size and colour from the shared ui-kit (#93): one switch
 * per module, then the settings of each module that is on. A switch starts or stops its module at
 * once and is written to the settings file, so it survives a restart; a change that fails to start
 * or to save is put back and said under the switches, and a settings file that cannot be read shows
 * the defaults with a note. The title bar's × closes the
 * view, since Back never reaches it on the Manta (#204, #266); Back still closes it on a host that
 * sends the key.
 */
function Settings({
  close = () => closePluginView(),
  load = getSettings,
  save = saveSettings,
  apply = applySettings,
  checkGestures: check = checkForSettings,
  measureStorage = measurePenStorage,
  freeStorage = freePenStorage,
  ask = confirm,
}: SettingsProps) {
  useBackKey(close);
  const [settings, setLocal] = useState<PenSettings | null>(null);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [gestureCheck, setGestureCheck] = useState<GestureCheck | null>(null);
  // One log line per open once the settings read and the Gestures check have both settled, timed
  // from the view's mount, with each step's own time, so a device round names the slow one (#686).
  const mounted = useRef(Date.now());
  const readyLogged = useRef(false);
  const stepMs = useRef<{load?: number; check?: number}>({});
  useEffect(() => {
    let live = true;
    check().then(
      answer => {
        stepMs.current.check = Date.now() - mounted.current;
        if (live) {
          setGestureCheck(answer);
        }
      },
      error => {
        stepMs.current.check = Date.now() - mounted.current;
        if (live) {
          setGestureCheck({kind: 'failed', reason: String(error)});
        }
      },
    );
    return () => {
      live = false;
    };
  }, [check]);
  const gestureNeeds = describeCheck(gestureCheck);
  useEffect(() => {
    if (settings !== null && gestureCheck !== null && !readyLogged.current) {
      readyLogged.current = true;
      const {load: loadMs, check: checkMs} = stepMs.current;
      console.log(
        `SmartPen: settings ready in ${Date.now() - mounted.current} ms ` +
          `(settings read ${loadMs} ms, Gestures check ${checkMs} ms)`,
      );
    }
  }, [settings, gestureCheck]);
  useEffect(() => {
    let live = true;
    load().then(
      loaded => {
        stepMs.current.load = Date.now() - mounted.current;
        if (live) {
          setLocal(loaded);
        }
      },
      error => {
        stepMs.current.load = Date.now() - mounted.current;
        console.log(`SmartPen: load: ${String(error)}`);
        if (live) {
          setLocal(DEFAULT_PEN_SETTINGS);
          setProblem(copy['settings.loadFailed']);
        }
      },
    );
    return () => {
      live = false;
    };
  }, [load]);
  const change = (next: PenSettings) => {
    const before = settings;
    setLocal(next);
    setProblem(undefined);
    Promise.all([apply(next), save(next)]).catch(error => {
      console.log(`SmartPen: apply or save: ${String(error)}`);
      setLocal(before);
      setProblem(copy['settings.changeFailed']);
    });
  };
  // A RowGroup element, so the column splits its rows over pages (#645).
  const storage = useStorageGroup({
    tool: copy.title,
    measure: measureStorage,
    free: freeStorage,
    ask,
    places: PEN_PLACE_LABELS,
    log: penLog,
  });
  return (
    <View style={shared.screen}>
      <TitleBar title={copy.title} onClose={close} />
      {/*
        The groups own the space above them, so they sit in a container with none (#275); it
        pages, since the rows outgrow the Nomad's window and the turned Manta's (#284, #548). Until the
        settings file is read the module switches show their defaults, grey and not acting, as Lasso
        Actions' do, so a press never writes over a file not yet read; each module's settings
        follow once it is read (owner D101 A, #528).
      */}
      <PagedColumn>
        <RowGroup caption={copy['settings.modules']} note={problem}>
          {MODULES.map(row => (
            <SwitchRow
              key={row.id}
              title={row.title}
              subtitle={row.note}
              value={(settings ?? DEFAULT_PEN_SETTINGS).modules[row.id]}
              disabled={settings === null}
              onChange={on =>
                settings &&
                change({
                  ...settings,
                  modules: {...settings.modules, [row.id]: on},
                })
              }
            />
          ))}
        </RowGroup>
        {settings && (
          <>
            {settings.modules.text && (
              <>
                <RowGroup caption={copy['module.text']}>
                  <SwitchRow
                    title={textCopy['settings.start']}
                    value={settings.text.startOn}
                    onChange={startOn =>
                      change({...settings, text: {...settings.text, startOn}})
                    }
                  />
                </RowGroup>
                <ChoiceList
                  title={textCopy['settings.spacing']}
                  choices={SPACINGS}
                  value={settings.text.spacing}
                  onChange={spacing =>
                    change({...settings, text: {...settings.text, spacing}})
                  }
                />
                <ChoiceList
                  title={textCopy['settings.wait']}
                  choices={WAITS}
                  value={settings.text.wait}
                  onChange={wait =>
                    change({...settings, text: {...settings.text, wait}})
                  }
                />
                <RowGroup
                  caption={textCopy['settings.font']}
                  note={textCopy['settings.fontNote']}
                />
              </>
            )}
            {settings.modules.shapes && (
              <>
                <ChoiceList
                  title={shapesCopy['settings.minSize']}
                  choices={SIZES}
                  value={settings.shapes.minSizeMm}
                  onChange={minSizeMm =>
                    change({
                      ...settings,
                      shapes: {...settings.shapes, minSizeMm},
                    })
                  }
                  note={shapesCopy['settings.minSizeNote']}
                />
                <RowGroup caption={shapesCopy['settings.shapes']}>
                  {SHAPES.map(kind => (
                    <SwitchRow
                      key={kind}
                      title={shapesCopy[`shape.${kind}`]}
                      value={settings.shapes.shapes[kind]}
                      onChange={on =>
                        change({
                          ...settings,
                          shapes: {
                            ...settings.shapes,
                            shapes: {...settings.shapes.shapes, [kind]: on},
                          },
                        })
                      }
                    />
                  ))}
                </RowGroup>
              </>
            )}
            {settings.modules.gestures && (
              <>
                {/*
                What Gestures need, before first use and as the reason they are off (#245, #270).
              */}
                <RowGroup
                  caption={gestureCopy['settings.gestures']}
                  note={[gestureNeeds.what, ...gestureNeeds.steps]}
                />
                {GESTURES.map(gesture => (
                  <ChoiceList
                    key={gesture}
                    title={gestureCopy[`gesture.${gesture}`]}
                    choices={TOOL_CHOICES}
                    value={settings.gestures[gesture]}
                    // Only a met check lets a gesture be chosen: while it is checked, unmet or
                    // failed, the lists are grey and do not act (#270).
                    disabled={gestureCheck?.kind !== 'met'}
                    onChange={action =>
                      change({
                        ...settings,
                        gestures: {...settings.gestures, [gesture]: action},
                      })
                    }
                  />
                ))}
              </>
            )}
          </>
        )}
        {storage}
        <ReportBugGroup config={plugin} />
      </PagedColumn>
    </View>
  );
}
