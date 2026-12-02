import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import * as htmlToImage from 'html-to-image';
import { App } from '../../src/app/App';
import { AppProvider } from '../../src/app/AppContext';
import {
  addTransactionValidated,
  createDaftariDatabase,
  type DaftariDatabase,
} from '../../src/core/db/daftariDb';
import type { ShareService } from '../../src/core/services/shareService';
import { CustomerLedgerScreen } from '../../src/features/transactions/components/CustomerLedgerScreen';

describe('CustomerLedgerScreen, transaction edit/delete & StatementShareSheet', () => {
  let testDb: DaftariDatabase;

  beforeEach(async () => {
    window.localStorage.clear();
    testDb = createDaftariDatabase(
      `DaftariLedgerTest_${Math.random().toString(36).slice(2)}`,
    );
    await testDb.open();
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    await testDb.delete();
  });

  it('navigates from HomeDashboard to CustomerLedger and back cleanly', async () => {
    const cid = await testDb.customers.add({
      name: 'ياسر المقطري',
      phone: '967771234567',
      category: 'زبون',
      createdAt: 1000,
    });
    await addTransactionValidated(testDb, {
      customerId: cid,
      currencyId: 1,
      amount: 5000,
      type: 'debt',
      note: 'سكر وأرز',
      createdAt: 2000,
    });

    render(<App database={testDb} />);

    const openLedgerBtn = await screen.findByRole('button', {
      name: 'فتح كشف حساب ياسر المقطري',
    });
    fireEvent.click(openLedgerBtn);

    expect(
      await screen.findByRole('heading', { name: 'ياسر المقطري' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('سكر وأرز')).toBeInTheDocument();

    const callLink = screen.getByRole('link', { name: 'اتصال بـ ياسر المقطري' });
    expect(callLink).toHaveAttribute('href', 'tel:967771234567');

    // Go back to Home Dashboard
    fireEvent.click(screen.getByRole('button', { name: 'العودة للرئيسية' }));
    expect(await screen.findByText('دفتر الديون متعدد العملات')).toBeInTheDocument();
  });

  it('records payment, edits transaction, deletes transaction, and triggers text & image statement sharing', async () => {
    const cid = await testDb.customers.add({
      name: 'مؤسسة الفجر',
      phone: '967733333333',
      category: 'مورد',
      createdAt: 1000,
    });

    await addTransactionValidated(testDb, {
      customerId: cid,
      currencyId: 1,
      amount: 4000,
      type: 'debt',
      note: 'فاتورة أولى',
      createdAt: 2000,
    });

    const mockShareService: ShareService = {
      openUrl: vi.fn().mockReturnValue(true),
      copyText: vi.fn().mockResolvedValue(true),
      canShareFiles: vi.fn().mockReturnValue(false),
      shareFile: vi.fn().mockResolvedValue({ method: 'downloaded' }),
      downloadBlob: vi.fn(),
    };

    vi.spyOn(htmlToImage, 'toBlob').mockResolvedValue(
      new Blob(['png-bytes'], { type: 'image/png' }),
    );

    render(
      <AppProvider>
        <CustomerLedgerScreen
          customerId={cid}
          database={testDb}
          shareService={mockShareService}
          onBack={vi.fn()}
        />
      </AppProvider>,
    );

    expect(await screen.findByText('فاتورة أولى')).toBeInTheDocument();

    // Record a 1500 payment using the green button
    fireEvent.click(screen.getByRole('button', { name: 'له (سداد)' }));
    const txDialog = await screen.findByRole('dialog');
    fireEvent.change(within(txDialog).getByLabelText('المبلغ'), {
      target: { value: '1500' },
    });
    fireEvent.change(within(txDialog).getByLabelText(/ملاحظة/i), {
      target: { value: 'دفعة نقدية' },
    });
    fireEvent.click(within(txDialog).getByRole('button', { name: 'حفظ العملية' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Net balance should now be 2,500 ر.ق (4000 - 1500)
    expect(await screen.findByText('2,500 ر.ق')).toBeInTheDocument();

    // Edit the first transaction ('فاتورة أولى' -> 6000)
    const editButtons = screen.getAllByRole('button', { name: 'تعديل العملية' });
    // Sorted newest-first: [0] is 'دفعة نقدية', [1] is 'فاتورة أولى'
    fireEvent.click(editButtons[1]!);
    const editDialog = await screen.findByRole('dialog');
    fireEvent.change(within(editDialog).getByLabelText('المبلغ'), {
      target: { value: '6000' },
    });
    fireEvent.click(
      within(editDialog).getByRole('button', { name: 'حفظ التعديلات' }),
    );

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Net balance updates to 4,500 ر.ق (6000 - 1500)
    expect(await screen.findByText('4,500 ر.ق')).toBeInTheDocument();

    // Delete 'دفعة نقدية' transaction with confirmation
    const deleteButtons = screen.getAllByRole('button', { name: 'حذف العملية' });
    fireEvent.click(deleteButtons[0]!);
    fireEvent.click(
      await screen.findByRole('button', { name: 'نعم، احذف العملية' }),
    );

    await waitFor(() => {
      expect(screen.queryByText('دفعة نقدية')).not.toBeInTheDocument();
    });

    // Net balance is now 6,000 ر.ق in the summary strip
    const balanceStrip = screen.getByLabelText('ملخص رصيد العميل حسب العملة');
    expect(await within(balanceStrip).findByText('6,000 ر.ق')).toBeInTheDocument();

    // Open WhatsApp Share Sheet
    fireEvent.click(
      screen.getByRole('button', { name: /مشاركة كشف حساب واتساب/i }),
    );
    const shareDialog = await screen.findByRole('dialog');

    // Copy text
    fireEvent.click(within(shareDialog).getByRole('button', { name: 'نسخ النص' }));
    await waitFor(() => {
      expect(mockShareService.copyText).toHaveBeenCalledTimes(1);
    });
    expect(await within(shareDialog).findByText('تم النسخ')).toBeInTheDocument();

    // Send WhatsApp text
    fireEvent.click(
      within(shareDialog).getByRole('button', {
        name: 'إرسال رسالة نصية لواتساب',
      }),
    );
    expect(mockShareService.openUrl).toHaveBeenCalledWith(
      expect.stringContaining('https://wa.me/967733333333?text='),
    );

    // Share statement PNG card (triggers fallback downloaded notice + WhatsApp chat button)
    fireEvent.click(
      within(shareDialog).getByRole('button', {
        name: 'مشاركة كشف الحساب كصورة',
      }),
    );

    await waitFor(() => {
      expect(mockShareService.shareFile).toHaveBeenCalledTimes(1);
    });
    expect(
      await within(shareDialog).findByRole('button', {
        name: 'فتح واتساب العميل',
      }),
    ).toBeInTheDocument();
  });
});
