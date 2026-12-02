import { Pencil, PlusCircle, Trash2 } from 'lucide-react';
import { formatAmountWithSymbol } from '../../../core/utils/currencyFormatter';
import type { CurrencyBalance, Customer } from '../types';

interface CustomerListItemProps {
  customer: Customer;
  balances: CurrencyBalance[];
  privacyMasked: boolean;
  onSelect?: (customer: Customer) => void;
  onQuickTransaction: (customer: Customer) => void;
  onEdit: (customer: Customer) => void;
  onDelete: (customer: Customer) => void;
}

const CATEGORY_BADGE_STYLES: Record<Customer['category'], string> = {
  زبون: 'bg-sky-50 text-sky-800 border-sky-200',
  مورد: 'bg-amber-50 text-amber-800 border-amber-200',
  صديق: 'bg-purple-50 text-purple-800 border-purple-200',
};

export function CustomerListItem({
  customer,
  balances,
  privacyMasked,
  onSelect,
  onQuickTransaction,
  onEdit,
  onDelete,
}: CustomerListItemProps) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelect?.(customer)}
          aria-label={`فتح كشف حساب ${customer.name}`}
          className="min-w-0 flex-1 text-start rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600/30"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-slate-900 truncate">
              {customer.name}
            </h3>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_BADGE_STYLES[customer.category]}`}
            >
              {customer.category}
            </span>
          </div>
          {customer.phone && (
            <p
              dir="ltr"
              className="mt-0.5 text-xs text-slate-500 text-end tabular-nums"
            >
              {customer.phone}
            </p>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onQuickTransaction(customer)}
            aria-label={`عملية سريعة لـ ${customer.name}`}
            className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white hover:bg-teal-700 active:scale-95 transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>عملية</span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(customer)}
            aria-label={`تعديل ${customer.name}`}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 active:scale-95 transition"
          >
            <Pencil className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(customer)}
            aria-label={`حذف ${customer.name}`}
            className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-700 hover:bg-rose-100 active:scale-95 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelect?.(customer)}
        className="flex flex-wrap items-center gap-1.5 text-start"
      >
        {balances.length === 0 ? (
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
            خالص (لا يوجد رصيد)
          </span>
        ) : (
          balances.map((b) => {
            const isDebt = b.netBalance > 0;
            return (
              <span
                key={b.currencyId}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums border ${
                  isDebt
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                <span>{isDebt ? 'عليه' : 'له'}</span>
                <span>
                  {formatAmountWithSymbol(
                    b.netBalance,
                    b.currencySymbol,
                    privacyMasked,
                  )}
                </span>
              </span>
            );
          })
        )}
      </button>
    </article>
  );
}
