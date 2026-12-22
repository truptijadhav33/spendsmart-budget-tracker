import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateSafeDailyLimit,
  getDaysLeftInMonth,
} from '../src/services/safeDailyLimitService.js';

test('getDaysLeftInMonth includes today and handles the last day', () => {
  assert.equal(getDaysLeftInMonth('2026-12', '2026-12-22'), 10);
  assert.equal(getDaysLeftInMonth('2026-12', '2026-12-31'), 1);
  assert.equal(getDaysLeftInMonth('2026-02', '2026-02-28'), 1);
  assert.equal(getDaysLeftInMonth('2024-02', '2024-02-01'), 29);
});

test('remaining 3000, 10 days left and price 2000 drops the limit from 300 to 100', () => {
  const result = calculateSafeDailyLimit({
    month: '2026-12',
    today: '2026-12-22',
    price: 2000,
    remaining: 3000,
  });

  assert.deepEqual(result, {
    month: '2026-12',
    today: '2026-12-22',
    price: 2000,
    remaining: 3000,
    daysLeft: 10,
    limitBefore: 300,
    limitAfter: 100,
    overBudgetBy: 0,
    exceedsRemainingBy: 0,
  });
});

test('last day uses a single day for the limit', () => {
  const result = calculateSafeDailyLimit({
    month: '2026-12',
    today: '2026-12-31',
    price: 2000,
    remaining: 3000,
  });

  assert.equal(result.daysLeft, 1);
  assert.equal(result.limitBefore, 3000);
  assert.equal(result.limitAfter, 1000);
});

test('a price above remaining reports how much it exceeds and the negative limit', () => {
  const result = calculateSafeDailyLimit({
    month: '2026-12',
    today: '2026-12-22',
    price: 4000,
    remaining: 3000,
  });

  assert.equal(result.limitBefore, 300);
  assert.equal(result.limitAfter, -100);
  assert.equal(result.exceedsRemainingBy, 1000);
  assert.equal(result.overBudgetBy, 0);
});

test('an already over-budget month reports the overage and negative limits', () => {
  const result = calculateSafeDailyLimit({
    month: '2026-12',
    today: '2026-12-22',
    price: 500,
    remaining: -2000,
  });

  assert.equal(result.limitBefore, -200);
  assert.equal(result.limitAfter, -250);
  assert.equal(result.overBudgetBy, 2000);
  assert.equal(result.exceedsRemainingBy, 0);
});

test('limits round to two decimals and a price equal to remaining leaves zero', () => {
  const rounded = calculateSafeDailyLimit({
    month: '2026-06',
    today: '2026-06-28',
    price: 100,
    remaining: 1000,
  });

  assert.equal(rounded.daysLeft, 3);
  assert.equal(rounded.limitBefore, 333.33);
  assert.equal(rounded.limitAfter, 300);

  const exact = calculateSafeDailyLimit({
    month: '2026-12',
    today: '2026-12-22',
    price: 3000,
    remaining: 3000,
  });

  assert.equal(exact.limitAfter, 0);
  assert.equal(exact.exceedsRemainingBy, 0);
});
