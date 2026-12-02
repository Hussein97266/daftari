import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AppProvider } from '../../src/app/AppContext';
import {
  createDaftariDatabase,
  type DaftariDatabase,
} from '../../src/core/db/daftariDb';
import { HomeDashboardScreen } from '../../src/features/customers/components/HomeDashboardScreen';

describe('HomeDashboardScreen, Customer CRUD & QuickTransactionSheet', () => {
  let testDb: DaftariDatabase;

  beforeEach(async () => {
    window.localStorage.clear();
    testDb = createDaftariDatabase(
      `DaftariUiTest_${Math.random().toString(36).slice(2)}`,
    );
    await testDb.open();
  });

  afterEach(async () => {
    cleanup();
    await testDb.delete();
  });

  function renderDashboard() {
    return render(
      <AppProvider>
        <HomeDashboardScreen database={testDb} />
      </AppProvider>,
    );
  }

  it('creates a customer, records a quick transaction with Arabic digits, remembers last currency, masks amounts, searches, and deletes', async () => {
    renderDashboard();

    // Empty state button appears initially
    const addFirstBtn = await screen.findByRole('button', {
      name: /إضافة أول عميل/i,
    });
    fireEvent.click(addFirstBtn);

    // Fill Add Customer modal
    const modal = screen.getByRole('dialog');
    const nameInput = within(modal).getByLabelText(/الاسم/i);
    fireEvent.change(nameInput, { target: { value: 'بقالة السعيد' } });

    const phoneInput = within(modal).getByLabelText(/رقم الجوال/i);
    fireEvent.change(phoneInput, { target: { value: '0771234567' } });

    fireEvent.click(within(modal).getByRole('button', { name: 'إضافة العميل' }));

    // Customer appears with normalized phone
    expect(await screen.findByText('بقالة السعيد')).toBeInTheDocument();
    expect(screen.getByText('967771234567')).toBeInTheDocument();

    // Open Quick Transaction Sheet directly from customer row
    fireEvent.click(
      screen.getByRole('button', { name: /عملية سريعة لـ بقالة السعيد/i }),
    );

    const amountInput = await screen.findByLabelText('المبلغ');
    fireEvent.change(amountInput, { target: { value: '٢٥٠٠' } });

    // Choose Saudi Riyal (ر.س)
    fireEvent.click(screen.getByRole('button', { name: /ريال سعودي/i }));
    fireEvent.change(screen.getByLabelText(/ملاحظة/i), {
      target: { value: 'كرتون زيت' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'حفظ العملية' }));

    // Wait for modal to close and balance badge to reflect 2,500 ر.س
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    expect(await screen.findByText('2,500 ر.س')).toBeInTheDocument();

    // Re-open Quick Transaction Sheet and verify Saudi Riyal is automatically pre-selected
    fireEvent.click(
      screen.getByRole('button', { name: /عملية سريعة لـ بقالة السعيد/i }),
    );
    const saudiChip = await screen.findByRole('button', {
      name: /ريال سعودي/i,
    });
    expect(saudiChip).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }));

    // Toggle Eye privacy mask
    fireEvent.click(screen.getByRole('button', { name: 'إخفاء المبالغ' }));
    expect(screen.queryByText('2,500 ر.س')).not.toBeInTheDocument();
    expect(screen.getByText('•••• ر.س')).toBeInTheDocument();

    // Search by local 0771 prefix matches normalized 967771234567
    const searchInput = screen.getByLabelText(/ابحث بالاسم أو رقم الجوال/i);
    fireEvent.change(searchInput, { target: { value: '0771' } });
    expect(screen.getByText('بقالة السعيد')).toBeInTheDocument();

    // Category filter 'مورد' hides 'زبون'
    fireEvent.click(screen.getByRole('button', { name: 'مورد' }));
    expect(screen.queryByText('بقالة السعيد')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'الكل' }));
    expect(screen.getByText('بقالة السعيد')).toBeInTheDocument();

    // Delete customer with confirmation
    fireEvent.click(
      screen.getByRole('button', { name: 'حذف بقالة السعيد' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'نعم، احذف العميل' }),
    );

    await waitFor(() => {
      expect(screen.queryByText('بقالة السعيد')).not.toBeInTheDocument();
    });
  });
});
