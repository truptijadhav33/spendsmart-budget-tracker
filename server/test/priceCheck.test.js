import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Budget } from '../src/models/Budget.js';
import { Expense } from '../src/models/Expense.js';

const baseTestUri =
  process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/spendsmart_test';
const testUrl = new URL(baseTestUri);
const baseDatabaseName = testUrl.pathname.replace(/^\//, '');
const databaseName = `${baseDatabaseName.replace(/_test$/, '')}_pricecheck_test`;
testUrl.pathname = `/${databaseName}`;
const TEST_URI = testUrl.toString();

assert.ok(databaseName.endsWith('_test'), 'Test database name must end with _test');

let server;
let baseUrl;

async function startHttpServer() {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
}

async function stopHttpServer() {
  if (!server) {
    return;
  }

  const runningServer = server;
  server = undefined;
  await new Promise((resolve, reject) => {
    runningServer.close((error) => (error ? reject(error) : resolve()));
  });
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const text = await response.text();

  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
  };
}

function sendJson(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function validExpense(overrides = {}) {
  return {
    title: 'Lunch',
    amount: 3000,
    category: 'Food',
    date: '2026-12-01',
    ...overrides,
  };
}

async function postExpense(expense) {
  const response = await request('/api/expenses', sendJson('POST', expense));
  assert.equal(response.status, 201);
  return response.body;
}

async function putBudget(month, amount) {
  const response = await request('/api/budgets', sendJson('PUT', { month, amount }));
  assert.equal(response.status, 200);
  return response.body;
}

function checkPrice(body) {
  return request('/api/price-check', sendJson('POST', body));
}

function assertErrorResponse(response, status) {
  assert.equal(response.status, status);
  assert.deepEqual(Object.keys(response.body), ['message']);
  assert.equal(typeof response.body.message, 'string');
  assert.ok(response.body.message.length > 0);
  assert.equal('stack' in response.body, false);
}

before(async () => {
  await connectDB(TEST_URI);
  await mongoose.connection.dropDatabase();
  await startHttpServer();
});

beforeEach(async () => {
  await Promise.all([Expense.deleteMany({}), Budget.deleteMany({})]);
});

after(async () => {
  await stopHttpServer();

  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }

  await disconnectDB();
});

test('price check returns 300 to 100 and does not save the price', async () => {
  await putBudget('2026-12', 6000);
  await postExpense(validExpense({ amount: 3000 }));

  const response = await checkPrice({
    month: '2026-12',
    today: '2026-12-22',
    price: 2000,
  });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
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
  assert.equal(await Expense.countDocuments({}), 1);
  assert.equal(await Budget.countDocuments({}), 1);
});

test('price check handles the last day, exceeding remaining and already over budget', async () => {
  await putBudget('2026-12', 6000);
  await postExpense(validExpense({ amount: 3000 }));

  const lastDay = await checkPrice({
    month: '2026-12',
    today: '2026-12-31',
    price: 2000,
  });
  assert.equal(lastDay.status, 200);
  assert.equal(lastDay.body.daysLeft, 1);
  assert.equal(lastDay.body.limitBefore, 3000);
  assert.equal(lastDay.body.limitAfter, 1000);

  const exceeds = await checkPrice({
    month: '2026-12',
    today: '2026-12-22',
    price: 4000,
  });
  assert.equal(exceeds.status, 200);
  assert.equal(exceeds.body.exceedsRemainingBy, 1000);
  assert.equal(exceeds.body.limitAfter, -100);

  await putBudget('2026-12', 5000);
  await postExpense(validExpense({ amount: 4000, category: 'Travel' }));
  const overBudget = await checkPrice({
    month: '2026-12',
    today: '2026-12-22',
    price: 500,
  });
  assert.equal(overBudget.status, 200);
  assert.equal(overBudget.body.remaining, -2000);
  assert.equal(overBudget.body.overBudgetBy, 2000);
  assert.equal(overBudget.body.limitBefore, -200);
  assert.equal(overBudget.body.limitAfter, -250);
});

test('price check reports no budget without saving anything', async () => {
  const response = await checkPrice({
    month: '2026-12',
    today: '2026-12-22',
    price: 2000,
  });

  assertErrorResponse(response, 400);
  assert.match(response.body.message, /budget/i);
  assert.equal(await Expense.countDocuments({}), 0);
  assert.equal(await Budget.countDocuments({}), 0);
});

test('price check rejects invalid prices, fields and non-current months', async () => {
  await putBudget('2026-12', 6000);

  const invalidBodies = [
    {},
    { month: '2026-12', today: '2026-12-22' },
    { month: '2026-12', price: 2000 },
    { today: '2026-12-22', price: 2000 },
    { month: '2026-12', today: '2026-12-22', price: 0 },
    { month: '2026-12', today: '2026-12-22', price: -5 },
    { month: '2026-12', today: '2026-12-22', price: '2000' },
    { month: '2026-12', today: '2026-12-22', price: null },
    { month: '2026-12', today: '2026-12-22', price: 2000, note: 'extra' },
    { month: '2026-6', today: '2026-12-22', price: 2000 },
    { month: '2026-12', today: '2026-12-32', price: 2000 },
    { month: '2026-11', today: '2026-12-22', price: 2000 },
    { month: '2027-01', today: '2026-12-22', price: 2000 },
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
