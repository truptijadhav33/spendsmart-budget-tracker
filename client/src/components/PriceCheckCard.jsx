import { useEffect, useRef, useState } from 'react';
import { checkPrice } from '../api/priceCheck.js';
import { getTodayString } from '../utils/dates.js';
import { formatCurrency } from '../utils/format.js';
import { getMoneyError } from '../utils/money.js';

function getPriceError(value) {
  const trimmed = value.trim();

  if (trimmed === '') {
    return 'Enter an item price.';
  }

  return getMoneyError(value, 'a price');
}

function LimitBox({ label, value }) {
  const displayValue = Number.isFinite(value) ? Math.max(0, value) : value;

  return (
    <div className="price-limit-box">
      <span className="metric-label">{label}</span>
      <strong className="metric-value">{formatCurrency(displayValue)}</strong>
      <span className="price-per-day">per day</span>
    </div>
  );
}

function PriceCheckResult({ result }) {
  const isLastDay = result.daysLeft === 1;
  const isAlreadyOver = result.overBudgetBy > 0;
  const exceedsRemaining = result.exceedsRemainingBy > 0;
  const isOverAfter = isAlreadyOver || exceedsRemaining;
  const overBudgetAfter = isAlreadyOver
    ? result.overBudgetBy + result.price
    : result.exceedsRemainingBy;

  return (
    <div className="price-check-result" aria-live="polite">
      <p className="price-days-left">
        {isLastDay
          ? 'Today is the last day of the month (1 day left, including today).'
          : `${result.daysLeft} days left, including today.`}
      </p>

      {isAlreadyOver && (
        <p className="alert" role="alert">
          You&apos;re already over budget by {formatCurrency(result.overBudgetBy)}.
        </p>
      )}

      {exceedsRemaining && (
        <p className="alert" role="alert">
          This price exceeds your remaining budget by{' '}
          {formatCurrency(result.exceedsRemainingBy)}.
        </p>
      )}

      <div className="price-limit-grid">
        <LimitBox label="Before this price" value={result.limitBefore} />
        <LimitBox label="After this price" value={result.limitAfter} />
      </div>

      {isOverAfter ? (
        <p className="price-result-note">
          {formatCurrency(0)} available; you&apos;d be {formatCurrency(overBudgetAfter)} over
          budget.
        </p>
      ) : (
        <p className="price-result-note">
          Your safe daily limit drops from {formatCurrency(result.limitBefore)} to{' '}
          {formatCurrency(result.limitAfter)} per day.
        </p>
      )}

      {isLastDay && (
        <p className="price-result-note">This limit applies only to today.</p>
      )}
    </div>
  );
}

export default function PriceCheckCard({ summary }) {
  const [price, setPrice] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);
  const hasBudget = summary.budget !== null;

  useEffect(() => {
    requestIdRef.current += 1;
    setResult(null);
    setError('');
    setFieldError('');
    setChecking(false);
  }, [summary.month, summary.today, summary.remaining, summary.budget]);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  function handleChange(event) {
    setPrice(event.target.value);
    setFieldError('');

    if (error) {
      setError('');
    }

    if (result) {
      requestIdRef.current += 1;
      setResult(null);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (checking) {
      return;
    }

    const message = getPriceError(price);

    if (message) {
      setFieldError(message);
      setResult(null);
      return;
    }

    const today = getTodayString();
    const currentMonth = today.slice(0, 7);

    if (summary.month !== currentMonth) {
      setError('The month has changed. Switch to the current month to check a price.');
      setResult(null);
      return;
    }

    const numericPrice = Number(price.trim());
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setFieldError('');
    setError('');
    setChecking(true);

    try {
      const data = await checkPrice({
        month: currentMonth,
        today,
        price: numericPrice,
      });

      if (requestId === requestIdRef.current) {
        setResult(data);
      }
    } catch (requestError) {
      if (requestId === requestIdRef.current) {
        setError(requestError.message);
        setResult(null);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setChecking(false);
      }
    }
  }

  return (
    <section className="card price-check-card" aria-labelledby="price-check-title">
      <div className="price-check-heading">
        <h2 id="price-check-title">Safe daily limit</h2>
        <span className="price-check-tag">Current month only</span>
      </div>
      <p className="price-check-intro">
        Check an item before buying. The price is not saved as an expense.
      </p>

      {!hasBudget ? (
        <p className="price-check-empty">
          Set a monthly budget to calculate a safe daily limit.
        </p>
      ) : (
        <>
          <form
            className="price-check-form"
            noValidate
            aria-busy={checking}
            onSubmit={handleSubmit}
          >
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}

            <div className="form-field">
              <label htmlFor="item-price">Item price (₹)</label>
              <input
                id="item-price"
                name="itemPrice"
                type="text"
                inputMode="decimal"
                value={price}
                disabled={checking}
                autoComplete="off"
                placeholder="0.00"
                aria-invalid={Boolean(fieldError)}
                aria-describedby={
                  fieldError ? 'item-price-error item-price-help' : 'item-price-help'
                }
                onChange={handleChange}
              />
              {fieldError && (
                <p className="field-error" id="item-price-error">
                  {fieldError}
                </p>
              )}
              <p className="field-help" id="item-price-help">
                Days left includes today.
              </p>
            </div>

            <div className="form-actions">
              <button className="button button-primary" type="submit" disabled={checking}>
                {checking ? 'Checking…' : 'Check price'}
              </button>
            </div>
          </form>

          {result ? (
            <PriceCheckResult result={result} />
          ) : (
            <p className="price-check-hint">
              Enter a price to see how it changes your safe daily limit.
            </p>
          )}
        </>
      )}
    </section>
  );
}
