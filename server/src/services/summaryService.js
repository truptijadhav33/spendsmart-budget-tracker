import { AppError } from '../utils/AppError.js';
import {
  CATEGORIES,
  isValidDateString,
  isValidMoneyAmount,
  isValidMonthString,
} from '../utils/validators.js';
import { getDaysInMonth } from '../utils/dates.js';

export { getDaysInMonth };

export function roundMoney(value) {
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function calculateCategoryTotals(expenses) {
  const totals = Object.fromEntries(CATEGORIES.map((category) => [category, 0]));

  for (const expense of expenses) {
    if (Object.hasOwn(totals, expense.category)) {
      totals[expense.category] += expense.amount;
    }
  }

  return Object.fromEntries(
    CATEGORIES.map((category) => [category, roundMoney(totals[category])]),
  );
}

export function findHighestCategory(categoryTotals) {
  let highestCategory = null;
  let highestAmount = 0;

  for (const category of CATEGORIES) {
    const amount = categoryTotals[category] ?? 0;

    if (amount > highestAmount) {
      highestAmount = amount;
      highestCategory = category;
    }
  }

  return highestCategory;
}

function validateExpenses(expenses) {
  if (!Array.isArray(expenses)) {
    throw new AppError(400, 'expenses must be an array');
  }

  for (const expense of expenses) {
    if (
      expense === null ||
      typeof expense !== 'object' ||
      !CATEGORIES.includes(expense.category) ||
      !isValidMoneyAmount(expense.amount)
    ) {
      throw new AppError(400, 'expenses must have valid categories and amounts');
    }
  }
}

export function buildMonthlySummary({ month, today, budget = null, expenses = [] }) {
  if (!isValidMonthString(month)) {
    throw new AppError(400, 'month must be in YYYY-MM format');
  }

  if (!isValidDateString(today)) {
    throw new AppError(400, 'today must be a valid date in YYYY-MM-DD format');
  }

  if (budget !== null && !isValidMoneyAmount(budget)) {
    throw new AppError(400, 'budget must be a valid money amount');
  }

  validateExpenses(expenses);

  const categoryTotals = calculateCategoryTotals(expenses);
  const totalSpent = roundMoney(
    CATEGORIES.reduce((sum, category) => sum + categoryTotals[category], 0),
  );
  const hasBudget = budget !== null;
  const currentMonth = today.slice(0, 7);

  const summary = {
    month,
    today,
    budget: hasBudget ? roundMoney(budget) : null,
    totalSpent,
    categoryTotals,
    highestCategory: findHighestCategory(categoryTotals),
    remaining: null,
    averageDaily: null,
    projected: null,
    status: null,
  };

  if (!hasBudget) {
    return summary;
  }

  summary.remaining = roundMoney(budget - totalSpent);

  const daysInMonth = getDaysInMonth(month);

  if (month < currentMonth) {
    summary.averageDaily = roundMoney(totalSpent / daysInMonth);
  } else if (month === currentMonth) {
    const daysElapsed = Number(today.slice(8, 10));
    const averageDaily = totalSpent / daysElapsed;

    summary.averageDaily = roundMoney(averageDaily);
    summary.projected = roundMoney(averageDaily * daysInMonth);
  }

  if (totalSpent > budget) {
    summary.status = 'Over budget';
  } else if (summary.projected !== null && summary.projected > budget) {
    summary.status = 'At risk';
  } else {
    summary.status = 'On track';
  }

  return summary;
}
