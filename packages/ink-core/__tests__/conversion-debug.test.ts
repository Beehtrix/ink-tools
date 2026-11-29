/** The conversion's device-round probes are off at rest (#625). */
import * as conversion from '../src/conversion';

test('every debug switch of the shared conversion code is off at rest', () => {
  expect(Object.values(conversion.DEBUG_OFF).every(on => on === false)).toBe(true);
  // A probe hard-set on as an exported LOG_ constant, as the three were, fails here too.
  const switches = Object.entries(conversion).filter(([name, value]) => /^LOG_/.test(name) && (value as unknown) === true);
  expect(switches).toEqual([]);
});

test('a Converter made without a debug choice takes DEBUG_OFF', () => {
  const converter = new conversion.Converter({} as never, conversion.DEFAULT_WORD_OPTIONS);
  expect((converter as unknown as {debug: conversion.ConvertDebug}).debug).toBe(conversion.DEBUG_OFF);
});
