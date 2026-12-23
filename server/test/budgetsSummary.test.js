import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Budget } from '../src/models/Budget.js';
import { Expense } from '../src/models/Expense.js';
import {
  assertErrorResponse,
  createApiHelpers,
  createTestDatabaseUri,
  createTestServer,
  sendJson,
} from './testHelpers.js';

const TEST_URI = createTestDatabaseUri('budgets');
const { start, stop, request } = createTestServer();
const { validExpense, postExpense, putBudget, getSummary } = createApiHelpers(request, {
  defaultExpenseDate: '2026-06-10',
});

before(async () => {
  await connectDB(TEST_URI);
  await mongoose.connection.dropDatabase();
  await start();
});

beforeEach(async () => {
  await Promise.all([Expense.deleteMany({}), Budget.deleteMany({})]);
});

after(async () => {
  await stop();

  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }

  await disconnectDB();
});

test('PUT creates and updates a monthly budget and GET reads it', async () => {
  const missing = await request('/api/budgets?month=2026-06');
  assertErrorResponse(missing, 404);

  const created = await request(
    '/api/budgets',
    sendJson('PUT', { month: '2026-06', amount: 6000 }),
  );
  assert.equal(created.status, 200);
  assert.match(created.body._id, /^[0-9a-f]{24}$/);
  assert.equal(created.body.month, '2026-06');
  assert.equal(created.body.amount, 6000);
  assert.equal('__v' in created.body, false);

  const read = await request('/api/budgets?month=2026-06');
  assert.equal(read.status, 200);
  assert.equal(read.body.amount, 6000);

  const updated = await putBudget('2026-06', 7500.5);
  assert.equal(updated._id, created.body._id);
  assert.equal(updated.amount, 7500.5);
  assert.equal(await Budget.countDocuments({ month: '2026-06' }), 1);

  const stored = await Budget.findOne({ month: '2026-06' }).lean();
  assert.equal(stored.amount, 7500.5);

  const otherMonth = await request('/api/budgets?month=2026-07');
  assertErrorResponse(otherMonth, 404);
});

test('budgets reject invalid input and query parameters', async () => {
  await putBudget('2026-06', 6000);

  const invalidBudgets = [
    { month: '2026-06' },
    { amount: 6000 },
    { month: '2026-6', amount: 6000 },
    { month: '2026-13', amount: 6000 },
    { month: 'June 2026', amount: 6000 },
    { month: 202606, amount: 6000 },
    { month: '2026-06', amount: 0 },
    { month: '2026-06', amount: -10 },
    { month: '2026-06', amount: 0.004 },
    { month: '2026-06', amount: 1_000_000_000.01 },
    { month: '2026-06', amount: '6000' },
    { month: '2026-06', amount: null },
    { month: '2026-06', amount: 6000, note: 'extra' },
    { month: '2026-06', amount: 6000, _id: '64b7f0c2a1b2c3d4e5f60718' },
  ];

  for (const budget of invalidBudgets) {
    const response = await request('/api/budgets', sendJson('PUT', budget));
    assertErrorResponse(response, 400);
  }

  for (const nonObjectBody of [[], 'text', 42]) {
    const response = await request('/api/budgets', sendJson('PUT', nonObjectBody));
    assertErrorResponse(response, 400);
  }

  const missingBody = await request('/api/budgets', { method: 'PUT' });
  assertErrorResponse(missingBody, 400);

  const invalidPaths = [
    '/api/budgets',
    '/api/budgets?month=',
    '/api/budgets?month=2026-1',
    '/api/budgets?month=2026-13',
    '/api/budgets?month=2026-06&month=2026-07',
    '/api/budgets?month=2026-06&extra=true',
    '/api/budgets?foo=bar',
  ];

  for (const path of invalidPaths) {
    const response = await request(path);
    assertErrorResponse(response, 400);
  }

  const stored = await Budget.find({}).lean();
  assert.equal(stored.length, 1);
  assert.equal(stored[0].amount, 6000);
});

