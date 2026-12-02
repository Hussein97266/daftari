import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Eye,
  EyeOff,
  Plus,
  Search,
  Settings,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useAppContext } from '../../../app/AppContext';
import {
  CUSTOMER_CATEGORIES,
  type CustomerCategory,
} from '../../../core/constants/appConstants';
import {
  computeAllCustomerBalancesMap,
  computeDashboardTotals,
} from '../../../core/db/balanceCalculator';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import { QuickTransactionSheet } from '../../transactions/components/QuickTransactionSheet';
import { matchesCustomerSearch } from '../customerRepository';
import type { Customer } from '../types';
import { AddEditCustomerModal } from './AddEditCustomerModal';
import { ConfirmDeleteCustomerModal } from './ConfirmDeleteCustomerModal';
import { CustomerListItem } from './CustomerListItem';
import { SummaryHeaderCard } from './SummaryHeaderCard';

type CategoryFilter = 'الكل' | CustomerCategory;

const FILTER_OPTIONS: readonly CategoryFilter[] = [
  'الكل',
  ...CUSTOMER_CATEGORIES,
];

interface HomeDashboardScreenProps {
  database?: DaftariDatabase;
  onSelectCustomer?: (customerId: number) => void;
  onOpenSettings?: () => void;
}

export function HomeDashboardScreen({
  database = db,
  onSelectCustomer,
  onOpenSettings,
}: HomeDashboardScreenProps) {
  const { privacyMasked, togglePrivacyMasked } = useAppContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('الكل');
  const [fabMenuOpen, setFabMenuOpen] = useState(false);

  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(
    null,
  );
  const [quickTxTarget, setQuickTxTarget] = useState<{
    open: boolean;
    customerId?: number;
  }>({ open: false });
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const customers = useLiveQuery(
    () => database.customers.orderBy('createdAt').reverse().toArray(),
    [database],
    [],
  );

  const currencies = useLiveQuery(
    () => database.currencies.orderBy('id').toArray(),
    [database],
    [],
  );

  const transactions = useLiveQuery(
    () => database.transactions.toArray(),
    [database],
    [],
  );

  const activeCurrencies = useMemo(
    () => currencies.filter((c) => c.isActive),
    [currencies],
  );

  const dashboardTotals = useMemo(
    () => computeDashboardTotals(transactions, currencies),
    [transactions, currencies],
  );

  const customerBalancesMap = useMemo(
    () => computeAllCustomerBalancesMap(transactions, currencies),
    [transactions, currencies],
  );

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      if (
        categoryFilter !== 'الكل' &&
        customer.category !== categoryFilter
      ) {
        return false;
      }
      return matchesCustomerSearch(customer, searchQuery);
    });
  }, [customers, categoryFilter, searchQuery]);

  function handleSettingsClick() {
    if (onOpenSettings) {
      onOpenSettings();
      return;
    }
    setNoticeMessage('ستتوفر شاشة الإعدادات والنسخ الاحتياطي في المرحلة 4');
    window.setTimeout(() => setNoticeMessage(null), 3000);
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-24">
      <header className="sticky top-0 z-30 bg-teal-800 text-white shadow-sm">
        <div className="mx-auto max-w-lg px-4 py-3.5 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">دفتري</h1>
            <p className="text-xs text-teal-100">
              دفتر الديون متعدد العملات
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePrivacyMasked}
              aria-label={
                privacyMasked ? 'إظهار المبالغ' : 'إخفاء المبالغ'
              }
              aria-pressed={privacyMasked}
              className="inline-flex items-center justify-center rounded-xl bg-teal-700/80 p-2.5 text-white hover:bg-teal-700 active:scale-95 transition"
            >
              {privacyMasked ? (
                <EyeOff className="w-5 h-5" />
              ) : (
                <Eye className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              onClick={handleSettingsClick}
              aria-label="الإعدادات"
              className="inline-flex items-center justify-center rounded-xl bg-teal-700/80 p-2.5 text-white hover:bg-teal-700 active:scale-95 transition"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pt-4 flex flex-col gap-4">
        {noticeMessage && (
          <div
            role="status"
            className="rounded-xl bg-teal-900 text-white px-4 py-2.5 text-xs font-semibold text-center shadow"
          >
            {noticeMessage}
          </div>
        )}

        <SummaryHeaderCard
          totals={dashboardTotals}
          privacyMasked={privacyMasked}
        />

        <section aria-label="البحث والتصفية" className="flex flex-col gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو رقم الجوال..."
              aria-label="ابحث بالاسم أو رقم الجوال"
              className="w-full rounded-2xl border border-slate-300 bg-white ps-10 pe-10 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="مسح البحث"
                className="absolute end-1.5 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto pb-0.5"
            role="group"
            aria-label="تصفية حسب التصنيف"
          >
            {FILTER_OPTIONS.map((option) => {
              const selected = categoryFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategoryFilter(option)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold whitespace-nowrap border transition ${
                    selected
                      ? 'bg-teal-700 border-teal-700 text-white shadow-sm'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </section>

        <section aria-label="قائمة العملاء" className="flex flex-col gap-3">
          {customers.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center border border-dashed border-slate-300 flex flex-col items-center gap-3">
              <p className="text-base font-bold text-slate-800">
                دفترك فارغ حالياً
              </p>
              <p className="text-sm text-slate-500">
                أضف أول عميل أو مورد لتبدأ تسجيل الديون والمدفوعات فوراً
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingCustomer(null);
                  setCustomerModalOpen(true);
                }}
                className="mt-1 inline-flex items-center gap-2 rounded-2xl bg-teal-700 px-5 py-3 text-sm font-bold text-white hover:bg-teal-800 transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>إضافة أول عميل</span>
              </button>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="rounded-2xl bg-white p-6 text-center border border-slate-200 flex flex-col items-center gap-2">
              <p className="text-sm font-semibold text-slate-700">
                لا توجد نتائج مطابقة للبحث
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('الكل');
                }}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                إظهار جميع العملاء
              </button>
            </div>
          ) : (
            filteredCustomers.map((customer) => (
              <CustomerListItem
                key={customer.id}
                customer={customer}
                balances={
                  customer.id !== undefined
                    ? (customerBalancesMap.get(customer.id) ?? [])
                    : []
                }
                privacyMasked={privacyMasked}
                onSelect={(c) => {
                  if (c.id !== undefined) {
                    onSelectCustomer?.(c.id);
                  }
                }}
                onQuickTransaction={(c) => {
                  setFabMenuOpen(false);
                  setQuickTxTarget({ open: true, customerId: c.id });
                }}
                onEdit={(c) => {
                  setEditingCustomer(c);
                  setCustomerModalOpen(true);
                }}
                onDelete={(c) => setDeletingCustomer(c)}
              />
            ))
          )}
        </section>
      </main>

      {/* Floating Action Button + Speed Dial */}
      <div className="fixed bottom-5 start-5 z-40 flex flex-col items-start gap-2.5">
        {fabMenuOpen && (
          <div className="flex flex-col items-start gap-2">
            {customers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFabMenuOpen(false);
                  setQuickTxTarget({ open: true });
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-lg border border-slate-200 hover:bg-slate-50"
              >
                <Wallet className="w-4 h-4 text-teal-700" />
                <span>تسجيل عملية سريعة</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFabMenuOpen(false);
                setEditingCustomer(null);
                setCustomerModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-lg border border-slate-200 hover:bg-slate-50"
            >
              <UserPlus className="w-4 h-4 text-teal-700" />
              <span>إضافة عميل جديد</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setFabMenuOpen((prev) => !prev)}
          aria-label="إضافة عميل أو عملية"
          aria-expanded={fabMenuOpen}
          className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-teal-700 text-white shadow-lg hover:bg-teal-800 active:scale-95 transition"
        >
          <Plus
            className={`w-7 h-7 transition-transform ${
              fabMenuOpen ? 'rotate-45' : ''
            }`}
          />
        </button>
      </div>

      {customerModalOpen && (
        <AddEditCustomerModal
          customer={editingCustomer}
          database={database}
          onClose={() => {
            setCustomerModalOpen(false);
            setEditingCustomer(null);
          }}
        />
      )}

      {deletingCustomer && (
        <ConfirmDeleteCustomerModal
          customer={deletingCustomer}
          database={database}
          onClose={() => setDeletingCustomer(null)}
        />
      )}

      {quickTxTarget.open && (
        <QuickTransactionSheet
          customers={customers}
          activeCurrencies={activeCurrencies}
          initialCustomerId={quickTxTarget.customerId}
          database={database}
          onClose={() => setQuickTxTarget({ open: false })}
        />
      )}
    </div>
  );
}
