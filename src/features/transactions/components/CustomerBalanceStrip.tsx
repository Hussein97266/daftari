import { formatAmountWithSymbol } from '../../../core/utils/currencyFormatter';
import type { CurrencyBalance } from '../../customers/types';

interface CustomerBalanceStripProps {
  balances: readonly CurrencyBalance[];
  privacyMasked: boolean;
}

export function CustomerBalanceStrip({
  balances,
  privacyMasked,
}: CustomerBalanceStripProps) {
  if (balances.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 text-center">
        <span className="text-sm font-bold text-slate-600">
          خالص — لا توجد مبالغ متبقية
        </span>
      </div>
    );
  }

  return (
    <div
      aria-label="ملخص رصيد العميل حسب العملة"
      className="grid grid-cols-2 gap-2"
    >
      {balances.map((b) => {
        const isDebt = b.netBalance > 0;
        return (
          <div
            key={b.currencyId}
            className={`rounded-2xl border px-3.5 py-2.5 flex flex-col gap-0.5 ${
              isDebt
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
              <span className="truncate">{b.currencyName}</span>
              <span>{isDebt ? 'عليه' : 'له'}</span>
            </div>
            <p className="text-base font-bold tabular-nums">
              {formatAmountWithSymbol(
                b.netBalance,
                b.currencySymbol,
                privacyMasked,
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}
