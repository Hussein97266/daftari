import { describe, expect, it } from 'vitest';
import { DEFAULT_CURRENCIES } from '../../src/core/constants/defaultCurrencies';
import { STATEMENT_FOOTER } from '../../src/core/constants/appConstants';
import {
  buildStatementWhatsAppUrl,
  formatWhatsAppStatementText,
  sortTransactionsNewestFirst,
} from '../../src/features/statements/whatsappStatementService';
import type { CurrencyBalance, Customer } from '../../src/features/customers/types';
import type { LedgerTransaction } from '../../src/features/transactions/types';

describe('WhatsApp statement formatter & URL builder', () => {
  const customer: Customer = {
    id: 1,
    name: 'علي أحمد الصالحي',
    phone: '0771234567',
    category: 'زبون',
    createdAt: 1000,
  };

  it('formats multi-currency net balances, last 5 transactions newest-first, default shop name, and footer', () => {
    const balances: CurrencyBalance[] = [
      {
        currencyId: 1,
        currencyName: 'ريال قديم',
        currencySymbol: 'ر.ق',
        netBalance: 12500,
      },
      {
        currencyId: 3,
        currencyName: 'ريال سعودي',
        currencySymbol: 'ر.س',
        netBalance: -200,
      },
    ];

    const transactions: LedgerTransaction[] = Array.from(
      { length: 7 },
      (_, i) => ({
        id: i + 1,
        customerId: 1,
        currencyId: 1,
        amount: (i + 1) * 1000,
        type: 'debt' as const,
        note: `بضاعة رقم ${i + 1}`,
        createdAt: 1700000000000 + i * 86400000,
      }),
    );

    const text = formatWhatsAppStatementText({
      customer,
      balances,
      transactions,
      currencies: DEFAULT_CURRENCIES,
      shopProfile: { shopName: '', shopPhone: '', paymentInfo: '' },
    });

    expect(text).toContain('علي أحمد الصالحي');
    expect(text).toContain('متجر دفتري');
    expect(text).toContain('عليكم: *12,500 ر.ق*');
    expect(text).toContain('لكم: *200 ر.س*');
    // Only last 5 transactions should be included (ids 3..7), newest first
    expect(text).toContain('آخر 5 عمليات');
    expect(text).toContain('بضاعة رقم 7');
    expect(text).not.toContain('بضاعة رقم 1');
    expect(text).toContain(STATEMENT_FOOTER);
  });

  it('includes configured shop profile, payment info, and handles settled accounts cleanly', () => {
    const text = formatWhatsAppStatementText({
      customer,
      balances: [],
      transactions: [],
      currencies: DEFAULT_CURRENCIES,
      shopProfile: {
        shopName: 'بقالة الخير',
        shopPhone: '777000111',
        paymentInfo: 'الكريمي 123456 | جوالي 777000111',
      },
    });

    expect(text).toContain('بقالة الخير');
    expect(text).toContain('777000111');
    expect(text).toContain('الكريمي 123456 | جوالي 777000111');
    expect(text).toContain('حسابكم خالص حالياً');
    expect(text).toContain(STATEMENT_FOOTER);
  });

  it('sorts transactions newest-first with id tie-breaker and builds wa.me URLs', () => {
    const sorted = sortTransactionsNewestFirst([
      { id: 1, customerId: 1, currencyId: 1, amount: 100, type: 'debt', createdAt: 5000 },
      { id: 3, customerId: 1, currencyId: 1, amount: 300, type: 'debt', createdAt: 5000 },
      { id: 2, customerId: 1, currencyId: 1, amount: 200, type: 'debt', createdAt: 4000 },
    ]);
    expect(sorted.map((t) => t.id)).toEqual([3, 1, 2]);

    expect(buildStatementWhatsAppUrl('0771234567', 'سلام')).toBe(
      'https://wa.me/967771234567?text=%D8%B3%D9%84%D8%A7%D9%85',
    );
    expect(buildStatementWhatsAppUrl(undefined, 'سلام')).toBe(
      'https://wa.me/?text=%D8%B3%D9%84%D8%A7%D9%85',
    );
  });
});
