import { useEffect, useState } from 'react';
import { formatMonthLabel } from '../utils/dates.js';
import { getMoneyError } from '../utils/money.js';

export default function BudgetForm({
  month,
  budget,
  status,
  saving,
  disabled = false,
  error,
  onSave,
  onRetry,
  onClearError,
}) {
  const [amount, setAmount] = useState(budget ? String(budget.amount) : '');
  const [fieldError, setFieldError] = useState('');
  const isBusy = saving || disabled;

  useEffect(() => {
    setAmount(budget ? String(budget.amount) : '');
    setFieldError('');
  }, [month, budget?._id, budget?.amount]);

  function handleChange(event) {
    setAmount(event.target.value);
    setFieldError('');

    if (error) {
      onClearError();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const trimmedAmount = amount.trim();

    if (trimmedAmount === '') {
      setFieldError('Enter a budget amount.');
      return;
    }

    const moneyError = getMoneyError(amount, 'an amount');
    if (moneyError) {
      setFieldError(moneyError);
      return;
    }

    const numericAmount = Number(trimmedAmount);

    setFieldError('');
    onSave(numericAmount);
  }

  return (
    <section className="card form-card budget-card" aria-labelledby="budget-form-title">
      <h2 id="budget-form-title">
        Budget <span className="heading-note">{formatMonthLabel(month)}</span>
      </h2>

      {status === 'loading' && (
        <div className="loading-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Loading budget…</span>
        </div>
      )}

      {status === 'error' && (
        <div className="error-state" role="alert">
          <p>{error || 'Could not load the budget.'}</p>
          <button className="button button-secondary" type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'success' && (
        <form noValidate aria-busy={saving} onSubmit={handleSubmit}>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}

          <div className="form-field">
            <label htmlFor="budget-amount">Monthly budget (₹)</label>
            <input
              id="budget-amount"
              name="budget"
              type="number"
              inputMode="decimal"
              value={amount}
              min="0"
              step="0.01"
              required
              disabled={isBusy}
              placeholder="0.00"
              aria-invalid={Boolean(fieldError)}
              aria-describedby={
                fieldError ? 'budget-amount-error budget-help' : 'budget-help'
              }
              onChange={handleChange}
            />
            {fieldError && (
              <p className="field-error" id="budget-amount-error">
                {fieldError}
              </p>
            )}
            <p className="field-help" id="budget-help">
              {budget
                ? 'Saving replaces the budget for this month.'
                : 'No budget is set for this month yet.'}
            </p>
          </div>

          <div className="form-actions">
            <button className="button button-primary" type="submit" disabled={isBusy}>
              {saving ? 'Saving…' : budget ? 'Update budget' : 'Set budget'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
