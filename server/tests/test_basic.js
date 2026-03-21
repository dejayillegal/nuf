const test = require('node:test');
const assert = require('node:assert/strict');
const { assertValidPurchaseInput } = require('../actions');

test('assertValidPurchaseInput accepts valid values', () => {
  assert.doesNotThrow(() => assertValidPurchaseInput(0, 100));
  assert.doesNotThrow(() => assertValidPurchaseInput(27, 1));
});

test('assertValidPurchaseInput rejects invalid property index', () => {
  assert.throws(() => assertValidPurchaseInput(-1, 100), /invalid property index/);
  assert.throws(() => assertValidPurchaseInput(28, 100), /invalid property index/);
  assert.throws(() => assertValidPurchaseInput(0.1, 100), /invalid property index/);
});

test('assertValidPurchaseInput rejects invalid price', () => {
  assert.throws(() => assertValidPurchaseInput(2, 0), /invalid price/);
  assert.throws(() => assertValidPurchaseInput(2, -10), /invalid price/);
  assert.throws(() => assertValidPurchaseInput(2, Number.NaN), /invalid price/);
});
