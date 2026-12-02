import {
  addTransactionValidated,
  db,
  type DaftariDatabase,
} from '../../core/db/daftariDb';
import { setLastUsedCurrencyId } from '../currencies/currencyRepository';
import type { NewTransactionInput } from './types';

export async function addQuickTransaction(
  input: NewTransactionInput,
  database: DaftariDatabase = db,
): Promise<number> {
  const id = await addTransactionValidated(database, input);
  setLastUsedCurrencyId(input.currencyId);
  return id;
}

export async function updateTransaction(
  transactionId: number,
  input: Omit<NewTransactionInput, 'customerId' | 'createdAt'>,
  database: DaftariDatabase = db,
): Promise<void> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('يجب أن يكون المبلغ رقماً موجباً أكبر من الصفر');
  }

  const trimmedNote = input.note?.trim();
  await database.transactions.update(transactionId, {
    currencyId: input.currencyId,
    amount: Math.round(input.amount * 100) / 100,
    type: input.type,
    note: trimmedNote ? trimmedNote : undefined,
  });

  setLastUsedCurrencyId(input.currencyId);
}

export async function deleteTransaction(
  transactionId: number,
  database: DaftariDatabase = db,
): Promise<void> {
  await database.transactions.delete(transactionId);
}
