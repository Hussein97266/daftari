import { useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { TransactionType } from '../../../core/constants/appConstants';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import { parsePositiveAmountInput } from '../../../core/utils/currencyFormatter';
import { getLastUsedCurrencyId } from '../../currencies/currencyRepository';
import type { Currency } from '../../currencies/types';
import type { Customer } from '../../customers/types';
import {
  addQuickTransaction,
  updateTransaction,
} from '../transactionRepository';
import type { LedgerTransaction } from '../types';

interface QuickTransactionSheetProps {
  customers: readonly Customer[];
  activeCurrencies: readonly Currency[];
  allCurrencies?: readonly Currency[];
  initialCustomerId?: number;
  initialType?: TransactionType;
  editingTransaction?: LedgerTransaction;
  database?: DaftariDatabase;
  onClose: () => void;
  onSaved?: () => void;
}

export function QuickTransactionSheet({
  customers,
  activeCurrencies,
  allCurrencies,
  initialCustomerId,
  initialType = 'debt',
  editingTransaction,
  database = db,
  onClose,
  onSaved,
}: QuickTransactionSheetProps) {
  const isEditing = editingTransaction?.id !== undefined;

  const selectableCurrencies = useMemo(() => {
    if (!editingTransaction || !allCurrencies) {
      return activeCurrencies;
    }
    if (activeCurrencies.some((c) => c.id === editingTransaction.currencyId)) {
      return activeCurrencies;
    }
    const inactiveUsed = allCurrencies.find(
      (c) => c.id === editingTransaction.currencyId,
    );
    return inactiveUsed ? [...activeCurrencies, inactiveUsed] : activeCurrencies;
  }, [activeCurrencies, allCurrencies, editingTransaction]);

  const [customerId, setCustomerId] = useState<number | ''>(
    editingTransaction?.customerId ??
      initialCustomerId ??
      customers[0]?.id ??
      '',
  );
  const [type, setType] = useState<TransactionType>(
    editingTransaction?.type ?? initialType,
  );
  const [amountInput, setAmountInput] = useState(
    editingTransaction ? String(editingTransaction.amount) : '',
  );
  const [currencyId, setCurrencyId] = useState<number | undefined>(() =>
    editingTransaction
      ? editingTransaction.currencyId
      : getLastUsedCurrencyId(selectableCurrencies),
  );
  const [note, setNote] = useState(editingTransaction?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const effectiveCurrencyId =
    currencyId && selectableCurrencies.some((c) => c.id === currencyId)
      ? currencyId
      : selectableCurrencies[0]?.id;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (customerId === '') {
      setError('يرجى اختيار العميل');
      return;
    }

    if (effectiveCurrencyId === undefined) {
      setError('لا توجد عملة نشطة متاحة');
      return;
    }

    const parsedAmount = parsePositiveAmountInput(amountInput);
    if (parsedAmount === null) {
      setError('يرجى إدخال مبلغ صحيح أكبر من الصفر');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && editingTransaction?.id !== undefined) {
        await updateTransaction(
          editingTransaction.id,
          {
            currencyId: effectiveCurrencyId,
            amount: parsedAmount,
            type,
            note,
          },
          database,
        );
      } else {
        await addQuickTransaction(
          {
            customerId,
            currencyId: effectiveCurrencyId,
            amount: parsedAmount,
            type,
            note,
          },
          database,
        );
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ العملية');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-tx-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-xl border border-slate-200 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2
              id="quick-tx-title"
              className="text-lg font-bold text-slate-900"
            >
              {isEditing ? 'تعديل العملية' : 'تسجيل عملية سريعة'}
            </h2>
            {(initialCustomerId !== undefined || isEditing) && selectedCustomer && (
              <p className="text-xs font-semibold text-teal-700 mt-0.5">
                العميل: {selectedCustomer.name}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex items-center justify-center rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {initialCustomerId === undefined && !isEditing && (
            <div>
              <label
                htmlFor="quick-tx-customer"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                العميل
              </label>
              <select
                id="quick-tx-customer"
                value={customerId}
                onChange={(e) =>
                  setCustomerId(
                    e.target.value === '' ? '' : Number(e.target.value),
                  )
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-base font-semibold text-slate-900 focus:border-teal-600 focus:outline-none"
              >
                {customers.length === 0 ? (
                  <option value="">لا يوجد عملاء بعد</option>
                ) : (
                  customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.category})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div
            className="grid grid-cols-2 gap-2"
            role="group"
            aria-label="نوع العملية"
          >
            <button
              type="button"
              aria-pressed={type === 'debt'}
              onClick={() => setType('debt')}
              className={`rounded-xl py-3 text-sm font-bold border transition ${
                type === 'debt'
                  ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                  : 'bg-rose-50/50 border-rose-200 text-rose-800 hover:bg-rose-50'
              }`}
            >
              عليه (دين)
            </button>
            <button
              type="button"
              aria-pressed={type === 'payment'}
              onClick={() => setType('payment')}
              className={`rounded-xl py-3 text-sm font-bold border transition ${
                type === 'payment'
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-sm'
                  : 'bg-emerald-50/50 border-emerald-200 text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              له (سداد)
            </button>
          </div>

          <div>
            <label
              htmlFor="quick-tx-amount"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              المبلغ
            </label>
            <input
              id="quick-tx-amount"
              type="text"
              inputMode="decimal"
              autoFocus
              dir="ltr"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="0"
              className="w-full rounded-2xl border-2 border-slate-300 px-4 py-3.5 text-center text-3xl font-bold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 mb-1.5">
              العملة
            </span>
            <div className="grid grid-cols-2 gap-2">
              {selectableCurrencies.map((currency) => {
                const selected = effectiveCurrencyId === currency.id;
                return (
                  <button
                    key={currency.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCurrencyId(currency.id)}
                    className={`rounded-xl border px-3 py-2.5 text-sm font-bold flex items-center justify-between transition ${
                      selected
                        ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{currency.name}</span>
                    <span
                      className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                        selected
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {currency.symbol}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-tx-note"
              className="block text-xs font-semibold text-slate-600 mb-1"
            >
              ملاحظة (اختياري)
            </label>
            <input
              id="quick-tx-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثال: مقاضي، دقيق، دفعة نقدية..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || customers.length === 0}
            className={`w-full rounded-2xl py-3.5 text-base font-bold text-white shadow-sm disabled:opacity-60 transition ${
              type === 'debt'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {saving
              ? 'جارٍ الحفظ...'
              : isEditing
                ? 'حفظ التعديلات'
                : 'حفظ العملية'}
          </button>
        </form>
      </div>
    </div>
  );
}
