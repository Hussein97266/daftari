import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  CUSTOMER_CATEGORIES,
  type CustomerCategory,
} from '../../../core/constants/appConstants';
import { db, type DaftariDatabase } from '../../../core/db/daftariDb';
import { normalizeYemeniPhone } from '../../../core/utils/yemeniPhoneNormalizer';
import { createCustomer, updateCustomer } from '../customerRepository';
import type { Customer } from '../types';

interface AddEditCustomerModalProps {
  customer?: Customer | null;
  database?: DaftariDatabase;
  onClose: () => void;
  onSaved?: (customerId: number) => void;
}

export function AddEditCustomerModal({
  customer,
  database = db,
  onClose,
  onSaved,
}: AddEditCustomerModalProps) {
  const isEditing = Boolean(customer?.id);
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [category, setCategory] = useState<CustomerCategory>(
    customer?.category ?? 'زبون',
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const normalizedPreview = phone.trim() ? normalizeYemeniPhone(phone) : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('يرجى إدخال اسم العميل');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && customer?.id !== undefined) {
        await updateCustomer(
          customer.id,
          { name, phone, category },
          database,
        );
        onSaved?.(customer.id);
      } else {
        const newId = await createCustomer(
          { name, phone, category },
          database,
        );
        onSaved?.(newId);
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر حفظ بيانات العميل',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <h2
            id="customer-modal-title"
            className="text-lg font-bold text-slate-900"
          >
            {isEditing ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="inline-flex items-center justify-center rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label
              htmlFor="customer-name-input"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              الاسم <span className="text-rose-600">*</span>
            </label>
            <input
              id="customer-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: محمد علي الحداد"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-base text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="customer-phone-input"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              رقم الجوال (اختياري)
            </label>
            <input
              id="customer-phone-input"
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="77XXXXXXX أو 077XXXXXXX"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-base text-slate-900 text-end tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            {normalizedPreview && (
              <p className="mt-1 text-xs text-teal-700">
                سيُحفظ بصيغة واتساب الدولية:{' '}
                <span dir="ltr" className="font-bold tabular-nums">
                  +{normalizedPreview}
                </span>
              </p>
            )}
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-700 mb-1.5">
              التصنيف
            </span>
            <div className="grid grid-cols-3 gap-2">
              {CUSTOMER_CATEGORIES.map((cat) => {
                const selected = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategory(cat)}
                    className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                      selected
                        ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl bg-teal-700 py-3 text-base font-bold text-white hover:bg-teal-800 disabled:opacity-60 transition"
            >
              {saving ? 'جارٍ الحفظ...' : isEditing ? 'حفظ التعديلات' : 'إضافة العميل'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
