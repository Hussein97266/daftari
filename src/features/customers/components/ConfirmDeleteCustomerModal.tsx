import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import { deleteCustomer } from '../customerRepository';
import type { Customer } from '../types';

interface ConfirmDeleteCustomerModalProps {
  customer: Customer;
  database?: DaftariDatabase;
  onClose: () => void;
}

export function ConfirmDeleteCustomerModal({
  customer,
  database = db,
  onClose,
}: ConfirmDeleteCustomerModalProps) {
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    if (customer.id === undefined) return;
    setDeleting(true);
    try {
      await deleteCustomer(customer.id, database);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-customer-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl border border-slate-200">
        <div className="flex items-center gap-3 text-rose-700 mb-3">
          <div className="rounded-full bg-rose-100 p-2.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h2 id="delete-customer-title" className="text-lg font-bold">
            حذف العميل نهائياً؟
          </h2>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          سيتم حذف <span className="font-bold text-slate-900">{customer.name}</span>{' '}
          وجميع العمليات المسجلة له بشكل نهائي ولا يمكن التراجع عن ذلك.
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="flex-1 rounded-xl bg-rose-600 py-3 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60 transition"
          >
            {deleting ? 'جارٍ الحذف...' : 'نعم، احذف العميل'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
