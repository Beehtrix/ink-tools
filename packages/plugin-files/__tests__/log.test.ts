import {
  brief,
  captureConsole,
  log,
  logged,
  logLines,
  onLog,
  startLog,
  PERSON_TIMEOUT_MS,
} from '../src/log';
import {TIMEOUT_CODE} from '@ink-tools/sn-adapter/official';

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => {});
  startLog();
});
afterEach(() => jest.restoreAllMocks());

describe('the call log', () => {
  it('records each call with its answer', async () => {
    await logged('getPageSize', () =>
      Promise.resolve({ok: true as const, value: {width: 1920}}),
    );
    await logged('getPageSize', () =>
      Promise.resolve({
        ok: false as const,
        code: 1503,
        message: 'no FILE:READ',
      }),
    );
    const lines = logLines();
    expect(lines[1]).toMatch(
      /^\+\d+ms getPageSize -> ok \{"width":1920\} \(\d+ ms\)$/,
    );
    expect(lines[3]).toMatch(/getPageSize -> error 1503: no FILE:READ/);
  });

  it('starts empty on each run', () => {
    log('a');
    startLog();
    expect(logLines()).toEqual([]);
  });

  it('cuts long values', () => {
    expect(brief('x'.repeat(10), 5)).toBe('"xxxx…(12)');
  });
});

describe('live log and timeouts (#11)', () => {
  it('tells listeners about each line and stops on request', () => {
    const seen: number[] = [];
    const stop = onLog(lines => seen.push(lines.length));
    log('a');
    log('b');
    stop();
    log('c');
    expect(seen).toEqual([1, 2]);
  });

  it('logs the start of a call and fails a call that never answers', async () => {
    jest.useFakeTimers();
    try {
      const pending = logged(
        'downloadToFile',
        () => new Promise<never>(() => {}),
        1000,
      );
      expect(logLines()[0]).toMatch(/downloadToFile …$/);
      await jest.advanceTimersByTimeAsync(1000);
      expect(await pending).toEqual({
        ok: false,
        code: TIMEOUT_CODE,
        message: 'TIMEOUT: no answer in 1000 ms',
      });
      expect(logLines()[1]).toMatch(/downloadToFile -> error -3: TIMEOUT/);
    } finally {
      jest.useRealTimers();
    }
  });

  it('gives a dialog minutes, not seconds (build 0.1.0 (10))', async () => {
    jest.useFakeTimers();
    try {
      let answer!: (value: {ok: true; value: number}) => void;
      const pending = logged(
        'requestPermission',
        () =>
          new Promise<{ok: true; value: number}>(resolve => (answer = resolve)),
        PERSON_TIMEOUT_MS,
      );
      await jest.advanceTimersByTimeAsync(60000);
      answer({ok: true, value: 2});
      expect(await pending).toEqual({ok: true, value: 2});
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('the console copy (#766)', () => {
  /** A console of its own, so the test never touches Jest's. */
  function fakeConsole() {
    const printed: unknown[][] = [];
    const write = (...args: unknown[]) => {
      printed.push(args);
    };
    return {target: {log: write, warn: write, error: write} as unknown as Console, printed};
  }

  it('keeps each console line in the run log and still prints it once', () => {
    const {target, printed} = fakeConsole();
    const release = captureConsole(target);
    try {
      target.log('Relay: send: to Mac');
      target.warn('Retouch:', {code: 3});
      target.error(new Error('boom'));
      expect(printed).toHaveLength(3);
      const kept = logLines();
      expect(kept[0]).toMatch(/^\+\d+ms Relay: send: to Mac$/);
      expect(kept[1]).toMatch(/Retouch: \{"code":3\}$/);
      expect(kept[2]).toMatch(/Error: boom$/);
    } finally {
      release();
    }
  });

  it('prints a log() line once, not again through the copy', () => {
    const {target, printed} = fakeConsole();
    const release = captureConsole(target);
    try {
      log('settings: read');
      expect(printed).toHaveLength(1);
      expect(logLines()).toHaveLength(1);
    } finally {
      release();
    }
  });

  it('copies once when called twice', () => {
    const {target} = fakeConsole();
    const release = captureConsole(target);
    try {
      captureConsole(target)();
      target.log('one line');
      expect(logLines()).toHaveLength(1);
    } finally {
      release();
    }
  });
});
