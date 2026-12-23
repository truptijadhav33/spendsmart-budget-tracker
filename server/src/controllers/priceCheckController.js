import { calculateSafeDailyLimit } from '../services/safeDailyLimitService.js';
import { buildMonthlySummary } from '../services/summaryService.js';
import { loadMonthData } from '../services/monthDataService.js';
import { AppError } from '../utils/AppError.js';
import { validatePriceCheckInput } from '../utils/validators.js';

export async function checkPrice(req, res) {
  const { month, today, price } = validatePriceCheckInput(req.body);
  const { expenses, budget } = await loadMonthData(month);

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
