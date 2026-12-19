'use client';

import { useMemo, useState } from 'react';
import {
  IndianRupee,
  Plus,
  Printer,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import {
  EXPENSE_CATEGORY_LABELS,
  formatCurrency,
  formatDate,
  PAYMENT_MODE_LABELS,
} from '@/lib/format';
import type { ExpenseCategory, Payment, PaymentMode } from '@/types/yatra';

export default function FinancePage() {
  const { state, hydrated, addPayment, deletePayment, addExpense, deleteExpense } = useYatra();

  const [tab, setTab] = useState<'payments' | 'dues' | 'expenses'>('payments');
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);

  const [newPayment, setNewPayment] = useState({
    groupId: state.groups[0]?.id || '',
    amount: '',
    paymentDate: '',
    mode: 'upi' as PaymentMode,
    referenceNo: '',
    notes: '',
  });

  const [newExpense, setNewExpense] = useState({
    category: 'bus' as ExpenseCategory,
    vendorName: '',
    description: '',
    amount: '',
    expenseDate: '',
    mode: 'bank' as PaymentMode,
    referenceNo: '',
  });

  const groupMap = useMemo(() => new Map(state.groups.map((g) => [g.id, g])), [state.groups]);

  const groupSummaries = useMemo(() => {
    return state.groups.map((g) => {
      const count = state.pilgrims.filter((p) => p.groupId === g.id).length;
      const fee = g.feePerPersonOverride ?? state.trip.defaultFeePerPerson;
      const totalDue = count * fee;
      const totalPaid = state.payments
        .filter((pay) => pay.groupId === g.id)
        .reduce((sum, pay) => sum + pay.amount, 0);
      return { group: g, count, fee, totalDue, totalPaid, balance: totalDue - totalPaid };
    });
  }, [state.groups, state.pilgrims, state.payments, state.trip.defaultFeePerPerson]);

  const totalDueAll = groupSummaries.reduce((sum, x) => sum + x.totalDue, 0);
  const totalPaidAll = state.payments.reduce((sum, p) => sum + p.amount, 0);
  const totalExpensesAll = state.expenses.reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalPaidAll - totalExpensesAll;

  const expenseByCategory = useMemo(() => {
    const map = new Map<ExpenseCategory, number>();
    for (const e of state.expenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [state.expenses]);

  if (!hydrated) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading ledger...</div>;
  }

  if (state.activeRole === 'coordinator') {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-stone-900">Restricted to Admin & Accounts</p>
        <p className="text-sm text-stone-500 mt-1">
          Switch the Active Role Preview in the sidebar to manage payments, receipts, and expenses.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-stone-900">Payments &amp; Expenses Ledger</h2>
          <p className="text-sm text-stone-600">
            Track group fee installments, pending dues, receipts, and vendor payouts in one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              setNewPayment((prev) => ({
                ...prev,
                groupId: prev.groupId || state.groups[0]?.id || '',
                paymentDate: prev.paymentDate || today,
              }));
              setShowAddPayment(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Record Payment
          </button>
          <button
            type="button"
            onClick={() => {
              const today = new Date().toISOString().slice(0, 10);
              setNewExpense((prev) => ({ ...prev, expenseDate: prev.expenseDate || today }));
              setShowAddExpense(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            Record Expense
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-stone-500">Expected Collection</p>
          <p className="mt-1.5 text-2xl font-bold text-stone-900">{formatCurrency(totalDueAll)}</p>
          <p className="text-[11px] text-stone-500 mt-1">
            {formatCurrency(Math.max(0, totalDueAll - totalPaidAll))} pending
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-semibold uppercase text-emerald-800 flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" /> Payments Received
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-950">{formatCurrency(totalPaidAll)}</p>
          <p className="text-[11px] text-emerald-800 mt-1">{state.payments.length} receipts issued</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="text-xs font-semibold uppercase text-amber-800 flex items-center gap-1">
            <TrendingDown className="h-3.5 w-3.5" /> Expenses Done
          </p>
          <p className="mt-1.5 text-2xl font-bold text-amber-950">{formatCurrency(totalExpensesAll)}</p>
          <p className="text-[11px] text-amber-800 mt-1">{state.expenses.length} expense entries</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-stone-500 flex items-center gap-1">
            <IndianRupee className="h-3.5 w-3.5" /> Net Cash Balance
          </p>
          <p className={`mt-1.5 text-2xl font-bold ${netBalance >= 0 ? 'text-stone-900' : 'text-rose-700'}`}>
            {formatCurrency(netBalance)}
          </p>
          <p className="text-[11px] text-stone-500 mt-1">Collected minus Spent</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="no-print flex gap-2 border-b border-stone-200">
        {(
          [
            { id: 'payments', label: `Payments Received (${state.payments.length})` },
            { id: 'dues', label: `Group Dues (${groupSummaries.filter((x) => x.balance > 0).length} pending)` },
            { id: 'expenses', label: `Expenses (${state.expenses.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === t.id
                ? 'border-amber-600 text-amber-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'payments' && (
        <div className="no-print rounded-xl border border-stone-200 bg-white overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stone-50 text-stone-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2.5 text-left">Receipt #</th>
                <th className="px-3 py-2.5 text-left">Date</th>
                <th className="px-3 py-2.5 text-left">Group Head</th>
                <th className="px-3 py-2.5 text-left">Mode / Ref</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {state.payments.map((pay) => {
                const g = groupMap.get(pay.groupId);
                return (
                  <tr key={pay.id} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 font-mono font-semibold text-stone-900">{pay.receiptNo}</td>
                    <td className="px-3 py-2.5 text-stone-600">{formatDate(pay.paymentDate)}</td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-stone-900">{g?.headName || '—'}</p>
                      <p className="text-[11px] text-stone-500">{g?.groupCode} • {pay.notes}</p>
                    </td>
                    <td className="px-3 py-2.5 text-stone-700">
                      {PAYMENT_MODE_LABELS[pay.mode]}
                      {pay.referenceNo ? ` • ${pay.referenceNo}` : ''}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-emerald-700">
                      {formatCurrency(pay.amount)}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(pay)}
                        className="text-amber-700 font-semibold hover:underline"
                      >
                        Receipt
                      </button>
                      {state.activeRole === 'admin' && (
                        <button
                          type="button"
                          onClick={() => deletePayment(pay.id)}
                          className="text-stone-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'dues' && (
        <div className="no-print rounded-xl border border-stone-200 bg-white overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-stone-50 text-stone-500 uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2.5 text-left">Group</th>
                <th className="px-3 py-2.5 text-left">Head Phone</th>
                <th className="px-3 py-2.5 text-right">Members</th>
                <th className="px-3 py-2.5 text-right">Total Fee</th>
                <th className="px-3 py-2.5 text-right">Paid</th>
                <th className="px-4 py-2.5 text-right">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {groupSummaries
                .sort((a, b) => b.balance - a.balance)
                .map((row) => (
                  <tr key={row.group.id} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 font-semibold text-stone-900">
                      {row.group.groupCode} — {row.group.headName}
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">{row.group.headPhone}</td>
                    <td className="px-3 py-2.5 text-right">{row.count}</td>
                    <td className="px-3 py-2.5 text-right">{formatCurrency(row.totalDue)}</td>
                    <td className="px-3 py-2.5 text-right text-emerald-700 font-medium">
                      {formatCurrency(row.totalPaid)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          row.balance <= 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {row.balance <= 0 ? 'Paid Full' : formatCurrency(row.balance)}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'expenses' && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="rounded-xl border border-stone-200 bg-white overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-stone-50 text-stone-500 uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-2.5 text-left">Date</th>
                  <th className="px-3 py-2.5 text-left">Category</th>
                  <th className="px-3 py-2.5 text-left">Vendor / Description</th>
                  <th className="px-3 py-2.5 text-left">Mode</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {state.expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-stone-50">
                    <td className="px-4 py-2.5 text-stone-600">{formatDate(exp.expenseDate)}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        {EXPENSE_CATEGORY_LABELS[exp.category]}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-stone-900">{exp.vendorName}</p>
                      <p className="text-[11px] text-stone-500">{exp.description}</p>
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">{PAYMENT_MODE_LABELS[exp.mode]}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-stone-900 whitespace-nowrap">
                      {formatCurrency(exp.amount)}
                      {state.activeRole === 'admin' && (
                        <button
                          type="button"
                          onClick={() => deleteExpense(exp.id)}
                          className="ml-2 text-stone-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-bold text-stone-900">Expense Breakdown</h3>
            {expenseByCategory.map(([cat, amt]) => {
              const pct = totalExpensesAll > 0 ? Math.round((amt / totalExpensesAll) * 100) : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-stone-700">{EXPENSE_CATEGORY_LABELS[cat]}</span>
                    <span className="font-bold text-stone-900">
                      {formatCurrency(amt)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                    <div className="h-full rounded-full bg-amber-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4 print-full">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-stone-900">Payment Receipt</h3>
                <p className="text-xs text-stone-500">{state.trip.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="no-print text-stone-400 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-stone-500">Receipt No</span>
                <span className="font-mono font-bold">{receiptPayment.receiptNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Date</span>
                <span>{formatDate(receiptPayment.paymentDate)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Received From</span>
                <span className="font-semibold">
                  {groupMap.get(receiptPayment.groupId)?.headName} (
                  {groupMap.get(receiptPayment.groupId)?.groupCode})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Payment Mode</span>
                <span>
                  {PAYMENT_MODE_LABELS[receiptPayment.mode]}
                  {receiptPayment.referenceNo ? ` (${receiptPayment.referenceNo})` : ''}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold text-emerald-800">
                <span>Amount Received</span>
                <span>{formatCurrency(receiptPayment.amount)}</span>
              </div>
            </div>
            <div className="no-print flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Payment Modal */}
      {showAddPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(newPayment.amount);
              if (!newPayment.groupId || !amt || amt <= 0) return;
              const created = addPayment({
                groupId: newPayment.groupId,
                amount: amt,
                paymentDate: newPayment.paymentDate,
                mode: newPayment.mode,
                referenceNo: newPayment.referenceNo.trim(),
                notes: newPayment.notes.trim(),
              });
              setShowAddPayment(false);
              setNewPayment({
                groupId: state.groups[0]?.id || '',
                amount: '',
                paymentDate: new Date().toISOString().slice(0, 10),
                mode: 'upi',
                referenceNo: '',
                notes: '',
              });
              setReceiptPayment(created);
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Record Payment Received</h3>
              <button type="button" onClick={() => setShowAddPayment(false)} className="text-stone-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Group Head *</span>
              <select
                required
                value={newPayment.groupId}
                onChange={(e) => setNewPayment({ ...newPayment, groupId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              >
                {groupSummaries.map((row) => (
                  <option key={row.group.id} value={row.group.id}>
                    {row.group.groupCode} — {row.group.headName} (Due: {formatCurrency(Math.max(0, row.balance))})
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Amount (₹) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  value={newPayment.amount}
                  onChange={(e) => setNewPayment({ ...newPayment, amount: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Date</span>
                <input
                  type="date"
                  value={newPayment.paymentDate}
                  onChange={(e) => setNewPayment({ ...newPayment, paymentDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Payment Mode</span>
                <select
                  value={newPayment.mode}
                  onChange={(e) => setNewPayment({ ...newPayment, mode: e.target.value as PaymentMode })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Reference / UTR</span>
                <input
                  value={newPayment.referenceNo}
                  onChange={(e) => setNewPayment({ ...newPayment, referenceNo: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Notes</span>
              <input
                value={newPayment.notes}
                onChange={(e) => setNewPayment({ ...newPayment, notes: e.target.value })}
                placeholder="Installment / Full payment"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddPayment(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Save &amp; Generate Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Expense Modal */}
      {showAddExpense && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = Number(newExpense.amount);
              if (!newExpense.vendorName.trim() || !amt || amt <= 0) return;
              addExpense({
                category: newExpense.category,
                vendorName: newExpense.vendorName.trim(),
                description: newExpense.description.trim() || newExpense.vendorName.trim(),
                amount: amt,
                expenseDate: newExpense.expenseDate,
                mode: newExpense.mode,
                referenceNo: newExpense.referenceNo.trim(),
              });
              setShowAddExpense(false);
              setNewExpense({
                category: 'bus',
                vendorName: '',
                description: '',
                amount: '',
                expenseDate: new Date().toISOString().slice(0, 10),
                mode: 'bank',
                referenceNo: '',
              });
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-stone-900">Record Expense</h3>
              <button type="button" onClick={() => setShowAddExpense(false)} className="text-stone-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Category</span>
                <select
                  value={newExpense.category}
                  onChange={(e) =>
                    setNewExpense({ ...newExpense, category: e.target.value as ExpenseCategory })
                  }
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Amount (₹) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  value={newExpense.amount}
                  onChange={(e) => setNewExpense({ ...newExpense, amount: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Vendor / Payee *</span>
              <input
                required
                value={newExpense.vendorName}
                onChange={(e) => setNewExpense({ ...newExpense, vendorName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-stone-600">Description</span>
              <input
                value={newExpense.description}
                onChange={(e) => setNewExpense({ ...newExpense, description: e.target.value })}
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="block">
                <span className="font-medium text-stone-600">Date</span>
                <input
                  type="date"
                  value={newExpense.expenseDate}
                  onChange={(e) => setNewExpense({ ...newExpense, expenseDate: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="font-medium text-stone-600">Mode</span>
                <select
                  value={newExpense.mode}
                  onChange={(e) => setNewExpense({ ...newExpense, mode: e.target.value as PaymentMode })}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                >
                  <option value="bank">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddExpense(false)}
                className="rounded-lg border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
