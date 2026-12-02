import { formatAmount } from '../../../core/utils/currencyFormatter';
import type { CurrencyTotals } from '../types';

interface SummaryHeaderCardProps {
  totals: CurrencyTotals[];
  privacyMasked: boolean;
}

export function SummaryHeaderCard({
  totals,
  privacyMasked,
}: SummaryHeaderCardProps) {
  if (totals.length === 0) {
    return (
      <section className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 text-center text-sm text-slate-500">
        لا توجد عملات نشطة حالياً
      </section>
    );
  }

  return (
    <section
      aria-label="ملخص الأرصدة حسب العملة"
      className="grid grid-cols-2 gap-2.5"
    >
      {totals.map((item) => (
        <div
          key={item.currencyId}
          className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
            <span className="text-xs font-bold text-slate-800 truncate">
              {item.currencyName}
            </span>
            <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-[11px] font-bold text-teal-800">
              {item.currencySymbol}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-slate-500">
                لك عند الناس
              </span>
              <span
                className={`text-sm font-bold text-emerald-700 tabular-nums ${
                  privacyMasked ? 'tracking-widest' : ''
                }`}
              >
                {formatAmount(item.receivables, privacyMasked)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-slate-500">
                عليك للناس
              </span>
              <span
                className={`text-sm font-bold text-rose-700 tabular-nums ${
                  privacyMasked ? 'tracking-widest' : ''
                }`}
              >
                {formatAmount(item.payables, privacyMasked)}
              </span>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
