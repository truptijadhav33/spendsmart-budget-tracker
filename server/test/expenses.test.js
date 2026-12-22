import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Expense } from '../src/models/Expense.js';

const TEST_URI =
  process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/spendsmart_test';
const databaseName = new URL(TEST_URI).pathname.replace(/^\//, '');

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
    amount: 180,
    category: 'Food',
    date: '2026-12-22',
    ...overrides,
  };
}

async function postExpense(expense) {
  const response = await request('/api/expenses', sendJson('POST', expense));
  assert.equal(response.status, 201);
  return response.body;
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
  await Expense.deleteMany({});
});

after(async () => {
  await stopHttpServer();

  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }

  await disconnectDB();
});

test('POST creates an expense and trims its title', async () => {
  const response = await request(
    '/api/expenses',
    sendJson(
      'POST',
      validExpense({
        title: '  Lunch with friends  ',
        amount: 249.5,
        category: 'Food',
        date: '2026-12-22',
      }),
    ),
  );

  assert.equal(response.status, 201);
  assert.match(response.body._id, /^[0-9a-f]{24}$/);
  assert.equal(response.body.title, 'Lunch with friends');
  assert.equal(response.body.amount, 249.5);
  assert.equal(response.body.category, 'Food');
  assert.equal(response.body.date, '2026-12-22');
  assert.equal('__v' in response.body, false);

  const stored = await Expense.findById(response.body._id).lean();
  assert.equal(stored.title, 'Lunch with friends');
  assert.equal(stored.date, '2026-12-22');
});

test('GET returns only the requested month, newest first', async () => {
  await postExpense(validExpense({ title: 'November dinner', date: '2026-11-30' }));
  await postExpense(validExpense({ title: 'December coffee', date: '2026-12-01' }));
  await postExpense(validExpense({ title: 'December lunch', date: '2026-12-22' }));
  await postExpense(validExpense({ title: 'December travel', date: '2026-12-05' }));
  await postExpense(validExpense({ title: 'January lunch', date: '2027-01-01' }));

  const response = await request('/api/expenses?month=2026-12');

  assert.equal(response.status, 200);
  assert.deepEqual(
    response.body.map((expense) => expense.title),
    ['December lunch', 'December travel', 'December coffee'],
  );
});

test('GET rejects missing, malformed, repeated or extra query parameters', async () => {
  const invalidPaths = [
    '/api/expenses',
    '/api/expenses?month=',
    '/api/expenses?month=2026-1',
    '/api/expenses?month=2026-13',
    '/api/expenses?month=2026-00',
    '/api/expenses?month=12-2026',
    '/api/expenses?month=2026-12&month=2026-11',
    '/api/expenses?month=2026-12&extra=true',
    '/api/expenses?foo=bar',
  ];

  for (const path of invalidPaths) {
    const response = await request(path);
    assertErrorResponse(response, 400);
  }
});

test('POST rejects invalid expense input', async () => {
  const invalidExpenses = [
    validExpense({ title: undefined }),
    validExpense({ title: '   ' }),
    validExpense({ title: 'a'.repeat(61) }),
    validExpense({ title: 42 }),
    validExpense({ amount: 0 }),
    validExpense({ amount: -10 }),
    validExpense({ amount: '180' }),
    validExpense({ amount: null }),
    validExpense({ category: 'Rent' }),
    validExpense({ category: 'food' }),
    validExpense({ date: '2026-02-30' }),
    validExpense({ date: '2026-12-1' }),
    validExpense({ date: '22-12-2026' }),
    validExpense({ date: 20261222 }),
    validExpense({ note: 'not allowed' }),
    { ...validExpense(), _id: '64b7f0c2a1b2c3d4e5f60718' },
  ];

  for (const expense of invalidExpenses) {
    const response = await request('/api/expenses', sendJson('POST', expense));
    assertErrorResponse(response, 400);
  }

  for (const nonObjectBody of [[], 'text', 42]) {
    const response = await request('/api/expenses', sendJson('POST', nonObjectBody));
    assertErrorResponse(response, 400);
  }

  const missingBody = await request('/api/expenses', { method: 'POST' });
  assertErrorResponse(missingBody, 400);

  assert.equal(await Expense.countDocuments(), 0);
});

