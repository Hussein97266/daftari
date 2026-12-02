import type { CustomerCategory } from '../../core/constants/appConstants';

export interface Customer {
  id?: number;
  name: string;
  phone?: string;
  category: CustomerCategory;
  createdAt: number;
}

export interface CurrencyBalance {
  currencyId: number;
  currencyName: string;
  currencySymbol: string;
  /** Positive = عليه (customer owes shop), Negative = له (shop owes customer). */
  netBalance: number;
}

export interface CurrencyTotals {
  currencyId: number;
  currencyName: string;
  currencySymbol: string;
  /** لك عند الناس (sum of positive customer net balances) */
  receivables: number;
  /** عليك للناس (sum of absolute negative customer net balances) */
  payables: number;
}
