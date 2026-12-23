import { useState } from 'react';
import { CATEGORIES } from '../utils/categories.js';
import { getDefaultDateForMonth, isValidDateString } from '../utils/dates.js';
import { getMoneyError } from '../utils/money.js';

function getInitialValues(expense, month) {
  if (expense) {
    return {
      title: expense.title,
      amount: String(expense.amount),
      category: expense.category,
      date: expense.date,
    };
  }

  return {
    title: '',
    amount: '',
    category: 'Food',
    date: getDefaultDateForMonth(month),
  };
}

function validateValues(values) {
  const errors = {};
  const title = values.title.trim();
  const amount = Number(values.amount);

  if (!title) {
    errors.title = 'Enter a title.';
  } else if (title.length > 60) {
    errors.title = 'Keep the title to 60 characters or fewer.';
  }

  const amountError = getMoneyError(values.amount, 'an amount');
  if (amountError) {
    errors.amount = amountError;
  }

  if (!CATEGORIES.includes(values.category)) {
    errors.category = 'Choose a category.';
  }

  if (!values.date) {
    errors.date = 'Choose a date.';
  } else if (!isValidDateString(values.date)) {
    errors.date = 'Enter a valid date in YYYY-MM-DD format.';
  }

  return { errors, title, amount };
}

export default function ExpenseForm({
  month,
  expense,
  saving,
  disabled = false,
  error,
  onSave,
  onCancel,
  onClearError,
}) {
  const [values, setValues] = useState(() => getInitialValues(expense, month));
  const [fieldErrors, setFieldErrors] = useState({});
  const isEditing = Boolean(expense);
  const isBusy = saving || disabled;

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }));

    if (fieldErrors[field]) {
      setFieldErrors((current) => ({ ...current, [field]: undefined }));
    }

    if (error) {
      onClearError();
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const { errors, title, amount } = validateValues(values);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      return;
    }

    onSave({
      title,
      amount,
      category: values.category,
      date: values.date,
    });
  }

  return (
    <section className="card form-card" aria-labelledby="expense-form-title">
      <h2 id="expense-form-title">{isEditing ? 'Edit expense' : 'Add an expense'}</h2>

      <form noValidate aria-busy={saving} onSubmit={handleSubmit}>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <div className="form-field">
          <label htmlFor="expense-title">Title</label>
          <input
            id="expense-title"
            name="title"
            type="text"
            value={values.title}
            maxLength={60}
            required
            disabled={isBusy}
            autoComplete="off"
            autoFocus={isEditing}
            placeholder="e.g. Lunch with friends"
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? 'expense-title-error' : undefined}
            onChange={(event) => updateField('title', event.target.value)}
          />
          {fieldErrors.title && (
            <p className="field-error" id="expense-title-error">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="expense-amount">Amount (₹)</label>
          <input
            id="expense-amount"
            name="amount"
            type="number"
            inputMode="decimal"
            value={values.amount}
            min="0"
            step="0.01"
            required
            disabled={isBusy}
            placeholder="0.00"
            aria-invalid={Boolean(fieldErrors.amount)}
            aria-describedby={fieldErrors.amount ? 'expense-amount-error' : undefined}
            onChange={(event) => updateField('amount', event.target.value)}
          />
          {fieldErrors.amount && (
            <p className="field-error" id="expense-amount-error">
              {fieldErrors.amount}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="expense-category">Category</label>
          <select
            id="expense-category"
            name="category"
            value={values.category}
            required
            disabled={isBusy}
            aria-invalid={Boolean(fieldErrors.category)}
            aria-describedby={fieldErrors.category ? 'expense-category-error' : undefined}
            onChange={(event) => updateField('category', event.target.value)}
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          {fieldErrors.category && (
            <p className="field-error" id="expense-category-error">
              {fieldErrors.category}
            </p>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="expense-date">Date</label>
          <input
            id="expense-date"
            name="date"
            type="date"
            value={values.date}
            required
            disabled={isBusy}
            aria-invalid={Boolean(fieldErrors.date)}
            aria-describedby={fieldErrors.date ? 'expense-date-error' : undefined}
            onChange={(event) => updateField('date', event.target.value)}
          />
          {fieldErrors.date && (
            <p className="field-error" id="expense-date-error">
              {fieldErrors.date}
            </p>
          )}
        </div>

        <div className="form-actions">
          <button className="button button-primary" type="submit" disabled={isBusy}>
            {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Add expense'}
          </button>
          {isEditing && (
            <button
              className="button button-secondary"
              type="button"
              disabled={isBusy}
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
