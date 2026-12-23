import { buildMonthlySummary } from '../services/summaryService.js';
import { loadMonthData } from '../services/monthDataService.js';
import { validateSummaryQuery } from '../utils/validators.js';

export async function getSummary(req, res) {
  const { month, today } = validateSummaryQuery(req.query);
  const { expenses, budget } = await loadMonthData(month);

  res.json(
    buildMonthlySummary({
      month,
      today,
      budget: budget?.amount ?? null,
      expenses,
    }),
  );
}
