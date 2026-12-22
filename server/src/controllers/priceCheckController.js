import { Budget } from '../models/Budget.js';
import { Expense } from '../models/Expense.js';
import { calculateSafeDailyLimit } from '../services/safeDailyLimitService.js';
import { buildMonthlySummary } from '../services/summaryService.js';
import { AppError } from '../utils/AppError.js';
import { getMonthRange, validatePriceCheckInput } from '../utils/validators.js';

export async function checkPrice(req, res) {
  const { month, today, price } = validatePriceCheckInput(req.body);
  const { start, end } = getMonthRange(month);

  const [expenses, budget] = await Promise.all([
    Expense.find(
      { date: { $gte: start, $lt: end } },
      { amount: 1, category: 1, _id: 0 },
    ).lean(),
    Budget.findOne({ month }, { amount: 1, _id: 0 }).lean(),
  ]);

  if (!budget) {
    throw new AppError(400, 'Set a monthly budget before checking a price');
  }

  const summary = buildMonthlySummary({
    month,
    today,
    budget: budget.amount,
    expenses,
  });

  res.json(
    calculateSafeDailyLimit({
      month,
      today,
      price,
      remaining: summary.remaining,
    }),
  );
}
