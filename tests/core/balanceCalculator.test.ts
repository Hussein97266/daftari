import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addTransactionValidated,
  createDaftariDatabase,
  DaftariDatabase,
  deleteCustomerCascade,
} from '../../src/core/db/daftariDb';
import {
  computeAllCustomerBalancesMap,
  getCustomerBalancesFromDb,
  getDashboardTotalsFromDb,
} from '../../src/core/db/balanceCalculator';

describe('Dexie multi-currency schema & dynamic balance engine', () => {
  let db: DaftariDatabase;

  beforeEach(async () => {
    db = createDaftariDatabase(`DaftariTest_${Math.random().toString(36).slice(2)}`);
    await db.open();
  });

  afterEach(async () => {
    await db.delete();
  });

  it('pre-seeds the 4 default Yemeni currencies on initial populate', async () => {
    const currencies = await db.currencies.orderBy('id').toArray();
    expect(currencies).toHaveLength(4);
    expect(currencies.map((c) => [c.name, c.symbol, c.isActive])).toEqual([
      ['ريال قديم', 'ر.ق', true],
      ['ريال جديد', 'ر.ج', true],
      ['ريال سعودي', 'ر.س', true],
      ['دولار أمريكي', '$', true],
    ]);
  });

  it('never mixes currencies for the same customer and computes net per currency', async () => {
    const customerId = await db.customers.add({
      name: 'أحمد العولقي',
      phone: '771234567',
      category: 'زبون',
      createdAt: 1000,
    });

    // Old Rial (1): +5000 debt - 1500 payment = +3500 (عليه)
    await addTransactionValidated(db, {
      customerId,
      currencyId: 1,
      amount: 5000,
      type: 'debt',
      createdAt: 1001,
    });
    await addTransactionValidated(db, {
      customerId,
      currencyId: 1,
      amount: 1500,
      type: 'payment',
      createdAt: 1002,
    });

    // Saudi Riyal (3): +200 debt - 500 payment = -300 (له)
    await addTransactionValidated(db, {
      customerId,
      currencyId: 3,
      amount: 200,
      type: 'debt',
      createdAt: 1003,
    });
    await addTransactionValidated(db, {
      customerId,
      currencyId: 3,
      amount: 500,
      type: 'payment',
      createdAt: 1004,
    });

    // USD (4): settled (+100 - 100 = 0 -> omitted)
    await addTransactionValidated(db, {
      customerId,
      currencyId: 4,
      amount: 100,
      type: 'debt',
      createdAt: 1005,
    });
    await addTransactionValidated(db, {
      customerId,
      currencyId: 4,
      amount: 100,
      type: 'payment',
      createdAt: 1006,
    });

    const balances = await getCustomerBalancesFromDb(db, customerId);
    expect(balances).toEqual([
      {
        currencyId: 1,
        currencyName: 'ريال قديم',
        currencySymbol: 'ر.ق',
        netBalance: 3500,
      },
      {
        currencyId: 3,
        currencyName: 'ريال سعودي',
        currencySymbol: 'ر.س',
        netBalance: -300,
      },
    ]);
  });

  it('computes dashboard receivables and payables per active currency without netting across customers', async () => {
    const c1 = await db.customers.add({
      name: 'بقالة النور',
      category: 'زبون',
      createdAt: 1000,
    });
    const c2 = await db.customers.add({
      name: 'مورد الجملة',
      category: 'مورد',
      createdAt: 1001,
    });

    // c1 owes 10,000 Old Rial (receivable), c2 is owed 4,000 Old Rial (payable)
    await addTransactionValidated(db, {
      customerId: c1,
      currencyId: 1,
      amount: 10000,
      type: 'debt',
    });
    await addTransactionValidated(db, {
      customerId: c2,
      currencyId: 1,
      amount: 4000,
      type: 'payment',
    });

    // c1 owes $50, c2 owes $25 -> total receivables $75, payables $0
    await addTransactionValidated(db, {
      customerId: c1,
      currencyId: 4,
      amount: 50,
      type: 'debt',
    });
    await addTransactionValidated(db, {
      customerId: c2,
      currencyId: 4,
      amount: 25,
      type: 'debt',
    });

    // Deactivate New Rial (2) and verify it is excluded from dashboard totals
    await db.currencies.update(2, { isActive: false });

    const totals = await getDashboardTotalsFromDb(db);
    expect(totals).toEqual([
      {
        currencyId: 1,
        currencyName: 'ريال قديم',
        currencySymbol: 'ر.ق',
        receivables: 10000,
        payables: 4000,
      },
      {
        currencyId: 3,
        currencyName: 'ريال سعودي',
        currencySymbol: 'ر.س',
        receivables: 0,
        payables: 0,
      },
      {
        currencyId: 4,
        currencyName: 'دولار أمريكي',
        currencySymbol: '$',
        receivables: 75,
        payables: 0,
      },
    ]);
  });

  it('cascade-deletes customer transactions atomically and rejects non-positive amounts', async () => {
    const customerId = await db.customers.add({
      name: 'صديق تجريبي',
      category: 'صديق',
      createdAt: 2000,
    });

    await expect(
      addTransactionValidated(db, {
        customerId,
        currencyId: 2,
        amount: 0,
        type: 'debt',
      }),
    ).rejects.toThrow();

    await expect(
      addTransactionValidated(db, {
        customerId,
        currencyId: 2,
        amount: -50,
        type: 'debt',
      }),
    ).rejects.toThrow();

    await addTransactionValidated(db, {
      customerId,
      currencyId: 2,
      amount: 1200.5,
      type: 'debt',
    });

    const allTxsBefore = await db.transactions.toArray();
    const currencies = await db.currencies.toArray();
    expect(
      computeAllCustomerBalancesMap(allTxsBefore, currencies).get(customerId),
    ).toHaveLength(1);

    await deleteCustomerCascade(db, customerId);

    expect(await db.customers.get(customerId)).toBeUndefined();
    expect(
      await db.transactions.where('customerId').equals(customerId).count(),
    ).toBe(0);
  });
});
