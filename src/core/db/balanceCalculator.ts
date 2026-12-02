import type { Currency } from '../../features/currencies/types';
import type {
  CurrencyBalance,
  CurrencyTotals,
} from '../../features/customers/types';
import type { LedgerTransaction } from '../../features/transactions/types';
import type { DaftariDatabase } from './daftariDb';

export const BALANCE_EPSILON = 0.0001;

export function roundCurrencyAmount(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Math.abs(rounded) < BALANCE_EPSILON ? 0 : rounded;
}

/**
 * Dynamically calculates per-currency net balances (debt minus payment)
 * for a single customer without ever mixing different currencies.
 */
export function computeCustomerBalances(
  transactions: readonly LedgerTransaction[],
  currencies: readonly Currency[],
  options?: { includeZero?: boolean; activeOnly?: boolean },
): CurrencyBalance[] {
  const includeZero = options?.includeZero ?? false;
  const activeOnly = options?.activeOnly ?? false;

  const netByCurrency = new Map<number, number>();

  for (const tx of transactions) {
    const signed = tx.type === 'debt' ? tx.amount : -tx.amount;
    netByCurrency.set(
      tx.currencyId,
      (netByCurrency.get(tx.currencyId) ?? 0) + signed,
    );
  }

  const results: CurrencyBalance[] = [];

  for (const currency of currencies) {
    if (activeOnly && !currency.isActive) {
      continue;
    }
    const rawNet = netByCurrency.get(currency.id) ?? 0;
    const netBalance = roundCurrencyAmount(rawNet);

    if (!includeZero && Math.abs(netBalance) < BALANCE_EPSILON) {
      continue;
    }

    results.push({
      currencyId: currency.id,
      currencyName: currency.name,
      currencySymbol: currency.symbol,
      netBalance,
    });
  }

  return results;
}

/**
 * Groups all transactions by (customerId, currencyId) in a single scan
 * and computes non-zero net balances for every customer per currency.
 */
export function computeAllCustomerBalancesMap(
  transactions: readonly LedgerTransaction[],
  currencies: readonly Currency[],
): Map<number, CurrencyBalance[]> {
  const txByCustomer = new Map<number, LedgerTransaction[]>();

  for (const tx of transactions) {
    const list = txByCustomer.get(tx.customerId);
    if (list) {
      list.push(tx);
    } else {
      txByCustomer.set(tx.customerId, [tx]);
    }
  }

  const result = new Map<number, CurrencyBalance[]>();
  for (const [customerId, customerTxs] of txByCustomer.entries()) {
    result.set(customerId, computeCustomerBalances(customerTxs, currencies));
  }

  return result;
}

/**
 * Computes dashboard receivables ('لك عند الناس') and payables ('عليك للناس')
 * grouped strictly by active currency. Each customer's net balance per currency
 * contributes either to receivables (> 0) or payables (< 0).
 */
export function computeDashboardTotals(
  transactions: readonly LedgerTransaction[],
  currencies: readonly Currency[],
): CurrencyTotals[] {
  const activeCurrencies = currencies.filter((c) => c.isActive);
  const netByCustomerCurrency = new Map<string, { currencyId: number; net: number }>();

  for (const tx of transactions) {
    const key = `${tx.customerId}:${tx.currencyId}`;
    const signed = tx.type === 'debt' ? tx.amount : -tx.amount;
    const existing = netByCustomerCurrency.get(key);
    if (existing) {
      existing.net += signed;
    } else {
      netByCustomerCurrency.set(key, { currencyId: tx.currencyId, net: signed });
    }
  }

  const receivablesByCurrency = new Map<number, number>();
  const payablesByCurrency = new Map<number, number>();

  for (const { currencyId, net } of netByCustomerCurrency.values()) {
    const rounded = roundCurrencyAmount(net);
    if (rounded > 0) {
      receivablesByCurrency.set(
        currencyId,
        (receivablesByCurrency.get(currencyId) ?? 0) + rounded,
      );
    } else if (rounded < 0) {
      payablesByCurrency.set(
        currencyId,
        (payablesByCurrency.get(currencyId) ?? 0) + Math.abs(rounded),
      );
    }
  }

  return activeCurrencies.map((currency) => ({
    currencyId: currency.id,
    currencyName: currency.name,
    currencySymbol: currency.symbol,
    receivables: roundCurrencyAmount(
      receivablesByCurrency.get(currency.id) ?? 0,
    ),
    payables: roundCurrencyAmount(payablesByCurrency.get(currency.id) ?? 0),
  }));
}

export async function getCustomerBalancesFromDb(
  database: DaftariDatabase,
  customerId: number,
): Promise<CurrencyBalance[]> {
  const [transactions, currencies] = await Promise.all([
    database.transactions.where('customerId').equals(customerId).toArray(),
    database.currencies.orderBy('id').toArray(),
  ]);

  return computeCustomerBalances(transactions, currencies);
}

export async function getDashboardTotalsFromDb(
  database: DaftariDatabase,
): Promise<CurrencyTotals[]> {
  const [transactions, currencies] = await Promise.all([
    database.transactions.toArray(),
    database.currencies.orderBy('id').toArray(),
  ]);

  return computeDashboardTotals(transactions, currencies);
}
