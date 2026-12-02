import type { CustomerCategory } from '../../core/constants/appConstants';
import {
  db,
  deleteCustomerCascade,
  type DaftariDatabase,
} from '../../core/db/daftariDb';
import {
  normalizeDigits,
  normalizeYemeniPhone,
} from '../../core/utils/yemeniPhoneNormalizer';
import type { Customer } from './types';

export interface CustomerInput {
  name: string;
  phone?: string;
  category: CustomerCategory;
}

export function normalizeCustomerPhoneForStorage(
  rawPhone?: string,
): string | undefined {
  const trimmed = rawPhone?.trim();
  if (!trimmed) return undefined;

  const normalizedYemeni = normalizeYemeniPhone(trimmed);
  if (normalizedYemeni) return normalizedYemeni;

  const digits = normalizeDigits(trimmed).replace(/\D/g, '');
  return digits.length > 0 ? digits : undefined;
}

export async function createCustomer(
  input: CustomerInput,
  database: DaftariDatabase = db,
): Promise<number> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('يرجى إدخال اسم العميل');
  }

  return database.customers.add({
    name,
    phone: normalizeCustomerPhoneForStorage(input.phone),
    category: input.category,
    createdAt: Date.now(),
  });
}

export async function updateCustomer(
  id: number,
  input: CustomerInput,
  database: DaftariDatabase = db,
): Promise<void> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('يرجى إدخال اسم العميل');
  }

  await database.customers.update(id, {
    name,
    phone: normalizeCustomerPhoneForStorage(input.phone),
    category: input.category,
  });
}

export async function deleteCustomer(
  id: number,
  database: DaftariDatabase = db,
): Promise<void> {
  await deleteCustomerCascade(database, id);
}

/**
 * Matches customer name or phone against search query (handling Arabic-Indic digits
 * and local 07/7 Yemeni prefixes against stored 9677... numbers).
 */
export function matchesCustomerSearch(
  customer: Customer,
  rawQuery: string,
): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  if (customer.name.toLowerCase().includes(query)) {
    return true;
  }

  if (!customer.phone) return false;

  const normalizedQueryDigits = normalizeDigits(query).replace(/\D/g, '');
  if (!normalizedQueryDigits) return false;

  const phoneDigits = normalizeDigits(customer.phone).replace(/\D/g, '');
  if (phoneDigits.includes(normalizedQueryDigits)) {
    return true;
  }

  // Also match local "07..." query against "9677..."
  if (normalizedQueryDigits.startsWith('07')) {
    const withoutZero = normalizedQueryDigits.slice(1);
    if (phoneDigits.includes(withoutZero)) {
      return true;
    }
  }

  return false;
}
