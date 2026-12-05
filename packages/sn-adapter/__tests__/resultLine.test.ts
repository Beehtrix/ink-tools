/** `resultLine` is every plugin's one log line for a host call (#710's DRY finding). */
import {resultLine} from '../src/official';

test('an ok call reads ok, a failure names its code and message', () => {
  expect(resultLine('register Send', {ok: true, value: true})).toBe('register Send: ok');
  expect(resultLine('register Send', {ok: false, code: 1503, message: 'no permission'})).toBe(
    'register Send failed: 1503 no permission',
  );
});
