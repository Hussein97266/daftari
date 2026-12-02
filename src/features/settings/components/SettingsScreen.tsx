import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Download,
  Fingerprint,
  Lock,
  Share2,
  ShieldCheck,
  Store,
  Upload,
} from 'lucide-react';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import {
  webLockService,
  type LockService,
} from '../../../core/services/lockService';
import {
  webShareService,
  type ShareService,
} from '../../../core/services/shareService';
import { formatArabicDateTime } from '../../../core/utils/dateFormatter';
import { toggleCurrencyActive } from '../../currencies/currencyRepository';
import {
  webBackupService,
  type BackupService,
  type DaftariBackupPayload,
} from '../backupService';
import { getShopProfile, saveShopProfile } from '../shopProfileStorage';

interface SettingsScreenProps {
  database?: DaftariDatabase;
  lockService?: LockService;
  backupService?: BackupService;
  shareService?: ShareService;
  onBack: () => void;
  onLockNow: () => void;
}

export function SettingsScreen({
  database = db,
  lockService = webLockService,
  backupService = webBackupService,
  shareService = webShareService,
  onBack,
  onLockNow,
}: SettingsScreenProps) {
  // Shop Profile state
  const initialProfile = getShopProfile();
  const [shopName, setShopName] = useState(initialProfile.shopName);
  const [shopPhone, setShopPhone] = useState(initialProfile.shopPhone);
  const [paymentInfo, setPaymentInfo] = useState(initialProfile.paymentInfo);
  const [profileSaved, setProfileSaved] = useState(false);

  // Currencies live query
  const currencies = useLiveQuery(
    () => database.currencies.orderBy('id').toArray(),
    [database],
    [],
  );
  const [currencyError, setCurrencyError] = useState<string | null>(null);

  // App Lock state
  const [lockEnabled, setLockEnabled] = useState(() =>
    lockService.isLockEnabled(),
  );
  const [biometricEnabled, setBiometricEnabled] = useState(() =>
    lockService.isBiometricEnabled(),
  );
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);
  const [lockSuccess, setLockSuccess] = useState<string | null>(null);

  // Backup & Restore state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() =>
    backupService.getLastBackupTimestamp(),
  );
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] =
    useState<DaftariBackupPayload | null>(null);

  const biometricSupported = lockService.isBiometricSupported();

  function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    saveShopProfile({ shopName, shopPhone, paymentInfo });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 2500);
  }

  async function handleToggleCurrency(id: number, nextActive: boolean) {
    setCurrencyError(null);
    try {
      await toggleCurrencyActive(id, nextActive, database);
    } catch (err) {
      setCurrencyError(
        err instanceof Error ? err.message : 'تعذر تحديث حالة العملة',
      );
    }
  }

  async function handleSavePin(e: FormEvent) {
    e.preventDefault();
    setLockError(null);
    setLockSuccess(null);

    if (pinInput.trim() !== confirmPinInput.trim()) {
      setLockError('الرمزان غير متطابقين');
      return;
    }

    try {
      await lockService.setPin(pinInput);
      setLockEnabled(true);
      setPinFormOpen(false);
      setPinInput('');
      setConfirmPinInput('');
      setLockSuccess('تم تفعيل رمز الحماية بنجاح');
    } catch (err) {
      setLockError(
        err instanceof Error ? err.message : 'تعذر حفظ الرمز السري',
      );
    }
  }

  function handleDisableLock() {
    lockService.disableLock();
    setLockEnabled(false);
    setBiometricEnabled(false);
    setPinFormOpen(false);
    setLockError(null);
    setLockSuccess('تم إلغاء قفل التطبيق');
  }

  async function handleToggleBiometric() {
    setLockError(null);
    if (biometricEnabled) {
      lockService.disableBiometric();
      setBiometricEnabled(false);
      return;
    }
    const ok = await lockService.enableBiometric();
    if (ok) {
      setBiometricEnabled(true);
      setLockSuccess('تم تفعيل فتح التطبيق بالبصمة');
    } else {
      setLockError('تعذر تفعيل البصمة على هذا الجهاز أو المتصفح');
    }
  }

  async function handleExport(mode: 'download' | 'share') {
    setBackupBusy(true);
    setBackupError(null);
    setBackupMessage(null);
    try {
      const result = await backupService.exportBackup(
        mode,
        database,
        shareService,
      );
      setLastBackupAt(result.exportedAt);
      setBackupMessage(
        result.method === 'shared'
          ? 'تمت مشاركة النسخة الاحتياطية بنجاح'
          : `تم تنزيل النسخة الاحتياطية (${result.filename})`,
      );
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'تعذر إنشاء النسخة الاحتياطية',
      );
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupError(null);
    setBackupMessage(null);

    try {
      const text = await file.text();
      const validated = backupService.parseAndValidate(text);
      setPendingRestore(validated);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'ملف النسخة الاحتياطية غير صالح',
      );
    }
  }

  async function handleConfirmRestore() {
    if (!pendingRestore) return;
    setBackupBusy(true);
    setBackupError(null);
    try {
      await backupService.restoreAtomic(pendingRestore, database);
      setShopName(pendingRestore.shopProfile.shopName);
      setShopPhone(pendingRestore.shopProfile.shopPhone);
      setPaymentInfo(pendingRestore.shopProfile.paymentInfo);
      setPendingRestore(null);
      setBackupMessage('تمت استعادة جميع البيانات بنجاح');
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'تعذر استعادة النسخة الاحتياطية',
      );
    } finally {
      setBackupBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-slate-50 pb-12">
      <header className="sticky top-0 z-30 bg-teal-800 text-white shadow-sm">
        <div className="mx-auto max-w-lg px-4 py-3.5 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="العودة للرئيسية"
            className="inline-flex items-center justify-center rounded-xl bg-teal-700/80 p-2.5 text-white hover:bg-teal-700 active:scale-95 transition"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold">الإعدادات</h1>
            <p className="text-xs text-teal-100">
              بيانات المحل، العملات، الحماية، والنسخ الاحتياطي
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 pt-4 flex flex-col gap-4">
        {/* 1. Shop Profile */}
        <section
          aria-label="بيانات المحل"
          className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200"
        >
          <div className="flex items-center gap-2 mb-3">
            <Store className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">بيانات المحل</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="flex flex-col gap-3">
            <div>
              <label
                htmlFor="shop-name-input"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                اسم المحل
              </label>
              <input
                id="shop-name-input"
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="مثال: بقالة الخير"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="shop-phone-input"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                رقم المحل
              </label>
              <input
                id="shop-phone-input"
                type="tel"
                inputMode="tel"
                dir="ltr"
                value={shopPhone}
                onChange={(e) => setShopPhone(e.target.value)}
                placeholder="77XXXXXXX"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 text-end tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="shop-payment-info"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                أرقام التحويل / المحافظ الإلكترونية (اختياري)
              </label>
              <textarea
                id="shop-payment-info"
                rows={2}
                value={paymentInfo}
                onChange={(e) => setPaymentInfo(e.target.value)}
                placeholder="مثال: الكريمي 123456 | جوالي 777000111"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800 transition"
            >
              {profileSaved ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>تم حفظ بيانات المحل</span>
                </>
              ) : (
                <span>حفظ بيانات المحل</span>
              )}
            </button>
          </form>
        </section>

        {/* 2. Currency Management */}
        <section
          aria-label="إدارة العملات"
          className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200"
        >
          <h2 className="text-base font-bold text-slate-900 mb-1">
            إدارة العملات
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            إيقاف أي عملة يخفيها من العمليات الجديدة فقط مع بقاء جميع السجلات السابقة.
          </p>

          <div className="flex flex-col divide-y divide-slate-100">
            {currencies.map((currency) => (
              <div
                key={currency.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-teal-50 px-2 py-1 text-xs font-bold text-teal-800">
                    {currency.symbol}
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {currency.name}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={currency.isActive}
                  aria-label={`تفعيل أو إيقاف ${currency.name}`}
                  onClick={() =>
                    handleToggleCurrency(currency.id, !currency.isActive)
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    currency.isActive ? 'bg-teal-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      currency.isActive ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          {currencyError && (
            <p
              role="alert"
              className="mt-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {currencyError}
            </p>
          )}
        </section>

        {/* 3. App Lock */}
        <section
          aria-label="قفل التطبيق"
          className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-700" />
              <h2 className="text-base font-bold text-slate-900">قفل التطبيق</h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                lockEnabled
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {lockEnabled ? 'مفعّل' : 'غير مفعّل'}
            </span>
          </div>

          {!lockEnabled && !pinFormOpen && (
            <button
              type="button"
              onClick={() => {
                setPinFormOpen(true);
                setLockError(null);
                setLockSuccess(null);
              }}
              className="w-full rounded-xl border border-teal-700 bg-teal-50 py-3 text-sm font-bold text-teal-800 hover:bg-teal-100 transition"
            >
              إعداد رمز سري (4 أرقام)
            </button>
          )}

          {lockEnabled && !pinFormOpen && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onLockNow}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white hover:bg-teal-800 transition"
                >
                  <Lock className="w-4 h-4" />
                  <span>قفل الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinFormOpen(true);
                    setLockError(null);
                    setLockSuccess(null);
                  }}
                  className="rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  تغيير رمز PIN
                </button>
              </div>

              {biometricSupported && (
                <button
                  type="button"
                  onClick={handleToggleBiometric}
                  aria-pressed={biometricEnabled}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition ${
                    biometricEnabled
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>
                    {biometricEnabled
                      ? 'البصمة مفعّلة (اضغط للإيقاف)'
                      : 'تفعيل الفتح بالبصمة'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDisableLock}
                className="rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition"
              >
                إلغاء قفل التطبيق
              </button>
            </div>
          )}

          {pinFormOpen && (
            <form onSubmit={handleSavePin} className="flex flex-col gap-3 mt-2">
              <div>
                <label
                  htmlFor="pin-input"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  أدخل الرمز السري (4 أرقام)
                </label>
                <input
                  id="pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  dir="ltr"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg font-bold tracking-widest tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-pin-input"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  تأكيد الرمز السري
                </label>
                <input
                  id="confirm-pin-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  dir="ltr"
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-lg font-bold tracking-widest tabular-nums focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-teal-700 py-2.5 text-sm font-bold text-white hover:bg-teal-800"
                >
                  حفظ الرمز
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinFormOpen(false);
                    setPinInput('');
                    setConfirmPinInput('');
                    setLockError(null);
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700"
                >
                  إلغاء
                </button>
              </div>
            </form>
          )}

          {lockError && (
            <p
              role="alert"
              className="mt-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {lockError}
            </p>
          )}
          {lockSuccess && (
            <p
              role="status"
              className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700"
            >
              {lockSuccess}
            </p>
          )}
        </section>

        {/* 4. Backup & Restore */}
        <section
          aria-label="النسخ الاحتياطي والاستعادة"
          className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200 flex flex-col gap-3"
        >
          <div>
            <h2 className="text-base font-bold text-slate-900">
              النسخ الاحتياطي والاستعادة
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              آخر نسخة احتياطية:{' '}
              <span className="font-semibold text-slate-700">
                {lastBackupAt
                  ? formatArabicDateTime(lastBackupAt)
                  : 'لم يتم أخذ نسخة بعد'}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              disabled={backupBusy}
              onClick={() => handleExport('download')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60 transition"
            >
              <Download className="w-4 h-4" />
              <span>تنزيل نسخة احتياطية (JSON)</span>
            </button>

            <button
              type="button"
              disabled={backupBusy}
              onClick={() => handleExport('share')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
            >
              <Share2 className="w-4 h-4" />
              <span>إرسال النسخة لواتساب / مشاركة</span>
            </button>

            <button
              type="button"
              disabled={backupBusy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 py-3 text-sm font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-60 transition"
            >
              <Upload className="w-4 h-4" />
              <span>استعادة نسخة احتياطية (.json)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              aria-label="اختيار ملف النسخة الاحتياطية"
              onChange={handleFileSelected}
              className="hidden"
            />
          </div>

          {backupMessage && (
            <p
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700"
            >
              {backupMessage}
            </p>
          )}
          {backupError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {backupError}
            </p>
          )}
        </section>
      </main>

      {/* Restore Confirmation Modal */}
      {pendingRestore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl border border-slate-200">
            <div className="flex items-center gap-3 text-amber-700 mb-3">
              <div className="rounded-full bg-amber-100 p-2.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h2 id="restore-confirm-title" className="text-lg font-bold">
                تأكيد استعادة النسخة؟
              </h2>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed mb-3">
              سيتم استبدال جميع البيانات الحالية بمحتوى هذه النسخة الاحتياطية:
            </p>

            <ul className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 flex flex-col gap-1 mb-5">
              <li>
                • عدد العملاء:{' '}
                <span className="font-bold">{pendingRestore.customers.length}</span>
              </li>
              <li>
                • عدد العمليات:{' '}
                <span className="font-bold">
                  {pendingRestore.transactions.length}
                </span>
              </li>
              <li>
                • تاريخ النسخة:{' '}
                <span className="font-bold">
                  {formatArabicDateTime(pendingRestore.exportedAt)}
                </span>
              </li>
            </ul>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={backupBusy}
                onClick={handleConfirmRestore}
                className="flex-1 rounded-xl bg-amber-600 py-3 text-sm font-bold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {backupBusy ? 'جارٍ الاستعادة...' : 'نعم، استعادة الآن'}
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
