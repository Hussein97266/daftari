import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { App } from '../../src/app/App';
import {
  addTransactionValidated,
  createDaftariDatabase,
  type DaftariDatabase,
} from '../../src/core/db/daftariDb';
import { webBackupService } from '../../src/features/settings/backupService';

describe('SettingsScreen, Currency Guardrail, App Lock & Backup Restore UI', () => {
  let testDb: DaftariDatabase;

  beforeEach(async () => {
    window.localStorage.clear();
    testDb = createDaftariDatabase(
      `DaftariSettingsTest_${Math.random().toString(36).slice(2)}`,
    );
    await testDb.open();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    await testDb.delete();
  });

  it('saves shop profile reflected in statements, enforces >=1 active currency without losing historical data, locks/unlocks PIN, and restores JSON backup', async () => {
    const cid = await testDb.customers.add({
      name: 'خالد البيضاني',
      phone: '967775554443',
      category: 'زبون',
      createdAt: 1000,
    });
    // Record historical transaction in Dollar ($) currencyId=4
    await addTransactionValidated(testDb, {
      customerId: cid,
      currencyId: 4,
      amount: 120,
      type: 'debt',
      note: 'صيانة جهاز',
      createdAt: 2000,
    });

    render(<App database={testDb} />);

    // Open Settings from Home Dashboard gear button
    fireEvent.click(await screen.findByRole('button', { name: 'الإعدادات' }));
    expect(
      await screen.findByRole('heading', { name: 'الإعدادات' }),
    ).toBeInTheDocument();

    // 1. Save Shop Profile + Payment Info
    fireEvent.change(screen.getByLabelText('اسم المحل'), {
      target: { value: 'ورشة النجاح' },
    });
    fireEvent.change(screen.getByLabelText('رقم المحل'), {
      target: { value: '777888999' },
    });
    fireEvent.change(
      screen.getByLabelText(/أرقام التحويل \/ المحافظ الإلكترونية/i),
      {
        target: { value: 'الكريمي 998877' },
      },
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'حفظ بيانات المحل' }),
    );
    expect(await screen.findByText('تم حفظ بيانات المحل')).toBeInTheDocument();

    // 2. Currency Management Guardrail: disable 3 currencies, fail on 4th
    fireEvent.click(
      screen.getByRole('switch', { name: 'تفعيل أو إيقاف دولار أمريكي' }),
    );
    fireEvent.click(
      screen.getByRole('switch', { name: 'تفعيل أو إيقاف ريال جديد' }),
    );
    fireEvent.click(
      screen.getByRole('switch', { name: 'تفعيل أو إيقاف ريال سعودي' }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('switch', { name: 'تفعيل أو إيقاف ريال سعودي' }),
      ).toHaveAttribute('aria-checked', 'false');
    });

    // Attempt to disable the last remaining active currency (ريال قديم)
    fireEvent.click(
      screen.getByRole('switch', { name: 'تفعيل أو إيقاف ريال قديم' }),
    );
    expect(
      await screen.findByText('يجب أن تبقى عملة واحدة نشطة على الأقل'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('switch', { name: 'تفعيل أو إيقاف ريال قديم' }),
    ).toHaveAttribute('aria-checked', 'true');

    // 3. Configure 4-digit PIN and Lock Now
    fireEvent.click(
      screen.getByRole('button', { name: /إعداد رمز سري/i }),
    );
    fireEvent.change(screen.getByLabelText(/أدخل الرمز السري/i), {
      target: { value: '2580' },
    });
    fireEvent.change(screen.getByLabelText('تأكيد الرمز السري'), {
      target: { value: '2580' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الرمز' }));

    expect(
      await screen.findByText('تم تفعيل رمز الحماية بنجاح'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'قفل الآن' }));
    expect(await screen.findByText('دفتري مقفل')).toBeInTheDocument();

    // Unlock using PIN keypad
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    fireEvent.click(screen.getByRole('button', { name: '0' }));

    // Returns to Settings (activeScreen preserved across lock)
    expect(
      await screen.findByRole('heading', { name: 'الإعدادات' }),
    ).toBeInTheDocument();

    // 4. Go Home -> open Customer Ledger -> verify historical $120 transaction & shop profile in WhatsApp statement
    fireEvent.click(screen.getByRole('button', { name: 'العودة للرئيسية' }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'فتح كشف حساب خالد البيضاني',
      }),
    );

    expect(await screen.findByText('صيانة جهاز')).toBeInTheDocument();
    expect(screen.getAllByText('120 $').length).toBeGreaterThanOrEqual(1);

    // Quick Transaction Sheet hides deactivated Dollar currency
    fireEvent.click(screen.getByRole('button', { name: 'عليه (دين)' }));
    const txDialog = await screen.findByRole('dialog');
    expect(
      within(txDialog).queryByRole('button', { name: /دولار أمريكي/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(txDialog).getByRole('button', { name: 'إغلاق' }));

    // WhatsApp statement includes saved shop name & payment info
    fireEvent.click(
      screen.getByRole('button', { name: /مشاركة كشف حساب واتساب/i }),
    );
    const shareDialog = await screen.findByRole('dialog');
    // Appears in both the WhatsApp text preview and the PNG receipt card template
    expect(within(shareDialog).getAllByText(/ورشة النجاح/)).toHaveLength(2);
    expect(within(shareDialog).getAllByText(/الكريمي 998877/)).toHaveLength(2);
    fireEvent.click(within(shareDialog).getByRole('button', { name: 'إغلاق' }));

    // 5. Restore Backup JSON in Settings
    fireEvent.click(screen.getByRole('button', { name: 'العودة للرئيسية' }));
    fireEvent.click(await screen.findByRole('button', { name: 'الإعدادات' }));

    const backupPayload = await webBackupService.createPayload(testDb);
    backupPayload.customers = [
      {
        id: 50,
        name: 'عميل مستعاد',
        category: 'مورد',
        createdAt: 3000,
      },
    ];
    backupPayload.transactions = [];

    const fileInput = screen.getByLabelText(
      'اختيار ملف النسخة الاحتياطية',
    ) as HTMLInputElement;
    const backupFile = new File(
      [JSON.stringify(backupPayload)],
      'backup.json',
      { type: 'application/json' },
    );
    // Ensure File.prototype.text works in jsdom
    Object.defineProperty(backupFile, 'text', {
      value: () => Promise.resolve(JSON.stringify(backupPayload)),
    });

    fireEvent.change(fileInput, { target: { files: [backupFile] } });

    const confirmDialog = await screen.findByRole('dialog');
    expect(
      within(confirmDialog).getByText('تأكيد استعادة النسخة؟'),
    ).toBeInTheDocument();
    fireEvent.click(
      within(confirmDialog).getByRole('button', { name: 'نعم، استعادة الآن' }),
    );

    expect(
      await screen.findByText('تمت استعادة جميع البيانات بنجاح'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'العودة للرئيسية' }));
    expect(await screen.findByText('عميل مستعاد')).toBeInTheDocument();
    expect(screen.queryByText('خالد البيضاني')).not.toBeInTheDocument();
  });
});
