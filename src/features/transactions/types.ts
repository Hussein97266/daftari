import type { TransactionType } from '../../core/constants/appConstants';

export interface LedgerTransaction {
  id?: number;
  customerId: number;
  currencyId: number;
  amount: number;
  type: TransactionType;
  note?: string;
  createdAt: number;
}

export interface NewTransactionInput {
  customerId: number;
  currencyId: number;
  amount: number;
  type: TransactionType;
  note?: string;
  createdAt?: number;
}
