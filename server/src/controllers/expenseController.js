import { Expense } from '../models/Expense.js';
import { AppError } from '../utils/AppError.js';
import {
  getMonthRange,
  validateExpenseId,
  validateExpenseInput,
  validateMonthQuery,
} from '../utils/validators.js';

export async function listExpenses(req, res) {
  const month = validateMonthQuery(req.query);
  const { start, end } = getMonthRange(month);

  const expenses = await Expense.find({ date: { $gte: start, $lte: end } })
    .sort({ date: -1, _id: -1 })
    .lean();

  res.json(expenses);
}

export async function createExpense(req, res) {
  const data = validateExpenseInput(req.body);
  const expense = await Expense.create(data);

  res.status(201).json(expense.toObject());
}

export async function updateExpense(req, res) {
  const id = validateExpenseId(req.params.id);
  const data = validateExpenseInput(req.body);

  const expense = await Expense.findByIdAndUpdate(id, data, {
    returnDocument: 'after',
    runValidators: true,
  }).lean();

  if (!expense) {
    throw new AppError(404, 'Expense not found');
  }

  res.json(expense);
}

export async function deleteExpense(req, res) {
  const id = validateExpenseId(req.params.id);
  const expense = await Expense.findByIdAndDelete(id);

  if (!expense) {
    throw new AppError(404, 'Expense not found');
  }

  res.status(204).end();
}
