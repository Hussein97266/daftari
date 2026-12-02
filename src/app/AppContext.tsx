import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { STORAGE_KEYS } from '../core/constants/appConstants';
import {
  webLockService,
  type LockService,
} from '../core/services/lockService';

export type ActiveScreen =
  | { name: 'dashboard' }
  | { name: 'ledger'; customerId: number }
  | { name: 'settings' };

interface AppContextValue {
  privacyMasked: boolean;
  togglePrivacyMasked: () => void;
  activeScreen: ActiveScreen;
  openCustomerLedger: (customerId: number) => void;
  openSettings: () => void;
  goHome: () => void;
  isLocked: boolean;
  unlockApp: () => void;
  lockNow: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readInitialPrivacyMasked(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.PRIVACY_MASKED) === 'true';
  } catch {
    return false;
  }
}

export function AppProvider({
  children,
  lockService = webLockService,
}: {
  children: ReactNode;
  lockService?: LockService;
}) {
  const [privacyMasked, setPrivacyMasked] = useState<boolean>(
    readInitialPrivacyMasked,
  );
  const [activeScreen, setActiveScreen] = useState<ActiveScreen>({
    name: 'dashboard',
  });
  const [isLocked, setIsLocked] = useState<boolean>(() =>
    lockService.isLockEnabled(),
  );

  const togglePrivacyMasked = useCallback(() => {
    setPrivacyMasked((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          STORAGE_KEYS.PRIVACY_MASKED,
          String(next),
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const openCustomerLedger = useCallback((customerId: number) => {
    setActiveScreen({ name: 'ledger', customerId });
  }, []);

  const openSettings = useCallback(() => {
    setActiveScreen({ name: 'settings' });
  }, []);

  const goHome = useCallback(() => {
    setActiveScreen({ name: 'dashboard' });
  }, []);

  const unlockApp = useCallback(() => {
    setIsLocked(false);
  }, []);

  const lockNow = useCallback(() => {
    if (lockService.isLockEnabled()) {
      setIsLocked(true);
    }
  }, [lockService]);

  return (
    <AppContext.Provider
      value={{
        privacyMasked,
        togglePrivacyMasked,
        activeScreen,
        openCustomerLedger,
        openSettings,
        goHome,
        isLocked,
        unlockApp,
        lockNow,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
