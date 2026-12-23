import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Expense } from '../src/models/Expense.js';
import {
  assertErrorResponse,
  createApiHelpers,
  createTestDatabaseUri,
  createTestServer,
  sendJson,
} from './testHelpers.js';

const TEST_URI = createTestDatabaseUri();
const { start, stop, request } = createTestServer();
const { validExpense, postExpense } = createApiHelpers(request);

before(async () => {
  await connectDB(TEST_URI);
  await mongoose.connection.dropDatabase();
  await start();
});

beforeEach(async () => {
  await Expense.deleteMany({});
});

after(async () => {
  await stop();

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

test('POST accepts the 1- and 60-character title limits', async () => {
  const shortest = await postExpense(validExpense({ title: 'A' }));
  assert.equal(shortest.title, 'A');

  const longestTitle = 'a'.repeat(60);
  const longest = await postExpense(validExpense({ title: longestTitle }));
  assert.equal(longest.title, longestTitle);
});

test('POST accepts a leap-day date and rejects a non-leap February 29', async () => {
  const leapDay = await postExpense(validExpense({ date: '2024-02-29' }));
  assert.equal(leapDay.date, '2024-02-29');

  const invalid = await request(
    '/api/expenses',
    sendJson('POST', validExpense({ date: '2025-02-29' })),
  );
  assertErrorResponse(invalid, 400);
  assert.equal(await Expense.countDocuments(), 1);
});

test('GET returns only the requested month, newest first', async () => {
  await postExpense(validExpense({ title: 'November dinner', date: '2026-11-30' }));
  await postExpense(validExpense({ title: 'December coffee', date: '2026-12-01' }));
  await postExpense(validExpense({ title: 'December lunch', date: '2026-12-22' }));
  await postExpense(validExpense({ title: 'December travel', date: '2026-12-05' }));
  await postExpense(validExpense({ title: 'December last day', date: '2026-12-31' }));
  await postExpense(validExpense({ title: 'January lunch', date: '2027-01-01' }));

  const response = await request('/api/expenses?month=2026-12');

  assert.equal(response.status, 200);
  assert.deepEqual(
    response.body.map((expense) => expense.title),
    ['December last day', 'December lunch', 'December travel', 'December coffee'],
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
    validExpense({ amount: 0.004 }),
    validExpense({ amount: 1.005 }),
    validExpense({ amount: 1_000_000_000.01 }),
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

  const unsupportedCharset = await request('/api/expenses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=iso-8859-1' },
    body: JSON.stringify(validExpense()),
  });
  assertErrorResponse(unsupportedCharset, 400);

  const unsupportedEncoding = await request('/api/expenses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Encoding': 'gzip',
    },
    body: JSON.stringify(validExpense()),
  });
  assertErrorResponse(unsupportedEncoding, 400);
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

  await stop();
  await mongoose.disconnect();
  assert.equal(mongoose.connection.readyState, 0);

  await connectDB(TEST_URI);
  await start();

  const response = await request('/api/expenses?month=2026-12');
  assert.equal(response.status, 200);
  assert.equal(response.body.length, 1);
  assert.equal(response.body[0]._id, created._id);
  assert.equal(response.body[0].title, 'Survives a restart');
});
