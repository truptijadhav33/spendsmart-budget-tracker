import { jsonOptions, request } from './client.js';

export function listExpenses(month) {
  return request(`/api/expenses?month=${encodeURIComponent(month)}`);
}

export function createExpense(expense) {
  return request('/api/expenses', jsonOptions('POST', expense));
}

export function updateExpense(id, expense) {
  return request(
    `/api/expenses/${encodeURIComponent(id)}`,
    jsonOptions('PUT', expense),
  );
}

export function deleteExpense(id) {
  return request(`/api/expenses/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
