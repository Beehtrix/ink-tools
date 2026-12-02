/** The tablet's side of the conversion and the undo: every SDK call through sn-adapter (#101). */
import {
  batchUpdatePageElements,
  createElement,
  createTextBox,
  readEmrRange,
  getCurrentFilePath,
  getCurrentPageNum,
  getElements,
  getPageSize,
  onMotion,
  onPenUp,
  rebuildStroke,
  reloadFile,
  recognizeElements,
  recycleElement,
  saveStroke,
  strokePoints,
  strokeTimes,
} from '@ink-tools/sn-adapter/official';
import {type ConvertHost, type UndoHost} from '@ink-tools/ink-core/conversion';
import {withArmedFailure} from '../../faults';
import {NATIVE_ONE_SHOT} from '../../ticks';

const log = (line: string) => console.log(`SmartPen: text: ${line}`);

export const DEVICE_CONVERT: ConvertHost = {
  onPenUp,
  onMotion,
  reloadFile,
  strokePoints,
  strokeTimes,
  saveStroke,
  recycleElement,
  getCurrentFilePath,
  getCurrentPageNum,
  getPageSize,
  readEmrRange,
  // A failure inkctl armed for a device round answers first, once (#257): Real-Time Text's word
  // conversion is the one it fails.
  recognizeElements: withArmedFailure(recognizeElements),
  getElements,
  createTextBox,
  batchUpdatePageElements: (nums, elements, page) =>
    batchUpdatePageElements(nums, elements, page),
  now: () => Date.now(),
  // The idle timer runs while the pen writes, with no view open: on the native ticks (#298).
  setTimer: NATIVE_ONE_SHOT.set,
  clearTimer: NATIVE_ONE_SHOT.clear,
  log,
};

export const DEVICE_UNDO: UndoHost = {
  getCurrentFilePath,
  getCurrentPageNum,
  getElements,
  rebuildStroke: saved => rebuildStroke(saved, createElement),
  createTextBox,
  batchUpdatePageElements: (nums, elements, page) =>
    batchUpdatePageElements(nums, elements, page),
  recycleElement,
  log,
};
