import { Pencil, Trash2 } from 'lucide-react';
import { formatAmountWithSymbol } from '../../../core/utils/currencyFormatter';
import { formatArabicDateTime } from '../../../core/utils/dateFormatter';
import type { Currency } from '../../currencies/types';
import type { LedgerTransaction } from '../types';

interface TransactionRowProps {
  transaction: LedgerTransaction;
  currency?: Currency;
  privacyMasked: boolean;
  onEdit: (transaction: LedgerTransaction) => void;
  onDelete: (transaction: LedgerTransaction) => void;
}

export function TransactionRow({
  transaction,
  currency,
  privacyMasked,
  onEdit,
  onDelete,
}: TransactionRowProps) {
  const isDebt = transaction.type === 'debt';
  const symbol = currency?.symbol ?? '';

  return (
    <article className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`rounded-lg px-2 py-0.5 text-xs font-bold border ${
              isDebt
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {isDebt ? 'عليه (دين)' : 'له (سداد)'}
          </span>
          <span className="text-xs text-slate-500">
            {formatArabicDateTime(transaction.createdAt)}
          </span>
        </div>

        {transaction.note && (
          <p className="mt-1.5 text-sm text-slate-800 break-words">
            {transaction.note}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="text-end">
          <p
            className={`text-base font-bold tabular-nums ${
              isDebt ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {formatAmountWithSymbol(transaction.amount, symbol, privacyMasked)}
          </p>
          {currency && (
            <p className="text-[11px] text-slate-500">{currency.name}</p>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(transaction)}
            aria-label="تعديل العملية"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 transition"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(transaction)}
            aria-label="حذف العملية"
            className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
