import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Budget } from '../src/models/Budget.js';
import { Expense } from '../src/models/Expense.js';
import { getDaysInMonth, roundMoney } from '../src/services/summaryService.js';
import { formatDate } from '../src/utils/dates.js';
import {
  assertErrorResponse,
  createApiHelpers,
  createTestDatabaseUri,
  createTestServer,
  sendJson,
} from './testHelpers.js';

const TEST_URI = createTestDatabaseUri('pricecheck');
const { start, stop, request } = createTestServer();

const TODAY = formatDate(new Date());
const MONTH = TODAY.slice(0, 7);
const DAYS_LEFT = getDaysInMonth(MONTH) - Number(TODAY.slice(8, 10)) + 1;
const { validExpense, postExpense, putBudget } = createApiHelpers(request, {
  defaultExpenseDate: TODAY,
});

function checkPrice(body) {
  return request('/api/price-check', sendJson('POST', body));
}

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

test('price check lowers the safe daily limit without saving the price', async () => {
  await putBudget(MONTH, 6000);
  await postExpense(validExpense({ amount: 3000 }));

  const response = await checkPrice({
    month: MONTH,
    today: TODAY,
    price: 2000,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    month: MONTH,
    today: TODAY,
    price: 2000,
    remaining: 3000,
    daysLeft: DAYS_LEFT,
    limitBefore: roundMoney(3000 / DAYS_LEFT),
    limitAfter: roundMoney(1000 / DAYS_LEFT),
    overBudgetBy: 0,
    exceedsRemainingBy: 0,
  });
  assert.equal(await Expense.countDocuments({}), 1);
  assert.equal(await Budget.countDocuments({}), 1);
});

test('price check handles exceeding remaining and already being over budget', async () => {
  await putBudget(MONTH, 6000);
  await postExpense(validExpense({ amount: 3000 }));

  const exceeds = await checkPrice({
    month: MONTH,
    today: TODAY,
    price: 4000,
  });
  assert.equal(exceeds.status, 200);
  assert.equal(exceeds.body.exceedsRemainingBy, 1000);
  assert.equal(exceeds.body.limitAfter, roundMoney(-1000 / DAYS_LEFT));

  await putBudget(MONTH, 5000);
  await postExpense(validExpense({ amount: 4000, category: 'Travel' }));
  const overBudget = await checkPrice({
    month: MONTH,
    today: TODAY,
    price: 500,
  });
  assert.equal(overBudget.status, 200);
  assert.equal(overBudget.body.remaining, -2000);
  assert.equal(overBudget.body.overBudgetBy, 2000);
  assert.equal(overBudget.body.limitBefore, roundMoney(-2000 / DAYS_LEFT));
  assert.equal(overBudget.body.limitAfter, roundMoney(-2500 / DAYS_LEFT));
});

test('price check handles a fully spent budget at the remaining-zero boundary', async () => {
  await putBudget(MONTH, 3000);
  await postExpense(validExpense({ amount: 3000 }));

  const response = await checkPrice({
    month: MONTH,
    today: TODAY,
    price: 500,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    month: MONTH,
    today: TODAY,
    price: 500,
    remaining: 0,
    daysLeft: DAYS_LEFT,
    limitBefore: 0,
    limitAfter: roundMoney(-500 / DAYS_LEFT),
    overBudgetBy: 0,
    exceedsRemainingBy: 500,
  });
});

test('price check reports no budget without saving anything', async () => {
  const response = await checkPrice({
    month: MONTH,
    today: TODAY,
    price: 2000,
  });

  assertErrorResponse(response, 400);
  assert.match(response.body.message, /budget/i);
  assert.equal(await Expense.countDocuments({}), 0);
  assert.equal(await Budget.countDocuments({}), 0);
});

test('price check rejects invalid stored budget and expense data', async () => {
  await Budget.collection.insertOne({
    month: MONTH,
    amount: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  assertErrorResponse(
    await checkPrice({ month: MONTH, today: TODAY, price: 100 }),
    500,
  );

  await Budget.deleteMany({});
  await putBudget(MONTH, 6000);
  await Expense.collection.insertOne({
    title: 'Legacy expense',
    amount: 100,
    category: 'Rent',
    date: TODAY,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  assertErrorResponse(
    await checkPrice({ month: MONTH, today: TODAY, price: 100 }),
    500,
  );
});

test('price check rejects invalid prices, fields and non-current months', async () => {
  await putBudget(MONTH, 6000);

  const invalidBodies = [
    {},
    { month: '2026-12', today: '2026-12-22' },
    { month: '2026-12', price: 2000 },
    { today: '2026-12-22', price: 2000 },
    { month: '2026-12', today: '2026-12-22', price: 0 },
    { month: '2026-12', today: '2026-12-22', price: -5 },
    { month: '2026-12', today: '2026-12-22', price: 0.004 },
    { month: '2026-12', today: '2026-12-22', price: 1_000_000_000.01 },
    { month: '2026-12', today: '2026-12-22', price: '2000' },
    { month: '2026-12', today: '2026-12-22', price: null },
    { month: '2026-12', today: '2026-12-22', price: 2000, note: 'extra' },
    { month: '2026-6', today: '2026-12-22', price: 2000 },
    { month: '2026-12', today: '2026-12-32', price: 2000 },
    { month: '2026-11', today: '2026-12-22', price: 2000 },
    { month: '2027-01', today: '2026-12-22', price: 2000 },
    { month: '2020-01', today: '2020-01-15', price: 2000 },
  ];

  for (const body of invalidBodies) {
    const response = await checkPrice(body);
    assertErrorResponse(response, 400);
  }

  for (const nonObjectBody of [[], 'text', 42]) {
    const response = await checkPrice(nonObjectBody);
    assertErrorResponse(response, 400);
  }

  const missingBody = await request('/api/price-check', { method: 'POST' });
  assertErrorResponse(missingBody, 400);
  assert.equal(await Expense.countDocuments({}), 0);
});
