/** Account Sync's copy follows the Settings standard (#772, #779). */
import {copy} from '../src/copy';

test('no copy value joins its parts with «·»: a status says two sentences instead (#779)', () => {
  expect(Object.entries(copy).filter(([, value]) => value.includes('·'))).toEqual([]);
});
