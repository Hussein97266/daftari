import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import { formatAmountWithSymbol } from '../../../core/utils/currencyFormatter';
import { deleteTransaction } from '../transactionRepository';
import type { LedgerTransaction } from '../types';

interface ConfirmDeleteTransactionModalProps {
  transaction: LedgerTransaction;
  currencySymbol: string;
  database?: DaftariDatabase;
  onClose: () => void;
}

export function ConfirmDeleteTransactionModal({
  transaction,
  currencySymbol,
  database = db,
  onClose,
}: ConfirmDeleteTransactionModalProps) {
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    if (transaction.id === undefined) return;
    setDeleting(true);
    try {
      await deleteTransaction(transaction.id, database);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-tx-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl border border-slate-200">
        <div className="flex items-center gap-3 text-rose-700 mb-3">
          <div className="rounded-full bg-rose-100 p-2.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h2 id="delete-tx-title" className="text-lg font-bold">
            حذف هذه العملية؟
          </h2>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          سيتم حذف عملية{' '}
          <span className="font-bold text-slate-900">
            {transaction.type === 'debt' ? 'عليه (دين)' : 'له (سداد)'}
          </span>{' '}
          بمبلغ{' '}
          <span className="font-bold text-slate-900 tabular-nums">
            {formatAmountWithSymbol(transaction.amount, currencySymbol)}
          </span>{' '}
          نهائياً وسيتم إعادة حساب الرصيد تلقائياً.
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-rose-600 py-3 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60 transition"
          >
            {deleting ? 'جارٍ الحذف...' : 'نعم، احذف العملية'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
