import { Budget } from '../models/Budget.js';
import { Expense } from '../models/Expense.js';
import { buildMonthlySummary } from '../services/summaryService.js';
import { getMonthRange, validateSummaryQuery } from '../utils/validators.js';

export async function getSummary(req, res) {
  const { month, today } = validateSummaryQuery(req.query);
  const { start, end } = getMonthRange(month);

  const [expenses, budget] = await Promise.all([
    Expense.find(
      { date: { $gte: start, $lt: end } },
      { amount: 1, category: 1, _id: 0 },
    ).lean(),
    Budget.findOne({ month }, { amount: 1, _id: 0 }).lean(),
  ]);

  res.json(
    buildMonthlySummary({
      month,
      today,
      budget: budget?.amount ?? null,
      expenses,
    }),
  );
}
