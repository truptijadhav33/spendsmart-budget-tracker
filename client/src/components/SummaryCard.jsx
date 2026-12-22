import { formatMonthLabel } from '../utils/dates.js';
import { formatCurrency } from '../utils/format.js';

const CATEGORIES = ['Food', 'Travel', 'Study', 'Bills', 'Other'];

function categoryClass(category) {
  return `category-${category.toLowerCase()}`;
}

function statusClass(status) {
  if (status === 'Over budget') {
    return 'status-over';
  }

  if (status === 'At risk') {
    return 'status-risk';
  }

  return 'status-track';
}

function SummaryMetric({ label, value, negative = false }) {
  return (
    <div className="summary-metric">
      <span className="metric-label">{label}</span>
      <strong className={`metric-value${negative ? ' is-negative' : ''}`}>
        {formatCurrency(value)}
      </strong>
    </div>
  );
}

export default function SummaryCard({ month, summary, status, error, onRetry }) {
  return (
    <section
      className="card summary-card"
      aria-labelledby="summary-title"
      aria-busy={status === 'loading'}
    >
      <div className="summary-heading">
        <h2 id="summary-title">
          Monthly summary <span className="heading-note">{formatMonthLabel(month)}</span>
        </h2>
        {status === 'success' && summary?.status && (
          <span className={`status-badge ${statusClass(summary.status)}`}>
            {summary.status}
          </span>
        )}
      </div>

      {status === 'loading' && (
        <div className="loading-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Loading summary…</span>
        </div>
      )}

      {status === 'error' && (
        <div className="error-state" role="alert">
          <p>{error || 'Could not load the summary.'}</p>
          <button className="button button-secondary" type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'success' && summary && (
        <>
          <div className="summary-metrics">
            <SummaryMetric label="Total spent" value={summary.totalSpent} />
            {summary.budget !== null && (
              <SummaryMetric label="Budget" value={summary.budget} />
            )}
            {summary.remaining !== null && (
              <SummaryMetric
                label="Remaining"
                value={summary.remaining}
                negative={summary.remaining < 0}
              />
            )}
            {summary.averageDaily !== null && (
              <SummaryMetric label="Average daily" value={summary.averageDaily} />
            )}
            {summary.projected !== null && (
              <SummaryMetric label="Projected" value={summary.projected} />
            )}
          </div>

          {summary.budget === null && (
            <p className="summary-note">
              Set a monthly budget to see remaining, average daily, and projection.
            </p>
          )}

          {summary.budget !== null &&
            summary.month < summary.today.slice(0, 7) &&
            summary.projected === null && (
              <p className="summary-note">Forecast is not shown for past months.</p>
            )}

          {summary.budget !== null && summary.month > summary.today.slice(0, 7) && (
            <p className="summary-note">
              Average daily and forecast are not shown for future months.
            </p>
          )}

          <div className="category-summary">
            <h3>Category totals</h3>

            {summary.highestCategory && (
              <p className="highest-category">
                Highest category:{' '}
                <span className={`category ${categoryClass(summary.highestCategory)}`}>
                  {summary.highestCategory}
                </span>{' '}
                <strong>
                  {formatCurrency(summary.categoryTotals[summary.highestCategory] ?? 0)}
                </strong>
              </p>
            )}

            {summary.totalSpent === 0 && (
              <p className="category-empty">No spending recorded for this month yet.</p>
            )}

            <ul className="category-totals">
              {CATEGORIES.map((category) => (
                <li
                  key={category}
                  className={category === summary.highestCategory ? 'is-highest' : ''}
                >
                  <span className={`category ${categoryClass(category)}`}>{category}</span>
                  <span className="category-amount">
                    {formatCurrency(summary.categoryTotals[category] ?? 0)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
