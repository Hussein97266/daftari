import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  MessageCircle,
  X,
} from 'lucide-react';
import {
  webShareService,
  type ShareService,
} from '../../../core/services/shareService';
import type { Currency } from '../../currencies/types';
import type { CurrencyBalance, Customer } from '../../customers/types';
import { getShopProfile } from '../../settings/shopProfileStorage';
import type { LedgerTransaction } from '../../transactions/types';
import {
  buildStatementWhatsAppUrl,
  formatWhatsAppStatementText,
  renderStatementCardPng,
} from '../whatsappStatementService';
import { StatementCardTemplate } from './StatementCardTemplate';

interface StatementShareSheetProps {
  customer: Customer;
  balances: readonly CurrencyBalance[];
  transactions: readonly LedgerTransaction[];
  currencies: readonly Currency[];
  shareService?: ShareService;
  onClose: () => void;
}

export function StatementShareSheet({
  customer,
  balances,
  transactions,
  currencies,
  shareService = webShareService,
  onClose,
}: StatementShareSheetProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const shopProfile = useMemo(() => getShopProfile(), []);

  const [copied, setCopied] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [imageDownloadedNotice, setImageDownloadedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statementText = useMemo(
    () =>
      formatWhatsAppStatementText({
        customer,
        balances,
        transactions,
        currencies,
        shopProfile,
      }),
    [customer, balances, transactions, currencies, shopProfile],
  );

  const whatsAppUrl = useMemo(
    () => buildStatementWhatsAppUrl(customer.phone, statementText),
    [customer.phone, statementText],
  );

  const whatsAppChatUrl = useMemo(
    () => buildStatementWhatsAppUrl(customer.phone, ''),
    [customer.phone],
  );

  function handleSendText() {
    shareService.openUrl(whatsAppUrl);
  }

  async function handleCopyText() {
    const ok = await shareService.copyText(statementText);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      setError('تعذر نسخ النص تلقائياً');
    }
  }

  async function handleShareImage() {
    if (!cardRef.current) return;
    setError(null);
    setGeneratingImage(true);
    setImageDownloadedNotice(false);

    try {
      const blob = await renderStatementCardPng(cardRef.current);
      const safeName = customer.name.replace(/\s+/g, '-');
      const file = new File([blob], `كشف-${safeName}.png`, {
        type: 'image/png',
      });

      const result = await shareService.shareFile(
        file,
        `كشف حساب ${customer.name}`,
        `كشف حساب ${customer.name}`,
      );

      if (result.method === 'downloaded') {
        setImageDownloadedNotice(true);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر إنشاء صورة كشف الحساب',
      );
    } finally {
      setGeneratingImage(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-xl border border-slate-200 max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2
              id="share-sheet-title"
              className="text-lg font-bold text-slate-900"
            >
              مشاركة كشف حساب واتساب
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              للعميل: {customer.name}
            </p>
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

        {/* Preview of Message Text */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 mb-4">
          <p className="text-[11px] font-bold text-slate-500 mb-1.5">
            معاينة الرسالة النصية
          </p>
          <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 leading-relaxed max-h-36 overflow-y-auto">
            {statementText}
          </pre>
        </div>

        <div className="flex flex-col gap-2.5">
          {/* Option A: Polite Text + Copy */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSendText}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.99] transition"
            >
              <MessageCircle className="w-5 h-5" />
              <span>إرسال رسالة نصية لواتساب</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              aria-label="نسخ النص"
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-sm font-bold text-slate-700 hover:bg-slate-50 transition shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ النص</span>
                </>
              )}
            </button>
          </div>

          {/* Option B: Branded PNG Card */}
          <button
            type="button"
            disabled={generatingImage}
            onClick={handleShareImage}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-700 px-4 py-3.5 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60 active:scale-[0.99] transition"
          >
            <ImageIcon className="w-5 h-5" />
            <span>
              {generatingImage
                ? 'جارٍ تجهيز صورة الكشف...'
                : 'مشاركة كشف الحساب كصورة'}
            </span>
          </button>

          {imageDownloadedNotice && (
            <div className="rounded-2xl bg-teal-50 border border-teal-200 p-3 flex flex-col gap-2">
              <p className="text-xs font-semibold text-teal-900">
                تم تنزيل صورة كشف الحساب على جهازك. يمكنك إرفاقها مباشرة في محادثة واتساب العميل.
              </p>
              <button
                type="button"
                onClick={() => shareService.openUrl(whatsAppChatUrl)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <ExternalLink className="w-4 h-4" />
                <span>فتح واتساب العميل</span>
              </button>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700"
            >
              {error}
            </p>
          )}
        </div>

        {/* Offscreen full-width template for crisp html-to-image PNG capture */}
        <div
          aria-hidden="true"
          className="fixed -left-[9999px] top-0 pointer-events-none"
        >
          <StatementCardTemplate
            ref={cardRef}
            customer={customer}
            balances={balances}
            transactions={transactions}
            currencies={currencies}
            shopProfile={shopProfile}
          />
        </div>
      </div>
    </div>
  );
}
