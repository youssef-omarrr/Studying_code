// Example unit test for node:test. Run with: node --test
// Files must end in .test.js so node --test finds them.
// This file uses ES modules (import). For a CommonJS project, use:
//   const { test, describe } = require('node:test');
//   const assert = require('node:assert/strict');
//   const { getExcuse, excuses } = require('../src/excuses.js');

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { getExcuse, excuses } from '../src/excuses.js';

describe('getExcuse', () => {
  // Happy path
  test('returns an excuse for a valid index', () => {
    assert.equal(getExcuse(1), excuses[1]);
  });

  // Edge case: first index (catches the index + 1 bug)
  test('getExcuse(0) returns the first excuse', () => {
    assert.equal(getExcuse(0), excuses[0]);
  });

  // Edge case: last index (boundary)
  test('returns the last excuse for the last index', () => {
    assert.equal(getExcuse(excuses.length - 1), excuses.at(-1));
  });

  // Not found: one past the end
  test('throws RangeError when the index is past the end', () => {
    assert.throws(() => getExcuse(excuses.length), RangeError);
  });

  // Invalid input
  test('throws TypeError when the index is not an integer', () => {
    assert.throws(() => getExcuse('1'), TypeError);
    assert.throws(() => getExcuse(1.5), TypeError);
    assert.throws(() => getExcuse(undefined), TypeError);
  });

  // Edge case: negative index
  test('throws RangeError for a negative index', () => {
    assert.throws(() => getExcuse(-1), RangeError);
  });
});
