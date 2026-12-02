import {
  CUSTOMER_CATEGORIES,
  STORAGE_KEYS,
  type CustomerCategory,
} from '../../core/constants/appConstants';
import { db, type DaftariDatabase } from '../../core/db/daftariDb';
import {
  webShareService,
  type ShareResult,
  type ShareService,
} from '../../core/services/shareService';
import type { Currency } from '../currencies/types';
import type { Customer } from '../customers/types';
import type { LedgerTransaction } from '../transactions/types';
import {
  getShopProfile,
  saveShopProfile,
  type ShopProfile,
} from './shopProfileStorage';

export interface DaftariBackupPayload {
  app: 'daftari';
  schemaVersion: 1;
  exportedAt: number;
  shopProfile: ShopProfile;
  currencies: Currency[];
  customers: Customer[];
  transactions: LedgerTransaction[];
}

export interface BackupService {
  createPayload(database?: DaftariDatabase): Promise<DaftariBackupPayload>;
  exportBackup(
    mode: 'download' | 'share',
    database?: DaftariDatabase,
    shareService?: ShareService,
  ): Promise<{ exportedAt: number; method: ShareResult['method']; filename: string }>;
  parseAndValidate(jsonText: string): DaftariBackupPayload;
  restoreAtomic(
    payload: DaftariBackupPayload,
    database?: DaftariDatabase,
  ): Promise<void>;
  getLastBackupTimestamp(): number | null;
}

export function getBackupFilename(timestamp = Date.now()): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `daftari-backup-${year}-${month}-${day}.json`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidCategory(value: unknown): value is CustomerCategory {
  return (
    typeof value === 'string' &&
    (CUSTOMER_CATEGORIES as readonly string[]).includes(value)
  );
}

export function validateBackupPayload(raw: unknown): DaftariBackupPayload {
  if (!isPlainObject(raw)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح');
  }

  if (raw.app !== 'daftari' || raw.schemaVersion !== 1) {
    throw new Error('صيغة الملف غير متوافقة مع تطبيق دفتري');
  }

  if (typeof raw.exportedAt !== 'number' || !Number.isFinite(raw.exportedAt)) {
    throw new Error('تاريخ النسخة الاحتياطية غير صالح');
  }

  if (!Array.isArray(raw.currencies) || raw.currencies.length === 0) {
    throw new Error('النسخة الاحتياطية لا تحتوي على عملات صالحة');
  }

  const currencies: Currency[] = [];
  const currencyIds = new Set<number>();

  for (const item of raw.currencies) {
    if (
      !isPlainObject(item) ||
      typeof item.id !== 'number' ||
      !Number.isInteger(item.id) ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      typeof item.symbol !== 'string' ||
      !item.symbol.trim() ||
      typeof item.isActive !== 'boolean'
    ) {
      throw new Error('بيانات العملات في النسخة الاحتياطية غير صالحة');
    }
    currencyIds.add(item.id);
    currencies.push({
      id: item.id,
      name: item.name.trim(),
      symbol: item.symbol.trim(),
      isActive: item.isActive,
    });
  }

  if (!currencies.some((c) => c.isActive)) {
    throw new Error('يجب أن تحتوي النسخة على عملة واحدة نشطة على الأقل');
  }

  if (!Array.isArray(raw.customers)) {
    throw new Error('بيانات العملاء في النسخة الاحتياطية غير صالحة');
  }

  const customers: Customer[] = [];
  const customerIds = new Set<number>();

  for (const item of raw.customers) {
    if (
      !isPlainObject(item) ||
      typeof item.id !== 'number' ||
      !Number.isInteger(item.id) ||
      typeof item.name !== 'string' ||
      !item.name.trim() ||
      !isValidCategory(item.category) ||
      typeof item.createdAt !== 'number' ||
      !Number.isFinite(item.createdAt)
    ) {
      throw new Error('بيانات أحد العملاء في النسخة الاحتياطية غير صالحة');
    }
    if (item.phone !== undefined && typeof item.phone !== 'string') {
      throw new Error('رقم هاتف العميل في النسخة غير صالح');
    }
    customerIds.add(item.id);
    customers.push({
      id: item.id,
      name: item.name.trim(),
      phone: item.phone?.trim() || undefined,
      category: item.category,
      createdAt: item.createdAt,
    });
  }

  if (!Array.isArray(raw.transactions)) {
    throw new Error('بيانات العمليات في النسخة الاحتياطية غير صالحة');
  }

  const transactions: LedgerTransaction[] = [];

  for (const item of raw.transactions) {
    if (
      !isPlainObject(item) ||
      typeof item.customerId !== 'number' ||
      !customerIds.has(item.customerId) ||
      typeof item.currencyId !== 'number' ||
      !currencyIds.has(item.currencyId) ||
      typeof item.amount !== 'number' ||
      !Number.isFinite(item.amount) ||
      item.amount <= 0 ||
      (item.type !== 'debt' && item.type !== 'payment') ||
      typeof item.createdAt !== 'number' ||
      !Number.isFinite(item.createdAt)
    ) {
      throw new Error('توجد عملية غير صالحة أو تالفة في النسخة الاحتياطية');
    }
    if (item.id !== undefined && typeof item.id !== 'number') {
      throw new Error('معرّف العملية في النسخة الاحتياطية غير صالح');
    }
    if (item.note !== undefined && typeof item.note !== 'string') {
      throw new Error('ملاحظة العملية في النسخة الاحتياطية غير صالحة');
    }
    transactions.push({
      ...(item.id !== undefined ? { id: item.id } : {}),
      customerId: item.customerId,
      currencyId: item.currencyId,
      amount: Math.round(item.amount * 100) / 100,
      type: item.type,
      note: item.note?.trim() || undefined,
      createdAt: item.createdAt,
    });
  }

  const rawProfile = isPlainObject(raw.shopProfile) ? raw.shopProfile : {};
  const shopProfile: ShopProfile = {
    shopName:
      typeof rawProfile.shopName === 'string' ? rawProfile.shopName.trim() : '',
    shopPhone:
      typeof rawProfile.shopPhone === 'string' ? rawProfile.shopPhone.trim() : '',
    paymentInfo:
      typeof rawProfile.paymentInfo === 'string'
        ? rawProfile.paymentInfo.trim()
        : '',
  };

  return {
    app: 'daftari',
    schemaVersion: 1,
    exportedAt: raw.exportedAt,
    shopProfile,
    currencies,
    customers,
    transactions,
  };
}

