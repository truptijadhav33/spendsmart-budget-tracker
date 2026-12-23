import assert from 'node:assert/strict';
import { once } from 'node:events';
import app from '../src/app.js';

export function createTestDatabaseUri(suffix = '') {
  const baseTestUri =
    process.env.MONGODB_URI_TEST || 'mongodb://127.0.0.1:27017/spendsmart_test';
  const testUrl = new URL(baseTestUri);
  const baseDatabaseName = testUrl.pathname.replace(/^\//, '');
  const databaseName = suffix
    ? `${baseDatabaseName.replace(/_test$/, '')}_${suffix}_test`
    : baseDatabaseName;

  assert.ok(databaseName.endsWith('_test'), 'Test database name must end with _test');
  testUrl.pathname = `/${databaseName}`;
  return testUrl.toString();
}

export function createTestServer() {
  let server;
  let baseUrl;

  async function start() {
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  }

  async function stop() {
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

  return { start, stop, request };
}

export function sendJson(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export function assertErrorResponse(response, status) {
  assert.equal(response.status, status);
  assert.deepEqual(Object.keys(response.body), ['message']);
  assert.equal(typeof response.body.message, 'string');
  assert.ok(response.body.message.length > 0);
  assert.equal('stack' in response.body, false);
}

export function createApiHelpers(request, { defaultExpenseDate = '2026-12-22' } = {}) {
  function validExpense(overrides = {}) {
    return {
      title: 'Lunch',
      amount: 180,
      category: 'Food',
      date: defaultExpenseDate,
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

  async function getSummary(month, today) {
    const params = new URLSearchParams({ month, today });
    return request(`/api/summary?${params}`);
  }

  return { validExpense, postExpense, putBudget, getSummary };
}
