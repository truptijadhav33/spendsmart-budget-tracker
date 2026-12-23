import { Budget } from '../models/Budget.js';
import { Expense } from '../models/Expense.js';
import { AppError } from '../utils/AppError.js';
import {
  CATEGORIES,
  getMonthRange,
  isValidMoneyAmount,
} from '../utils/validators.js';

function isValidStoredExpense(expense) {
  return (
    expense !== null &&
    typeof expense === 'object' &&
    CATEGORIES.includes(expense.category) &&
    isValidMoneyAmount(expense.amount)
  );
}

export async function loadMonthData(month) {
  const { start, end } = getMonthRange(month);

  const [expenses, budget] = await Promise.all([
    Expense.find(
      { date: { $gte: start, $lte: end } },
      { amount: 1, category: 1, _id: 0 },
    ).lean(),
    Budget.findOne({ month }, { amount: 1, _id: 0 }).lean(),
  ]);

  if (budget && !isValidMoneyAmount(budget.amount)) {
    throw new AppError(500, 'Stored budget amount is invalid');
  }

  if (!expenses.every(isValidStoredExpense)) {
    throw new AppError(500, 'Stored expense data is invalid');
  }

  return { expenses, budget };
}
