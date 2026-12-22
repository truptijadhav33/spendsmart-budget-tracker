import { jsonOptions, request } from './client.js';

export function checkPrice({ month, today, price }) {
  return request('/api/price-check', jsonOptions('POST', { month, today, price }));
}
