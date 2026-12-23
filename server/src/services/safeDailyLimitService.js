import { getDaysInMonth } from '../utils/dates.js';
import { AppError } from '../utils/AppError.js';
import { isValidDateString, isValidMoneyAmount, isValidMonthString } from '../utils/validators.js';
import { roundMoney } from './summaryService.js';

export function getDaysLeftInMonth(month, today) {
  const daysInMonth = getDaysInMonth(month);

  if (!daysInMonth || !isValidDateString(today) || today.slice(0, 7) !== month) {
    throw new AppError(400, 'month and today must be valid and in the same month');
  }

  const dayOfMonth = Number(today.slice(8, 10));

  return daysInMonth - dayOfMonth + 1;
}

export function calculateSafeDailyLimit({ month, today, price, remaining }) {
  if (!isValidMonthString(month)) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  if (!isValidMoneyAmount(price)) {
    throw new AppError(400, 'price must be a valid money amount');
  }

  if (typeof remaining !== 'number' || !Number.isFinite(remaining)) {
    throw new AppError(400, 'remaining must be a finite number');
  }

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