test('malformed and oversized JSON bodies return a 400 error shape', async () => {
  const malformed = await request('/api/expenses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"title":',
  });
  assertErrorResponse(malformed, 400);

  const oversized = await request(
    '/api/expenses',
    sendJson('POST', validExpense({ overflow: 'a'.repeat(110 * 1024) })),
  );
  assertErrorResponse(oversized, 400);
});

test('PUT replaces all expense fields', async () => {
  const created = await postExpense(validExpense({ title: 'Old title' }));
  const updates = validExpense({
    title: '  Train ticket  ',
    amount: 250.75,
    category: 'Travel',
    date: '2026-12-23',
  });

  const response = await request(
    `/api/expenses/${created._id}`,
    sendJson('PUT', updates),
  );

  assert.equal(response.status, 200);
  assert.equal(response.body._id, created._id);
  assert.equal(response.body.title, 'Train ticket');
  assert.equal(response.body.amount, 250.75);
  assert.equal(response.body.category, 'Travel');
  assert.equal(response.body.date, '2026-12-23');

  const stored = await Expense.findById(created._id).lean();
  assert.equal(stored.title, 'Train ticket');
  assert.equal(stored.category, 'Travel');
});

test('PUT returns 400 for an invalid id or body and leaves the expense unchanged', async () => {
  const created = await postExpense(validExpense({ title: 'Original' }));

  const badId = await request(
    '/api/expenses/not-an-id',
    sendJson('PUT', validExpense({ title: 'Changed' })),
  );
  assertErrorResponse(badId, 400);

  const badBody = await request(
    `/api/expenses/${created._id}`,
    sendJson('PUT', validExpense({ title: '' })),
  );
  assertErrorResponse(badBody, 400);

  const stored = await Expense.findById(created._id).lean();
  assert.equal(stored.title, 'Original');
});

test('PUT and DELETE return 404 for a missing expense id', async () => {
  const missingId = new mongoose.Types.ObjectId().toString();

  const putResponse = await request(
    `/api/expenses/${missingId}`,
    sendJson('PUT', validExpense()),
  );
  assertErrorResponse(putResponse, 404);

  const deleteResponse = await request(`/api/expenses/${missingId}`, {
    method: 'DELETE',
  });
  assertErrorResponse(deleteResponse, 404);
});

test('DELETE removes an existing expense', async () => {
  const created = await postExpense(validExpense());

  const deleted = await request(`/api/expenses/${created._id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 204);
  assert.equal(deleted.body, null);

  const secondDelete = await request(`/api/expenses/${created._id}`, {
    method: 'DELETE',
  });
  assertErrorResponse(secondDelete, 404);
  assert.equal(await Expense.countDocuments(), 0);
});

test('DELETE rejects an invalid expense id', async () => {
  const response = await request('/api/expenses/not-an-id', { method: 'DELETE' });
  assertErrorResponse(response, 400);
});

test('unknown API routes return 404 with an error message', async () => {
  const response = await request('/api/not-a-route');
  assertErrorResponse(response, 404);
});

test('expenses remain after the API and database connection restart', async () => {
  const created = await postExpense(
    validExpense({ title: 'Survives a restart', date: '2026-12-22' }),
  );

  await stopHttpServer();
  await mongoose.disconnect();
  assert.equal(mongoose.connection.readyState, 0);

  await connectDB(TEST_URI);
  await startHttpServer();

  const response = await request('/api/expenses?month=2026-12');
  assert.equal(response.status, 200);
  assert.equal(response.body.length, 1);
  assert.equal(response.body[0]._id, created._id);
  assert.equal(response.body[0].title, 'Survives a restart');
});
