import { STORAGE_KEYS } from '../../core/constants/appConstants';
import { db, type DaftariDatabase } from '../../core/db/daftariDb';
import type { Currency } from './types';

export function getLastUsedCurrencyId(
  activeCurrencies: readonly Currency[],
): number | undefined {
  if (activeCurrencies.length === 0) return undefined;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.LAST_CURRENCY_ID);
    if (raw) {
      const parsed = Number(raw);
      if (activeCurrencies.some((c) => c.id === parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  return activeCurrencies[0]?.id;
}

export function setLastUsedCurrencyId(currencyId: number): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.LAST_CURRENCY_ID,
      String(currencyId),
    );
  } catch {
    // Ignore storage access errors
  }
}

export async function toggleCurrencyActive(
  currencyId: number,
  isActive: boolean,
  database: DaftariDatabase = db,
): Promise<void> {
  if (!isActive) {
    const all = await database.currencies.toArray();
    const activeCount = all.filter((c) => c.isActive).length;
    const target = all.find((c) => c.id === currencyId);
    if (target?.isActive && activeCount <= 1) {
      throw new Error('يجب أن تبقى عملة واحدة نشطة على الأقل');
    }
  }

  await database.currencies.update(currencyId, { isActive });
}
