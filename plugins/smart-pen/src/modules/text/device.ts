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
  // A failure inkctl armed for a device round answers first, once (#257); Convert to Text moved to
  // Lasso Actions (#306), so Real-Time Text's word conversion is the one it fails.
  recognizeElements: withArmedFailure(recognizeElements),
  getElements,
  createTextBox,
  batchUpdatePageElements: (nums, elements, page) =>
    batchUpdatePageElements(nums, elements, page),
  now: () => Date.now(),
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: timer => clearTimeout(timer as ReturnType<typeof setTimeout>),
  log,
};

export const DEVICE_UNDO: UndoHost = {
  getCurrentFilePath,
  getCurrentPageNum,
  getElements,
  rebuildStroke: saved => rebuildStroke(saved, createElement),
  batchUpdatePageElements: (nums, elements, page) =>
    batchUpdatePageElements(nums, elements, page),
  recycleElement,
  log,
};