test('summary returns the June 10 example: projected 9000 and At risk', async () => {
  await putBudget('2026-06', 6000);
  await postExpense(validExpense({ title: 'Groceries', amount: 2000, category: 'Food', date: '2026-06-01' }));
  await postExpense(validExpense({ title: 'Bus pass', amount: 1000, category: 'Travel', date: '2026-06-09' }));
  await postExpense(validExpense({ title: 'May lunch', amount: 500, category: 'Food', date: '2026-05-31' }));
  await postExpense(validExpense({ title: 'July lunch', amount: 500, category: 'Food', date: '2026-07-01' }));

  const response = await getSummary('2026-06', '2026-06-10');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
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

test('summary prefers Over budget and uses projected for At risk', async () => {
  await putBudget('2026-06', 6000);
  await postExpense(validExpense({ amount: 7000, category: 'Bills' }));

  const overBudget = await getSummary('2026-06', '2026-06-10');
  assert.equal(overBudget.status, 200);
  assert.equal(overBudget.body.totalSpent, 7000);
  assert.equal(overBudget.body.remaining, -1000);
  assert.equal(overBudget.body.projected, 21000);
  assert.equal(overBudget.body.status, 'Over budget');

  await Expense.deleteMany({});
  await putBudget('2026-06', 3000);
  await postExpense(validExpense({ amount: 1000 }));

  const onTrack = await getSummary('2026-06', '2026-06-10');
  assert.equal(onTrack.body.projected, 3000);
  assert.equal(onTrack.body.status, 'On track');

  await putBudget('2026-06', 2999);
  const atRisk = await getSummary('2026-06', '2026-06-10');
  assert.equal(atRisk.body.status, 'At risk');
});

test('summary includes expenses on the last day of the month', async () => {
  await putBudget('2026-12', 3100);
  await postExpense(validExpense({ amount: 100, date: '2026-12-31' }));
  await postExpense(validExpense({ amount: 50, date: '2027-01-01' }));

  const response = await getSummary('2026-12', '2026-12-31');

  assert.equal(response.status, 200);
  assert.equal(response.body.totalSpent, 100);
  assert.equal(response.body.averageDaily, 3.23);
  assert.equal(response.body.projected, 100);
  assert.equal(response.body.remaining, 3000);
});

test('summary handles past and future months', async () => {
  await putBudget('2026-05', 6000);
  await postExpense(validExpense({ amount: 3000, date: '2026-05-15' }));

  const past = await getSummary('2026-05', '2026-06-10');
  assert.equal(past.status, 200);
  assert.equal(past.body.remaining, 3000);
  assert.equal(past.body.averageDaily, 96.77);
  assert.equal(past.body.projected, null);
  assert.equal(past.body.status, 'On track');

  await putBudget('2026-07', 6000);
  await postExpense(validExpense({ amount: 500, date: '2026-07-04' }));

  const future = await getSummary('2026-07', '2026-06-10');
  assert.equal(future.status, 200);
  assert.equal(future.body.remaining, 5500);
  assert.equal(future.body.averageDaily, null);
  assert.equal(future.body.projected, null);
  assert.equal(future.body.status, 'On track');
});

test('summary without a budget returns totals only', async () => {
  await putBudget('2026-07', 5000);
  await postExpense(validExpense({ amount: 1200, category: 'Food' }));
  await postExpense(validExpense({ amount: 800, category: 'Travel' }));

  const response = await getSummary('2026-06', '2026-06-10');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    month: '2026-06',
    today: '2026-06-10',
    budget: null,
    totalSpent: 2000,
    categoryTotals: { Food: 1200, Travel: 800, Study: 0, Bills: 0, Other: 0 },
    highestCategory: 'Food',
    remaining: null,
    averageDaily: null,
    projected: null,
    status: null,
  });
});

test('summary rejects invalid stored data with a 500 error', async () => {
  await Budget.collection.insertOne({
    month: '2026-06',
    amount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  assertErrorResponse(await getSummary('2026-06', '2026-06-10'), 500);

  await Budget.deleteMany({});
  await putBudget('2026-06', 6000);
  await Expense.collection.insertOne({
    title: 'Legacy expense',
    amount: 100,
    category: 'Rent',
    date: '2026-06-10',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  assertErrorResponse(await getSummary('2026-06', '2026-06-10'), 500);
});

test('summary rejects missing, invalid, repeated or extra query parameters', async () => {
  const invalidPaths = [
    '/api/summary',
    '/api/summary?month=2026-06',
    '/api/summary?today=2026-06-10',
    '/api/summary?month=&today=2026-06-10',
    '/api/summary?month=2026-6&today=2026-06-10',
    '/api/summary?month=2026-13&today=2026-06-10',
    '/api/summary?month=2026-06&today=',
    '/api/summary?month=2026-06&today=2026-06-31',
    '/api/summary?month=2026-06&today=2026-6-10',
    '/api/summary?month=2026-06&today=2026-06-10&month=2026-07',
    '/api/summary?month=2026-06&today=2026-06-10&extra=true',
  ];

  for (const path of invalidPaths) {
    const response = await request(path);
    assertErrorResponse(response, 400);
  }
});
