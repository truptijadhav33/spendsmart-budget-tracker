import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createExpense,
  deleteExpense,
  listExpenses,
  updateExpense,
} from '../api/expenses.js';
import ExpenseForm from '../components/ExpenseForm.jsx';
import ExpenseList from '../components/ExpenseList.jsx';
import MonthSelector from '../components/MonthSelector.jsx';
import { getCurrentMonth } from '../utils/dates.js';

export default function ExpensesPage() {
  const [month, setMonth] = useState(getCurrentMonth);
  const [expenses, setExpenses] = useState([]);
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');

  const [editingExpense, setEditingExpense] = useState(null);
  const [formVersion, setFormVersion] = useState(0);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmingId, setConfirmingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const requestIdRef = useRef(0);
  const busy = saving || Boolean(deletingId);

  const loadExpenses = useCallback(async (monthToLoad) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setStatus('loading');
    setLoadError('');

    try {
      const data = await listExpenses(monthToLoad);

      if (requestId !== requestIdRef.current) {
        return;
      }

      setExpenses(data);
      setStatus('success');
    } catch (error) {
      if (requestId !== requestIdRef.current) {
        return;
      }

      setLoadError(error.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadExpenses(month);

    return () => {
      requestIdRef.current += 1;
    };
  }, [month, loadExpenses]);

  function handleMonthChange(nextMonth) {
    if (nextMonth === month || busy) {
      return;
    }

    setMonth(nextMonth);
    setExpenses([]);
    setStatus('loading');
    setLoadError('');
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
      } else {
        setExpenses([]);
        setStatus('loading');
        setLoadError('');
        setMonth(savedMonth);
      }
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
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
      }
    } finally {
      setDeletingId(null);
    }
  }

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

        <div className="workspace">
          <ExpenseForm
            key={`${month}-${editingExpense?._id ?? 'new'}-${formVersion}`}
            month={month}
            expense={editingExpense}
            saving={saving}
            disabled={Boolean(deletingId)}
            error={formError}
            onSave={handleSave}
            onCancel={handleCancelEdit}
            onClearError={() => setFormError('')}
          />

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
