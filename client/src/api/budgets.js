import { jsonOptions, request } from './client.js';

export async function getBudget(month) {
  try {
    return await request(`/api/budgets?month=${encodeURIComponent(month)}`);
  } catch (error) {
    if (error.status === 404) {
      return null;
    }

    throw error;
  }
}

export function setBudget({ month, amount }) {
  return request('/api/budgets', jsonOptions('PUT', { month, amount }));
}
