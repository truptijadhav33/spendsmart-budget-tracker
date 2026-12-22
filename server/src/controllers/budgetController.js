import { Budget } from '../models/Budget.js';
import { AppError } from '../utils/AppError.js';
import { validateBudgetInput, validateMonthQuery } from '../utils/validators.js';

export async function getBudget(req, res) {
  const month = validateMonthQuery(req.query);
  const budget = await Budget.findOne({ month }).lean();

  if (!budget) {
    throw new AppError(404, 'Budget not found');
  }

  res.json(budget);
}

export async function setBudget(req, res) {
  const { month, amount } = validateBudgetInput(req.body);

  const budget = await Budget.findOneAndUpdate(
    { month },
    { $set: { month, amount } },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true,
    },
  ).lean();

  res.json(budget);
}
