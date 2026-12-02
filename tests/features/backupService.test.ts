import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addTransactionValidated,
  createDaftariDatabase,
  type DaftariDatabase,
} from '../../src/core/db/daftariDb';
import type { ShareService } from '../../src/core/services/shareService';
import { webBackupService } from '../../src/features/settings/backupService';
import {
  getShopProfile,
  saveShopProfile,
} from '../../src/features/settings/shopProfileStorage';

describe('BackupService export, validation & atomic restore', () => {
  let dbA: DaftariDatabase;
  let dbB: DaftariDatabase;

  beforeEach(async () => {
    window.localStorage.clear();
    dbA = createDaftariDatabase(
      `DaftariBackupA_${Math.random().toString(36).slice(2)}`,
    );
    dbB = createDaftariDatabase(
      `DaftariBackupB_${Math.random().toString(36).slice(2)}`,
    );
    await dbA.open();
    await dbB.open();
  });

  afterEach(async () => {
    await dbA.delete();
    await dbB.delete();
  });

  it('exports backup JSON via download/share, records timestamp, and restores atomically', async () => {
    saveShopProfile({
      shopName: 'سوبرماركت الأمل',
      shopPhone: '770011223',
      paymentInfo: 'ون كاش 770011223',
    });

    const cid = await dbA.customers.add({
      name: 'صالح الجعدبي',
      phone: '967771112223',
      category: 'زبون',
      createdAt: 1000,
    });
    await addTransactionValidated(dbA, {
      customerId: cid,
      currencyId: 3,
      amount: 750,
      type: 'debt',
      note: 'تموينات',
      createdAt: 2000,
    });

    const mockShare: ShareService = {
      openUrl: vi.fn().mockReturnValue(true),
      copyText: vi.fn().mockResolvedValue(true),
      canShareFiles: vi.fn().mockReturnValue(true),
      shareFile: vi.fn().mockResolvedValue({ method: 'shared' }),
      downloadBlob: vi.fn(),
    };

    const result = await webBackupService.exportBackup('share', dbA, mockShare);
    expect(result.method).toBe('shared');
    expect(result.filename).toMatch(/^daftari-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(webBackupService.getLastBackupTimestamp()).toBe(result.exportedAt);

    const payload = await webBackupService.createPayload(dbA);
    const json = JSON.stringify(payload);
    const parsed = webBackupService.parseAndValidate(json);

    // Put unrelated data in dbB and restore payload into dbB
    await dbB.customers.add({
      name: 'عميل قديم',
      category: 'صديق',
      createdAt: 500,
    });
    window.localStorage.removeItem('daftari_shop_profile');

    await webBackupService.restoreAtomic(parsed, dbB);

    const restoredCustomers = await dbB.customers.toArray();
    const restoredTxs = await dbB.transactions.toArray();
    expect(restoredCustomers).toHaveLength(1);
    expect(restoredCustomers[0]?.name).toBe('صالح الجعدبي');
    expect(restoredTxs).toHaveLength(1);
    expect(restoredTxs[0]?.amount).toBe(750);
    expect(getShopProfile()).toEqual({
      shopName: 'سوبرماركت الأمل',
      shopPhone: '770011223',
      paymentInfo: 'ون كاش 770011223',
    });
  });

  it('rejects malformed JSON, incompatible schemas, and orphan transaction references', async () => {
    expect(() => webBackupService.parseAndValidate('{bad json')).toThrow(
      /JSON/i,
    );

    expect(() =>
      webBackupService.parseAndValidate(
        JSON.stringify({ app: 'other', schemaVersion: 1 }),
      ),
    ).toThrow(/غير متوافقة/);

    const payload = await webBackupService.createPayload(dbA);
    const broken = {
      ...payload,
      transactions: [
        {
          customerId: 999,
          currencyId: 1,
          amount: 100,
          type: 'debt',
          createdAt: 1000,
        },
      ],
    };

    expect(() =>
      webBackupService.parseAndValidate(JSON.stringify(broken)),
    ).toThrow(/غير صالحة/);
  });
});
