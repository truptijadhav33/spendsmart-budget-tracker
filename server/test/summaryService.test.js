import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildMonthlySummary,
  calculateCategoryTotals,
  findHighestCategory,
  getDaysInMonth,
} from '../src/services/summaryService.js';

test('getDaysInMonth handles month lengths and leap years', () => {
  assert.equal(getDaysInMonth('2026-02'), 28);
  assert.equal(getDaysInMonth('2024-02'), 29);
  assert.equal(getDaysInMonth('2026-06'), 30);
  assert.equal(getDaysInMonth('2026-12'), 31);
});

test('calculateCategoryTotals includes every category and rounds money', () => {
  const totals = calculateCategoryTotals([
    { category: 'Food', amount: 10.005 },
    { category: 'Food', amount: 20 },
    { category: 'Travel', amount: 0.1 },
    { category: 'Travel', amount: 0.2 },
  ]);

  assert.deepEqual(totals, {
    Food: 30.01,
    Travel: 0.3,
    Study: 0,
    Bills: 0,
    Other: 0,
  });
});

test('findHighestCategory is null without spending and breaks ties by category order', () => {
  assert.equal(findHighestCategory({ Food: 0, Travel: 0, Study: 0, Bills: 0, Other: 0 }), null);
  assert.equal(findHighestCategory({ Food: 50, Travel: 50, Study: 0, Bills: 0, Other: 0 }), 'Food');
  assert.equal(findHighestCategory({ Food: 10, Travel: 20, Study: 80, Bills: 0, Other: 0 }), 'Study');
});

test('budget 6000 and spent 3000 on 10 June gives projected 9000 and At risk', () => {
  const summary = buildMonthlySummary({
    month: '2026-06',
    today: '2026-06-10',
    budget: 6000,
    expenses: [
      { category: 'Food', amount: 2000 },
      { category: 'Travel', amount: 1000 },
    ],
  });

  assert.deepEqual(summary, {
    month: '2026-06',
    today: '2026-06-10',
    budget: 6000,
    totalSpent: 3000,
    categoryTotals: { Food: 2000, Travel: 1000, Study: 0, Bills: 0, Other: 0 },
    highestCategory: 'Food',
    remaining: 3000,
    averageDaily: 300,
    projected: 9000,
    status: 'At risk',
  });
});

test('Over budget takes precedence over At risk', () => {
  const summary = buildMonthlySummary({
    month: '2026-06',
    today: '2026-06-10',
    budget: 6000,
    expenses: [{ category: 'Bills', amount: 7000 }],
  });

  assert.equal(summary.totalSpent, 7000);
  assert.equal(summary.remaining, -1000);
  assert.equal(summary.projected, 21000);
  assert.equal(summary.status, 'Over budget');
});

test('projected equal to budget stays On track and above budget is At risk', () => {
  const onTrack = buildMonthlySummary({
    month: '2026-06',
    today: '2026-06-10',
    budget: 3000,
    expenses: [{ category: 'Food', amount: 1000 }],
  });
  assert.equal(onTrack.averageDaily, 100);
  assert.equal(onTrack.projected, 3000);
  assert.equal(onTrack.status, 'On track');

  const atRisk = buildMonthlySummary({
    month: '2026-06',
    today: '2026-06-10',
    budget: 2999,
    expenses: [{ category: 'Food', amount: 1000 }],
  });
  assert.equal(atRisk.status, 'At risk');
});

test('past months have no forecast but keep average and status', () => {
  const summary = buildMonthlySummary({
    month: '2026-05',
    today: '2026-06-10',
    budget: 6000,
    expenses: [{ category: 'Food', amount: 3000 }],
  });

  assert.equal(summary.averageDaily, 96.77);
  assert.equal(summary.projected, null);
  assert.equal(summary.remaining, 3000);
  assert.equal(summary.status, 'On track');

  const overBudget = buildMonthlySummary({
    month: '2026-05',
    today: '2026-06-10',
    budget: 6000,
    expenses: [{ category: 'Food', amount: 7000 }],
  });
  assert.equal(overBudget.projected, null);
  assert.equal(overBudget.status, 'Over budget');
});

test('future months have no average or forecast', () => {
  const summary = buildMonthlySummary({
    month: '2026-07',
    today: '2026-06-10',
    budget: 6000,
    expenses: [{ category: 'Food', amount: 500 }],
  });

  assert.equal(summary.remaining, 5500);
  assert.equal(summary.averageDaily, null);
  assert.equal(summary.projected, null);
  assert.equal(summary.status, 'On track');

  const overBudget = buildMonthlySummary({
    month: '2026-07',
    today: '2026-06-10',
    budget: 6000,
    expenses: [{ category: 'Food', amount: 7000 }],
  });
  assert.equal(overBudget.averageDaily, null);
  assert.equal(overBudget.projected, null);
  assert.equal(overBudget.status, 'Over budget');
});

test('no budget returns totals only', () => {
  const summary = buildMonthlySummary({
    month: '2026-06',
    today: '2026-06-10',
    budget: null,
    expenses: [{ category: 'Study', amount: 1250 }],
  });

  assert.deepEqual(summary, {
    month: '2026-06',
    today: '2026-06-10',
    budget: null,
    totalSpent: 1250,
    categoryTotals: { Food: 0, Travel: 0, Study: 1250, Bills: 0, Other: 0 },
    highestCategory: 'Study',
    remaining: null,
    averageDaily: null,
    projected: null,
    status: null,
  });
});

test('empty month with a budget reports zero spending and On track', () => {
  const summary = buildMonthlySummary({
    month: '2026-06',
    today: '2026-06-10',
    budget: 6000,
    expenses: [],
  });

  assert.equal(summary.totalSpent, 0);
  assert.equal(summary.highestCategory, null);
  assert.equal(summary.remaining, 6000);
  assert.equal(summary.averageDaily, 0);
  assert.equal(summary.projected, 0);
  assert.equal(summary.status, 'On track');
});
