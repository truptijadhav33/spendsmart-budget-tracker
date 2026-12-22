import { getDaysInMonth, roundMoney } from './summaryService.js';

export function getDaysLeftInMonth(month, today) {
  const daysInMonth = getDaysInMonth(month);
  const dayOfMonth = Number(today.slice(8, 10));

  return daysInMonth - dayOfMonth + 1;
}

export function calculateSafeDailyLimit({ month, today, price, remaining }) {
  const daysLeft = getDaysLeftInMonth(month, today);
  const roundedPrice = roundMoney(price);
  const roundedRemaining = roundMoney(remaining);
  const overBudgetBy = roundedRemaining < 0 ? roundMoney(-roundedRemaining) : 0;
  const exceedsRemainingBy =
    roundedRemaining >= 0 && roundedPrice > roundedRemaining
      ? roundMoney(roundedPrice - roundedRemaining)
      : 0;

  return {
    month,
    today,
    price: roundedPrice,
    remaining: roundedRemaining,
    daysLeft,
    limitBefore: roundMoney(roundedRemaining / daysLeft),
    limitAfter: roundMoney((roundedRemaining - roundedPrice) / daysLeft),
    overBudgetBy,
    exceedsRemainingBy,
  };
}
