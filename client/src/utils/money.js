export const MAX_MONEY = 1_000_000_000;

export function hasAtMostTwoDecimals(value) {
  return Number.isFinite(value) && Number(value.toFixed(2)) === value;
}

export function getMoneyError(rawValue, label = 'an amount') {
  const trimmed = rawValue.trim();

  if (trimmed === '') {
    return `Enter ${label}.`;
  }

  const value = Number(trimmed);

  if (!Number.isFinite(value) || value <= 0) {
    return `Enter ${label} greater than 0.`;
  }

  if (value > MAX_MONEY) {
    return `Enter ${label} up to ₹1,000,000,000.`;
  }

  if (!hasAtMostTwoDecimals(value)) {
    return 'Use at most 2 decimal places.';
  }

  return '';
}