export const webBackupService: BackupService = {
  async createPayload(database = db): Promise<DaftariBackupPayload> {
    const [currencies, customers, transactions] = await Promise.all([
      database.currencies.orderBy('id').toArray(),
      database.customers.orderBy('id').toArray(),
      database.transactions.orderBy('id').toArray(),
    ]);

    return {
      app: 'daftari',
      schemaVersion: 1,
      exportedAt: Date.now(),
      shopProfile: getShopProfile(),
      currencies,
      customers,
      transactions,
    };
  },

  async exportBackup(
    mode: 'download' | 'share',
    database = db,
    shareService = webShareService,
  ) {
    const payload = await this.createPayload(database);
    const json = JSON.stringify(payload, null, 2);
    const filename = getBackupFilename(payload.exportedAt);
    const blob = new Blob([json], { type: 'application/json' });

    let method: ShareResult['method'] = 'downloaded';
    if (mode === 'share') {
      const file = new File([blob], filename, { type: 'application/json' });
      const result = await shareService.shareFile(
        file,
        'نسخة احتياطية - تطبيق دفتري',
        'نسخة احتياطية لبيانات تطبيق دفتري',
      );
      method = result.method;
    } else {
      shareService.downloadBlob(blob, filename);
    }

    try {
      window.localStorage.setItem(
        STORAGE_KEYS.LAST_BACKUP_AT,
        String(payload.exportedAt),
      );
    } catch {
      // Ignore storage write error
    }

    return {
      exportedAt: payload.exportedAt,
      method,
      filename,
    };
  },

  parseAndValidate(jsonText: string): DaftariBackupPayload {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('تعذر قراءة الملف — تأكد أنه ملف JSON سليم');
    }
    return validateBackupPayload(parsed);
  },

  async restoreAtomic(
    payload: DaftariBackupPayload,
    database = db,
  ): Promise<void> {
    await database.transaction(
      'rw',
      database.currencies,
      database.customers,
      database.transactions,
      async () => {
        await database.transactions.clear();
        await database.customers.clear();
        await database.currencies.clear();

        await database.currencies.bulkAdd(payload.currencies);
        if (payload.customers.length > 0) {
          await database.customers.bulkAdd(payload.customers);
        }
        if (payload.transactions.length > 0) {
          await database.transactions.bulkAdd(payload.transactions);
        }
      },
    );

    saveShopProfile(payload.shopProfile);
  },

  getLastBackupTimestamp(): number | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.LAST_BACKUP_AT);
      if (!raw) return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  },
};
