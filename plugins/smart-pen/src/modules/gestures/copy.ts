/** Every user-facing string of Smart Pen's Gestures module (#270). English only; never inline in components (#93). */
export const copy = {
  'settings.gestures': 'Gestures',
  'settings.needs':
    'Gestures need a Handwriting Language build that includes its accessibility service, with the service on, and Read Files and Modify Files for Smart Pen.',
  'settings.unavailable': 'Gestures are unavailable: {missing}.',
  'settings.checkFailed':
    'Could not check what Gestures need, so they are off. Open this view again to check again.',
  'missing.files': 'Smart Pen cannot read and modify files',
  'missing.service': 'the Handwriting Language accessibility service is not running',
  'step.files': 'Allow Read Files and Modify Files for Smart Pen.',
  'step.service':
    'The current Handwriting Language release leaves its accessibility service out. Install a build that includes it, then open Settings, then Accessibility, then Handwriting Language, and turn on Use Handwriting Language.',
  'gesture.doubleTap': 'Double tap',
  'gesture.tripleTap': 'Triple tap',
  'gesture.twoFingerTap': 'Two-finger tap',
  'gesture.threeFingerTap': 'Three-finger tap',
  'action.pen1': 'Pen 1',
  'action.pen2': 'Pen 2',
  'action.pen3': 'Pen 3',
  'action.eraser1': 'Eraser 1',
  'action.eraser2': 'Eraser 2',
  'action.lasso': 'Lasso',
  'action.undo': 'Undo',
  'action.redo': 'Redo',
  'action.none': 'Nothing',
} as const;
