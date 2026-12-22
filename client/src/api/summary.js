import { request } from './client.js';

export function getSummary(month, today) {
  const params = new URLSearchParams({ month, today });
  return request(`/api/summary?${params}`);
}
