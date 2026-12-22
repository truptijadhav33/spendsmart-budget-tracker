import { CATEGORIES } from '../utils/validators.js';

const DAYS_BY_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function roundMoney(value) {
  const rounded = Math.round((value + Math.sign(value) * Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function getDaysInMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);

  if (monthNumber === 2 && isLeapYear(year)) {
    return 29;
  }

  return DAYS_BY_MONTH[monthNumber - 1];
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

export function buildMonthlySummary({ month, today, budget = null, expenses = [] }) {
  const categoryTotals = calculateCategoryTotals(expenses);
  const totalSpent = roundMoney(
    CATEGORIES.reduce((sum, category) => sum + categoryTotals[category], 0),
  );
  const hasBudget = typeof budget === 'number' && Number.isFinite(budget);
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
