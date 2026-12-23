import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getMonthRange,
  isValidMoneyAmount,
  validatePriceCheckInput,
} from '../src/utils/validators.js';
import { getDaysLeftInMonth } from '../src/services/safeDailyLimitService.js';
import { buildMonthlySummary } from '../src/services/summaryService.js';

const NOW = new Date('2026-12-22T12:00:00');

test('getMonthRange returns the first and last real calendar day', () => {
  assert.deepEqual(getMonthRange('2026-12'), {
    start: '2026-12-01',
    end: '2026-12-31',
  });
  assert.deepEqual(getMonthRange('2024-02'), {
    start: '2024-02-01',
    end: '2024-02-29',
  });
  assert.throws(() => getMonthRange('2026-13'), /YYYY-MM/);
  assert.throws(() => getMonthRange('2026-12-extra'), /YYYY-MM/);
  assert.throws(() => getMonthRange(''), /YYYY-MM/);
});

test('validatePriceCheckInput requires the server current month and allows a one-day tolerance', () => {
  assert.deepEqual(
    validatePriceCheckInput(
      { month: '2026-12', today: '2026-12-22', price: 100.25 },
      NOW,
    ),
    { month: '2026-12', today: '2026-12-22', price: 100.25 },
  );
  assert.equal(
    validatePriceCheckInput(
      { month: '2026-12', today: '2026-12-23', price: 100 },
      NOW,
    ).today,
    '2026-12-23',
  );
  assert.equal(
    validatePriceCheckInput(
      { month: '2026-12', today: '2026-12-21', price: 100 },
      NOW,
    ).today,
    '2026-12-21',
  );

  const invalidBodies = [
    { month: '2020-01', today: '2020-01-15', price: 100 },
    { month: '2026-12', today: '2026-12-24', price: 100 },
    { month: '2026-12', today: '2026-12-20', price: 100 },
    { month: '2026-12', today: '2026-12-22', price: 0.004 },
    { month: '2026-12', today: '2026-12-22', price: 1_000_000_000.01 },
  ];

  for (const body of invalidBodies) {
    assert.throws(() => validatePriceCheckInput(body, NOW));
  }
});

test('money validation enforces positive finite values, two decimals and an upper bound', () => {
  assert.equal(isValidMoneyAmount(0.01), true);
  assert.equal(isValidMoneyAmount(0.29), true);
  assert.equal(isValidMoneyAmount(1_000_000_000), true);
  assert.equal(isValidMoneyAmount(0), false);
  assert.equal(isValidMoneyAmount(-1), false);
  assert.equal(isValidMoneyAmount(0.004), false);
  assert.equal(isValidMoneyAmount(1.005), false);
  assert.equal(isValidMoneyAmount(1_000_000_000.01), false);
  assert.equal(isValidMoneyAmount(Infinity), false);
  assert.equal(isValidMoneyAmount('100'), false);
});

test('services reject malformed month and date inputs', () => {
  assert.throws(() => getDaysLeftInMonth('2026-13', '2026-12-22'));
  assert.throws(() => getDaysLeftInMonth('2026-12', '2026-12-32'));
  assert.throws(() => getDaysLeftInMonth('2026-12', '2026-11-22'));
  assert.throws(() =>
    buildMonthlySummary({ month: '2026-13', today: '2026-12-22', budget: 100 }),
  );
  assert.throws(() =>
    buildMonthlySummary({ month: '2026-12', today: 'not-a-date', budget: 100 }),
  );
});
