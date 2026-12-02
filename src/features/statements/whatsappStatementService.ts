import { toBlob } from 'html-to-image';
import { STATEMENT_FOOTER } from '../../core/constants/appConstants';
import { formatAmountWithSymbol } from '../../core/utils/currencyFormatter';
import { formatArabicDate } from '../../core/utils/dateFormatter';
import { normalizeYemeniPhone } from '../../core/utils/yemeniPhoneNormalizer';
import type { Currency } from '../currencies/types';
import type { CurrencyBalance, Customer } from '../customers/types';
import {
  getDisplayShopName,
  type ShopProfile,
} from '../settings/shopProfileStorage';
import type { LedgerTransaction } from '../transactions/types';

export interface BuildStatementTextParams {
  customer: Customer;
  balances: readonly CurrencyBalance[];
  transactions: readonly LedgerTransaction[];
  currencies: readonly Currency[];
  shopProfile: ShopProfile;
  recentLimit?: number;
}

export function sortTransactionsNewestFirst(
  transactions: readonly LedgerTransaction[],
): LedgerTransaction[] {
  return [...transactions].sort((a, b) => {
    if (b.createdAt !== a.createdAt) {
      return b.createdAt - a.createdAt;
    }
    return (b.id ?? 0) - (a.id ?? 0);
  });
}

export function formatWhatsAppStatementText({
  customer,
  balances,
  transactions,
  currencies,
  shopProfile,
  recentLimit = 5,
}: BuildStatementTextParams): string {
  const shopName = getDisplayShopName(shopProfile);
  const currencyMap = new Map(currencies.map((c) => [c.id, c]));
  const sortedTxs = sortTransactionsNewestFirst(transactions);
  const recentTxs = sortedTxs.slice(0, recentLimit);

  const lines: string[] = [
    'السلام عليكم ورحمة الله وبركاته',
    `الأخ الكريم / ${customer.name} المحترم`,
    `تحية طيبة من *${shopName}*،`,
    '',
  ];

  if (balances.length === 0) {
    lines.push('✅ حسابكم خالص حالياً ولا توجد عليكم أي مبالغ.');
  } else {
    lines.push('📋 *ملخص الرصيد الحالي:*');
    for (const bal of balances) {
      const formatted = formatAmountWithSymbol(
        bal.netBalance,
        bal.currencySymbol,
      );
      if (bal.netBalance > 0) {
        lines.push(`• عليكم: *${formatted}* (${bal.currencyName})`);
      } else {
        lines.push(`• لكم: *${formatted}* (${bal.currencyName})`);
      }
    }
  }

  if (recentTxs.length > 0) {
    lines.push('');
    lines.push(`🧾 *آخر ${recentTxs.length} عمليات:*`);
    for (const tx of recentTxs) {
      const curr = currencyMap.get(tx.currencyId);
      const symbol = curr?.symbol ?? '';
      const typeLabel = tx.type === 'debt' ? 'عليه' : 'له';
      const dateStr = formatArabicDate(tx.createdAt);
      const amountStr = formatAmountWithSymbol(tx.amount, symbol);
      const notePart = tx.note ? ` — ${tx.note}` : '';
      lines.push(`- ${dateStr} | ${typeLabel}: ${amountStr}${notePart}`);
    }
  }

  if (shopProfile.shopPhone.trim()) {
    lines.push('');
    lines.push(`📞 للتواصل: ${shopProfile.shopPhone.trim()}`);
  }

  if (shopProfile.paymentInfo.trim()) {
    lines.push('');
    lines.push(`💳 أرقام التحويل / المحافظ:\n${shopProfile.paymentInfo.trim()}`);
  }

  lines.push('');
  lines.push(`_${STATEMENT_FOOTER}_`);

  return lines.join('\n');
}

export function buildStatementWhatsAppUrl(
  rawPhone: string | undefined,
  message: string,
): string {
  const normalized = normalizeYemeniPhone(rawPhone);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export async function renderStatementCardPng(
  cardElement: HTMLElement,
): Promise<Blob> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const blob = await toBlob(cardElement, {
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    cacheBust: true,
  });

  if (!blob) {
    throw new Error('تعذر إنشاء صورة كشف الحساب');
  }

  return blob;
}
