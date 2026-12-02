import { useEffect, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import {
  webLockService,
  type LockService,
} from '../../../core/services/lockService';

interface LockScreenProps {
  lockService?: LockService;
  onUnlocked: () => void;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function LockScreen({
  lockService = webLockService,
  onUnlocked,
}: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const biometricAvailable =
    lockService.isBiometricSupported() && lockService.isBiometricEnabled();

  async function tryVerifyPin(candidate: string) {
    setChecking(true);
    setError(null);
    try {
      const ok = await lockService.verifyPin(candidate);
      if (ok) {
        onUnlocked();
      } else {
        setError('الرمز السري غير صحيح');
        setPin('');
      }
    } finally {
      setChecking(false);
    }
  }

  function appendDigit(digit: string) {
    if (checking || pin.length >= 4) return;
    const next = `${pin}${digit}`;
    setPin(next);
    setError(null);
    if (next.length === 4) {
      void tryVerifyPin(next);
    }
  }

  function handleBackspace() {
    if (checking) return;
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  }

  async function handleBiometric() {
    setError(null);
    const ok = await lockService.authenticateBiometric();
    if (ok) {
      onUnlocked();
    } else {
      setError('لم تنجح مصادقة البصمة، يرجى إدخال الرمز السري');
    }
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key >= '0' && e.key <= '9') {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <main
      dir="rtl"
      className="min-h-dvh bg-teal-900 text-white flex flex-col items-center justify-center px-6 py-8"
    >
      <div className="w-full max-w-xs flex flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="w-16 h-16 rounded-2xl bg-teal-800 border border-teal-700 flex items-center justify-center shadow">
            <Lock className="w-8 h-8 text-teal-200" />
          </div>
          <h1 className="text-2xl font-bold">دفتري مقفل</h1>
          <p className="text-xs text-teal-200">
            أدخل رمز الحماية المكوّن من 4 أرقام للمتابعة
          </p>
        </div>

        {/* PIN dots */}
        <div
          aria-label="حالة إدخال الرمز"
          className="flex items-center justify-center gap-4"
        >
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition ${
                idx < pin.length
                  ? 'bg-white border-white scale-110'
                  : 'border-teal-400 bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/20 border border-rose-300/40 px-3 py-2 text-xs font-bold text-rose-100 text-center w-full"
          >
            {error}
          </p>
        )}

        {/* Numeric Keypad (LTR grid so 1-2-3 stays left-to-right naturally) */}
        <div
          dir="ltr"
          className="grid grid-cols-3 gap-3 w-full"
          role="group"
          aria-label="لوحة الأرقام"
        >
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={checking}
              onClick={() => appendDigit(digit)}
              className="h-14 rounded-2xl bg-teal-800/90 border border-teal-700 text-2xl font-bold text-white hover:bg-teal-700 active:scale-95 transition tabular-nums"
            >
              {digit}
            </button>
          ))}

          <div className="flex items-center justify-center">
            {biometricAvailable && (
              <button
                type="button"
                onClick={handleBiometric}
                aria-label="فتح بالبصمة"
                className="w-full h-14 rounded-2xl bg-emerald-600/90 border border-emerald-500 flex items-center justify-center text-white hover:bg-emerald-600 active:scale-95 transition"
              >
                <Fingerprint className="w-6 h-6" />
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={checking}
            onClick={() => appendDigit('0')}
            className="h-14 rounded-2xl bg-teal-800/90 border border-teal-700 text-2xl font-bold text-white hover:bg-teal-700 active:scale-95 transition tabular-nums"
          >
            0
          </button>

          <button
            type="button"
            disabled={checking || pin.length === 0}
            onClick={handleBackspace}
            aria-label="مسح رقم"
            className="h-14 rounded-2xl bg-teal-800/60 border border-teal-700 flex items-center justify-center text-teal-100 hover:bg-teal-700 disabled:opacity-40 active:scale-95 transition"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </main>
  );
}
