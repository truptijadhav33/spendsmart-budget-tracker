import { useEffect, useState } from 'react';
import { getBudget, setBudget as putBudget } from '../api/budgets.js';
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../api/expenses.js';
import { getSummary } from '../api/summary.js';
import BudgetForm from '../components/BudgetForm.jsx';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import MonthSelector from '../components/MonthSelector.jsx';
import PriceCheckCard from '../components/PriceCheckCard.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import { useMonthLoader } from '../hooks/useMonthLoader.js';
import { getCurrentMonth, getTodayString } from '../utils/dates.js';

const NO_EXPENSES = [];

function fetchSummary(month) {
  return getSummary(month, getTodayString());
}

export default function ExpensesPage() {
  const [month, setMonth] = useState(getCurrentMonth);
  const [budgetFormError, setBudgetFormError] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  const [editingExpense, setEditingExpense] = useState(null);
  const [formVersion, setFormVersion] = useState(0);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmingId, setConfirmingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const expensesLoader = useMonthLoader(listExpenses, NO_EXPENSES);
  const budgetLoader = useMonthLoader(getBudget);
  const summaryLoader = useMonthLoader(fetchSummary);

  const {
    data: expenses,
    status,
    error: loadError,
    load: loadExpenses,
    reset: resetExpenses,
    invalidate: invalidateExpenses,
    setData: setExpenses,
  } = expensesLoader;
  const {
    data: budget,
    status: budgetStatus,
    error: budgetError,
    load: loadBudget,
    reset: resetBudget,
    invalidate: invalidateBudget,
    setSuccess: setBudgetSuccess,
  } = budgetLoader;
  const {
    data: summary,
    status: summaryStatus,
    error: summaryError,
    load: loadSummary,
    reset: resetSummary,
    invalidate: invalidateSummary,
  } = summaryLoader;

  const busy = saving || Boolean(deletingId) || savingBudget;

  useEffect(() => {
    loadExpenses(month);
    loadBudget(month);
    loadSummary(month);

    return () => {
      invalidateExpenses();
      invalidateBudget();
      invalidateSummary();
    };
  }, [
    month,
    loadExpenses,
    loadBudget,
    loadSummary,
    invalidateExpenses,
    invalidateBudget,
    invalidateSummary,
  ]);

  function invalidateMonthRequests() {
    invalidateExpenses();
    invalidateBudget();
    invalidateSummary();
  }

  function resetMonthData() {
    resetExpenses();
    resetBudget();
    resetSummary();
    setBudgetFormError('');
  }

  function handleMonthChange(nextMonth) {
    if (nextMonth === month || busy) {
      return;
    }

    invalidateMonthRequests();
    setMonth(nextMonth);
    resetMonthData();
    setEditingExpense(null);
    setFormVersion((version) => version + 1);
    setFormError('');
    setConfirmingId(null);
    setActionError('');
  }

  async function handleSave(values) {
    setSaving(true);
    setFormError('');

    try {
      const saved = editingExpense
        ? await updateExpense(editingExpense._id, values)
        : await createExpense(values);
      const savedMonth = saved.date.slice(0, 7);

      setEditingExpense(null);
      setFormVersion((version) => version + 1);
      setConfirmingId(null);
      setActionError('');

      if (savedMonth === month) {
        loadExpenses(month);
        loadSummary(month);
      } else {
        invalidateMonthRequests();
        resetMonthData();
        setMonth(savedMonth);
      }
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveBudget(amount) {
    if (savingBudget) {
      return;
    }

    setSavingBudget(true);
    setBudgetFormError('');

    try {
      const saved = await putBudget({ month, amount });
      setBudgetSuccess(saved);
      await loadSummary(month);
    } catch (error) {
      setBudgetFormError(error.message);
    } finally {
      setSavingBudget(false);
    }
  }

  function handleCancelEdit() {
    setEditingExpense(null);
    setFormVersion((version) => version + 1);
    setFormError('');
  }

  function handleEdit(expense) {
    if (busy) {
      return;
    }

    setEditingExpense(expense);
    setFormError('');
    setConfirmingId(null);
    setActionError('');
  }

  function handleAskDelete(id) {
    if (busy) {
      return;
    }

    setConfirmingId(id);
    setActionError('');
  }

  async function handleConfirmDelete(id) {
    if (deletingId) {
      return;
    }

    setDeletingId(id);
    setActionError('');

    try {
      await deleteExpense(id);
      setExpenses((current) => current.filter((expense) => expense._id !== id));
      setConfirmingId(null);
      loadSummary(month);

      if (editingExpense?._id === id) {
        setEditingExpense(null);
        setFormVersion((version) => version + 1);
        setFormError('');
      }
    } catch (error) {
      setActionError(error.message);

      if (error.status === 404) {
        setConfirmingId(null);
        loadExpenses(month);
        loadSummary(month);
      }
    } finally {
      setDeletingId(null);
    }
  }

  const isCurrentMonth =
    summaryStatus === 'success' &&
    summary !== null &&
    summary.month === getTodayString().slice(0, 7);

  return (
    <div className="page-shell">
      <header className="app-header">
        <p className="eyebrow">SpendSmart</p>
        <h1>Track your expenses</h1>
        <p className="subtitle">
          Add, edit, or remove expenses and switch months to see where your money went.
        </p>
      </header>

      <main className="page-content">
        <MonthSelector month={month} onChange={handleMonthChange} disabled={busy} />

        <SummaryCard
          month={month}
          summary={summary}
          status={summaryStatus}
          error={summaryError}
          onRetry={() => loadSummary(month)}
        />

        {isCurrentMonth && <PriceCheckCard summary={summary} />}

        <div className="workspace">
          <div className="side-column">
            <BudgetForm
              month={month}
              budget={budget}
              status={budgetStatus}
              saving={savingBudget}
              disabled={saving || Boolean(deletingId)}
              error={budgetStatus === 'error' ? budgetError : budgetFormError}
              onSave={handleSaveBudget}
              onRetry={() => loadBudget(month)}
              onClearError={() => setBudgetFormError('')}
            />

            <ExpenseForm
              key={`${month}-${editingExpense?._id ?? 'new'}-${formVersion}`}
              month={month}
              expense={editingExpense}
              saving={saving}
              disabled={Boolean(deletingId) || savingBudget}
              error={formError}
              onSave={handleSave}
              onCancel={handleCancelEdit}
              onClearError={() => setFormError('')}
            />
          </div>

          <ExpenseList
            month={month}
            expenses={expenses}
            status={status}
            error={loadError}
            onRetry={() => loadExpenses(month)}
            editingId={editingExpense?._id ?? null}
            confirmingId={confirmingId}
            deletingId={deletingId}
            actionError={actionError}
            actionsDisabled={busy}
            onEdit={handleEdit}
            onAskDelete={handleAskDelete}
            onCancelDelete={() => setConfirmingId(null)}
            onConfirmDelete={handleConfirmDelete}
          />
        </div>
      </main>
    </div>
  );
}
