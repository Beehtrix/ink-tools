/** The failure a device round arms (#257): Real-Time Text's next recognition fails once, then runs again. */
import {ok} from '@ink-tools/sn-adapter/official';
import {ARMED_FAILURE, armConvertFailure, withArmedFailure} from '../src/faults';

function armedRecognize() {
  const recognize = jest.fn(async (_elements: object[], _size: {width: number; height: number}) => ok('word'));
  return {recognize, wrapped: withArmedFailure(recognize)};
}

test('an armed failure answers before the recognition runs', async () => {
  const {recognize, wrapped} = armedRecognize();
  armConvertFailure();
  expect(await wrapped([], {width: 1404, height: 1872})).toMatchObject({ok: false, message: ARMED_FAILURE});
  expect(recognize).not.toHaveBeenCalled();
});

test('the failure answers once: the next recognition runs again', async () => {
  const {recognize, wrapped} = armedRecognize();
  armConvertFailure();
  await wrapped([], {width: 1404, height: 1872});
  expect(await wrapped([], {width: 1404, height: 1872})).toEqual(ok('word'));
  expect(recognize).toHaveBeenCalledTimes(1);
});

test('with nothing armed the recognition runs as it is', async () => {
  const {recognize, wrapped} = armedRecognize();
  expect(await wrapped([], {width: 1404, height: 1872})).toEqual(ok('word'));
  expect(recognize).toHaveBeenCalledTimes(1);
});
