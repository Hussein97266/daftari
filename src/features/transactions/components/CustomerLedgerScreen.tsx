import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  Eye,
  EyeOff,
  MessageCircle,
  Pencil,
  Phone,
} from 'lucide-react';
import { useAppContext } from '../../../app/AppContext';
import type { TransactionType } from '../../../core/constants/appConstants';
import { computeCustomerBalances } from '../../../core/db/balanceCalculator';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import {
  webShareService,
  type ShareService,
} from '../../../core/services/shareService';
import { AddEditCustomerModal } from '../../customers/components/AddEditCustomerModal';
import { StatementShareSheet } from '../../statements/components/StatementShareSheet';
import { sortTransactionsNewestFirst } from '../../statements/whatsappStatementService';
import type { LedgerTransaction } from '../types';
import { ConfirmDeleteTransactionModal } from './ConfirmDeleteTransactionModal';
import { CustomerBalanceStrip } from './CustomerBalanceStrip';
import { QuickTransactionSheet } from './QuickTransactionSheet';
import { TransactionRow } from './TransactionRow';

interface CustomerLedgerScreenProps {
  customerId: number;
  database?: DaftariDatabase;
  shareService?: ShareService;
  onBack: () => void;
}

export function CustomerLedgerScreen({
  customerId,
  database = db,
  shareService = webShareService,
  onBack,
}: CustomerLedgerScreenProps) {
  const { privacyMasked, togglePrivacyMasked } = useAppContext();

  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [quickTxModal, setQuickTxModal] = useState<{
    open: boolean;
    type: TransactionType;
    editing?: LedgerTransaction;
  }>({ open: false, type: 'debt' });
  const [deletingTransaction, setDeletingTransaction] =
    useState<LedgerTransaction | null>(null);

  const customer = useLiveQuery(
    () => database.customers.get(customerId),
    [database, customerId],
  );

  const currencies = useLiveQuery(
    () => database.currencies.orderBy('id').toArray(),
    [database],
    [],
  );

  const rawTransactions = useLiveQuery(
    () =>
      database.transactions
        .where('customerId')
        .equals(customerId)
        .toArray(),
    [database, customerId],
    [],
  );

  const activeCurrencies = useMemo(
    () => currencies.filter((c) => c.isActive),
    [currencies],
  );

  const currencyMap = useMemo(
    () => new Map(currencies.map((c) => [c.id, c])),
    [currencies],
  );

  const sortedTransactions = useMemo(
    () => sortTransactionsNewestFirst(rawTransactions),
    [rawTransactions],
  );

  const balances = useMemo(
    () => computeCustomerBalances(rawTransactions, currencies),
    [rawTransactions, currencies],
  );

  if (customer === undefined) {
    return (
      <div className="min-h-dvh bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm font-semibold text-slate-500">
          جارٍ تحميل حساب العميل...
        </p>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-base font-bold text-slate-800">
          لم يتم العثور على هذا العميل
        </p>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white"
        >
          العودة للشاشة الرئيسية
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-40">
      <header className="sticky top-0 z-30 bg-teal-800 text-white shadow-sm">
        <div className="mx-auto max-w-lg px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="العودة للرئيسية"
              className="inline-flex items-center justify-center rounded-xl bg-teal-700/80 p-2.5 text-white hover:bg-teal-700 active:scale-95 transition shrink-0"
            >
              <ArrowRight className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold truncate">{customer.name}</h1>
                <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[11px] font-semibold text-teal-100 shrink-0">
                  {customer.category}
                </span>
              </div>
              {customer.phone && (
                <p
                  dir="ltr"
                  className="text-xs text-teal-100 text-end tabular-nums truncate"
                >
                  {customer.phone}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {customer.phone && (
              <a
                href={`tel:${customer.phone}`}
                aria-label={`اتصال بـ ${customer.name}`}
                className="inline-flex items-center justify-center rounded-xl bg-emerald-600 p-2.5 text-white hover:bg-emerald-700 active:scale-95 transition"
              >
                <Phone className="w-5 h-5" />
              </a>
            )}

            <button
              type="button"
              onClick={() => setEditCustomerOpen(true)}
              aria-label="تعديل بيانات العميل"
              className="inline-flex items-center justify-center rounded-xl bg-teal-700/80 p-2.5 text-white hover:bg-teal-700 active:scale-95 transition"
            >
              <Pencil className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={togglePrivacyMasked}
              aria-label={privacyMasked ? 'إظهار المبالغ' : 'إخفاء المبالغ'}
              aria-pressed={privacyMasked}
              className="inline-flex items-center justify-center rounded-xl bg-teal-700/80 p-2.5 text-white hover:bg-teal-700 active:scale-95 transition"
            >
              {privacyMasked ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pt-4 flex flex-col gap-4">
        <CustomerBalanceStrip
          balances={balances}
          privacyMasked={privacyMasked}
        />

        <section aria-label="سجل العمليات" className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700">
              سجل العمليات ({sortedTransactions.length})
            </h2>
          </div>

          {sortedTransactions.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center border border-dashed border-slate-300">
              <p className="text-sm font-semibold text-slate-600">
                لا توجد عمليات مسجلة لهذا العميل بعد
              </p>
              <p className="text-xs text-slate-500 mt-1">
                استخدم أزرار «عليه» أو «له» بالأسفل لتسجيل أول عملية
              </p>
            </div>
          ) : (
            sortedTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                currency={currencyMap.get(tx.currencyId)}
                privacyMasked={privacyMasked}
                onEdit={(item) =>
                  setQuickTxModal({
                    open: true,
                    type: item.type,
                    editing: item,
                  })
                }
                onDelete={(item) => setDeletingTransaction(item)}
              />
            ))
          )}
        </section>
      </main>

      {/* Sticky Bottom Actions */}
      <footer className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-4 pt-2.5 pb-3">
        <div className="mx-auto max-w-lg flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                setQuickTxModal({ open: true, type: 'debt' })
              }
              className="rounded-2xl bg-rose-600 py-3.5 text-base font-bold text-white shadow-sm hover:bg-rose-700 active:scale-[0.99] transition"
            >
              عليه (دين)
            </button>
            <button
              type="button"
              onClick={() =>
                setQuickTxModal({ open: true, type: 'payment' })
              }
              className="rounded-2xl bg-emerald-600 py-3.5 text-base font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition"
            >
              له (سداد)
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShareSheetOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-800 py-3 text-sm font-bold text-white shadow-sm hover:bg-teal-900 active:scale-[0.99] transition"
          >
            <MessageCircle className="w-5 h-5" />
            <span>مشاركة كشف حساب واتساب</span>
          </button>
        </div>
      </footer>

      {editCustomerOpen && (
        <AddEditCustomerModal
          customer={customer}
          database={database}
          onClose={() => setEditCustomerOpen(false)}
        />
      )}

      {quickTxModal.open && (
        <QuickTransactionSheet
          customers={[customer]}
          activeCurrencies={activeCurrencies}
          allCurrencies={currencies}
          initialCustomerId={customer.id}
          initialType={quickTxModal.type}
          editingTransaction={quickTxModal.editing}
          database={database}
          onClose={() => setQuickTxModal({ open: false, type: 'debt' })}
        />
      )}

      {deletingTransaction && (
        <ConfirmDeleteTransactionModal
          transaction={deletingTransaction}
          currencySymbol={
            currencyMap.get(deletingTransaction.currencyId)?.symbol ?? ''
          }
          database={database}
          onClose={() => setDeletingTransaction(null)}
        />
      )}

      {shareSheetOpen && (
        <StatementShareSheet
          customer={customer}
          balances={balances}
          transactions={sortedTransactions}
          currencies={currencies}
          shareService={shareService}
          onClose={() => setShareSheetOpen(false)}
        />
      )}
    </div>
  );
}
