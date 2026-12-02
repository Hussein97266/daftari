import Dexie, { type Table } from 'dexie';
import { DEFAULT_CURRENCIES } from '../constants/defaultCurrencies';
import type { Currency } from '../../features/currencies/types';
import type { Customer } from '../../features/customers/types';
import type {
  LedgerTransaction,
  NewTransactionInput,
} from '../../features/transactions/types';

export class DaftariDatabase extends Dexie {
  customers!: Table<Customer, number>;
  currencies!: Table<Currency, number>;
  transactions!: Table<LedgerTransaction, number>;

  constructor(name = 'DaftariDB') {
    super(name);

    this.version(1).stores({
      customers: '++id, name, phone, category, createdAt',
      currencies: '++id, name, symbol, isActive',
      transactions:
        '++id, customerId, currencyId, [customerId+currencyId], type, createdAt',
    });

    this.on('populate', async () => {
      await this.currencies.bulkAdd(DEFAULT_CURRENCIES);
    });
  }
}

export function createDaftariDatabase(name = 'DaftariDB'): DaftariDatabase {
  return new DaftariDatabase(name);
}

export const db = createDaftariDatabase();

/**
 * Deletes a customer and all of their transactions inside a single atomic transaction.
 */
export async function deleteCustomerCascade(
  database: DaftariDatabase,
  customerId: number,
): Promise<void> {
  await database.transaction(
    'rw',
    database.customers,
    database.transactions,
    async () => {
      await database.transactions.where('customerId').equals(customerId).delete();
      await database.customers.delete(customerId);
    },
  );
}

/**
 * Validates and inserts a transaction with positive finite amount.
 */
export async function addTransactionValidated(
  database: DaftariDatabase,
  input: NewTransactionInput,
): Promise<number> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('يجب أن يكون المبلغ رقماً موجباً أكبر من الصفر');
  }

  const trimmedNote = input.note?.trim();

  return database.transactions.add({
    customerId: input.customerId,
    currencyId: input.currencyId,
    amount: Math.round(input.amount * 100) / 100,
    type: input.type,
    note: trimmedNote ? trimmedNote : undefined,
    createdAt: input.createdAt ?? Date.now(),
  });
}
