import { formatExpenseDate, formatMonthLabel } from '../utils/dates.js';
import { formatCurrency } from '../utils/format.js';

function categoryClass(category) {
  return `category-${category.toLowerCase()}`;
}

export default function ExpenseList({
  month,
  expenses,
  status,
  error,
  onRetry,
  editingId,
  confirmingId,
  deletingId,
  actionError,
  actionsDisabled,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}) {
  return (
    <section
      className="card list-card"
      aria-labelledby="expense-list-title"
      aria-busy={status === 'loading'}
    >
      <div className="list-heading">
        <h2 id="expense-list-title">
          Expenses <span className="heading-note">{formatMonthLabel(month)}</span>
        </h2>
        {status === 'success' && (
          <span className="expense-count">
            {expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}
          </span>
        )}
      </div>

      {actionError && (
        <p className="alert" role="alert">
          {actionError}
        </p>
      )}

      {status === 'loading' && (
        <div className="loading-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Loading expenses…</span>
        </div>
      )}

      {status === 'error' && (
        <div className="error-state" role="alert">
          <p>{error || 'Could not load expenses.'}</p>
          <button className="button button-secondary" type="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'success' && expenses.length === 0 && (
        <div className="empty-state">
          <p>No expenses in {formatMonthLabel(month)} yet.</p>
          <p className="muted">Add your first expense using the form.</p>
        </div>
      )}

      {status === 'success' && expenses.length > 0 && (
        <ul className="expense-list">
          {expenses.map((expense) => {
            const isConfirming = confirmingId === expense._id;
            const isDeleting = deletingId === expense._id;
            const isEditing = editingId === expense._id;

            return (
              <li
                key={expense._id}
                className={`expense-item${isEditing ? ' is-editing' : ''}`}
              >
                <div className="expense-main">
                  <div className="expense-info">
                    <h3>{expense.title}</h3>
                    <p className="expense-meta">
                      <span className={`category ${categoryClass(expense.category)}`}>
                        {expense.category}
                      </span>
                      <time dateTime={expense.date}>{formatExpenseDate(expense.date)}</time>
                    </p>
                  </div>
                  <p className="expense-amount">{formatCurrency(expense.amount)}</p>
                </div>

                {!isConfirming && (
                  <div className="expense-actions">
                    <button
                      className="button button-secondary button-small"
                      type="button"
                      disabled={actionsDisabled || isDeleting}
                      aria-label={`Edit ${expense.title}`}
                      onClick={() => onEdit(expense)}
                    >
                      Edit
                    </button>
                    <button
                      className="button button-secondary button-small button-delete"
                      type="button"
                      disabled={actionsDisabled || isDeleting}
                      aria-label={`Delete ${expense.title}`}
                      onClick={() => onAskDelete(expense._id)}
                    >
                      Delete
                    </button>
                  </div>
                )}

                {isConfirming && (
                  <div
                    className="confirm-box"
                    role="group"
                    aria-label={`Confirm deleting ${expense.title}`}
                  >
                    <p>Delete “{expense.title}”? This cannot be undone.</p>
                    <div className="confirm-actions">
                      <button
                        className="button button-danger button-small"
                        type="button"
                        disabled={actionsDisabled || isDeleting}
                        aria-label={`Confirm delete ${expense.title}`}
                        onClick={() => onConfirmDelete(expense._id)}
                      >
                        {isDeleting ? 'Deleting…' : 'Delete expense'}
                      </button>
                      <button
                        className="button button-secondary button-small"
                        type="button"
                        disabled={actionsDisabled || isDeleting}
                        autoFocus
                        onClick={onCancelDelete}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
