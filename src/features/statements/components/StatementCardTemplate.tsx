import { forwardRef } from 'react';
import { STATEMENT_FOOTER } from '../../../core/constants/appConstants';
import { formatAmountWithSymbol } from '../../../core/utils/currencyFormatter';
import { formatArabicDate } from '../../../core/utils/dateFormatter';
import type { Currency } from '../../currencies/types';
import type { CurrencyBalance, Customer } from '../../customers/types';
import {
  getDisplayShopName,
  type ShopProfile,
} from '../../settings/shopProfileStorage';
import type { LedgerTransaction } from '../../transactions/types';
import { sortTransactionsNewestFirst } from '../whatsappStatementService';

interface StatementCardTemplateProps {
  customer: Customer;
  balances: readonly CurrencyBalance[];
  transactions: readonly LedgerTransaction[];
  currencies: readonly Currency[];
  shopProfile: ShopProfile;
  statementDate?: number;
}

export const StatementCardTemplate = forwardRef<
  HTMLDivElement,
  StatementCardTemplateProps
>(function StatementCardTemplate(
  {
    customer,
    balances,
    transactions,
    currencies,
    shopProfile,
    statementDate,
  },
  ref,
) {
  const shopName = getDisplayShopName(shopProfile);
  const currencyMap = new Map(currencies.map((c) => [c.id, c]));
  const latestTen = sortTransactionsNewestFirst(transactions).slice(0, 10);
  const dateLabel = formatArabicDate(statementDate ?? Date.now());

  return (
    <div
      ref={ref}
      dir="rtl"
      className="w-[400px] bg-white text-slate-900 rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
      style={{ fontFamily: '"Cairo", system-ui, sans-serif' }}
    >
      {/* Header */}
      <div className="bg-teal-800 text-white px-5 py-4 flex items-start justify-between gap-3">
        <div>
          <span className="inline-block rounded-md bg-teal-700 px-2 py-0.5 text-[11px] font-bold text-teal-100 mb-1">
            كشف حساب
          </span>
          <h2 className="text-lg font-bold leading-snug">{shopName}</h2>
          {shopProfile.shopPhone.trim() && (
            <p dir="ltr" className="text-xs text-teal-100 text-end tabular-nums">
              {shopProfile.shopPhone.trim()}
            </p>
          )}
        </div>
        <div className="text-end shrink-0">
          <p className="text-[11px] text-teal-200">تاريخ الكشف</p>
          <p className="text-xs font-bold">{dateLabel}</p>
        </div>
      </div>

      {/* Customer Info */}
      <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] text-slate-500">العميل</p>
          <p className="text-base font-bold text-slate-900">{customer.name}</p>
        </div>
        {customer.phone && (
          <p dir="ltr" className="text-xs font-semibold text-slate-600 tabular-nums">
            {customer.phone}
          </p>
        )}
      </div>

      {/* Latest 10 Transactions Table */}
      <div className="px-5 py-3">
        <p className="text-xs font-bold text-slate-700 mb-2">
          آخر العمليات ({latestTen.length})
        </p>

        {latestTen.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center bg-slate-50 rounded-xl">
            لا توجد عمليات مسجلة
          </p>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5 text-start font-semibold">التاريخ</th>
                <th className="py-1.5 text-start font-semibold">البيان</th>
                <th className="py-1.5 text-end font-semibold">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              {latestTen.map((tx, idx) => {
                const curr = currencyMap.get(tx.currencyId);
                const symbol = curr?.symbol ?? '';
                const isDebt = tx.type === 'debt';
                return (
                  <tr
                    key={tx.id ?? idx}
                    className="border-b border-slate-100 last:border-b-0"
                  >
                    <td className="py-1.5 text-slate-500 whitespace-nowrap">
                      {formatArabicDate(tx.createdAt)}
                    </td>
                    <td className="py-1.5 px-1.5 text-slate-700 max-w-[140px] truncate">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold me-1 ${
                          isDebt
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {isDebt ? 'عليه' : 'له'}
                      </span>
                      {tx.note ?? ''}
                    </td>
                    <td
                      className={`py-1.5 text-end font-bold tabular-nums whitespace-nowrap ${
                        isDebt ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {formatAmountWithSymbol(tx.amount, symbol)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Net Balance Summary */}
      <div className="px-5 py-3 bg-slate-50 border-t border-slate-200">
        <p className="text-xs font-bold text-slate-700 mb-2">
          صافي الرصيد حسب العملة
        </p>

        {balances.length === 0 ? (
          <div className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-center text-xs font-bold text-slate-600">
            الحساب خالص (0)
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {balances.map((b) => {
              const isDebt = b.netBalance > 0;
              return (
                <div
                  key={b.currencyId}
                  className={`rounded-xl border px-3 py-2 flex flex-col gap-0.5 ${
                    isDebt
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <span className="text-[11px] font-semibold">
                    {b.currencyName} ({isDebt ? 'عليكم' : 'لكم'})
                  </span>
                  <span className="text-sm font-bold tabular-nums">
                    {formatAmountWithSymbol(b.netBalance, b.currencySymbol)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment Info (Optional) */}
      {shopProfile.paymentInfo.trim() && (
        <div className="px-5 py-2.5 bg-teal-50/70 border-t border-teal-100">
          <p className="text-[11px] font-bold text-teal-900 mb-0.5">
            بيانات التحويل / المحافظ الإلكترونية
          </p>
          <p className="text-xs text-teal-950 whitespace-pre-line leading-relaxed">
            {shopProfile.paymentInfo.trim()}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="px-5 py-2.5 bg-white border-t border-slate-100 text-center">
        <p className="text-[11px] font-semibold text-slate-500">
          {STATEMENT_FOOTER}
        </p>
      </div>
    </div>
  );
});
