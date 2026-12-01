/** Smart Pen's timers run on its native ticks, which keep going with no view open (#298). */
import {readdirSync, readFileSync} from 'fs';
import {join} from 'path';
import {oneShot} from '../src/ticks';

function fakeTicks() {
  const running = new Map<number, () => void>();
  let next = 1;
  return {
    running,
    setInterval: (fn: () => void) => {
      running.set(next, fn);
      return next++;
    },
    clearInterval: (handle: unknown) => {
      running.delete(handle as number);
    },
    tick: () => [...running.values()].forEach(fn => fn()),
  };
}

test('a one-shot runs once on the ticks, then stops its interval', () => {
  const ticks = fakeTicks();
  const run = jest.fn();
  oneShot(ticks).set(run, 300);
  ticks.tick();
  ticks.tick();
  expect(run).toHaveBeenCalledTimes(1);
  expect(ticks.running.size).toBe(0);
});

test('a cleared one-shot never runs', () => {
  const ticks = fakeTicks();
  const run = jest.fn();
  const timer = oneShot(ticks);
  timer.clear(timer.set(run, 300));
  ticks.tick();
  expect(run).not.toHaveBeenCalled();
});

test('no Smart Pen runtime file starts a JS timer, which stops with no view open', () => {
  const root = join(__dirname, '..');
  const files = [
    'index.js',
    'App.tsx',
    ...readdirSync(join(root, 'src'), {recursive: true, encoding: 'utf8'})
      .filter(file => /\.tsx?$/.test(file))
      .map(file => join('src', file)),
  ];
  const timers = files.filter(file =>
    /(?<![\w.])(?:setTimeout|setInterval)\(/.test(readFileSync(join(root, file), 'utf8')),
  );
  expect(timers).toEqual([]);
});
