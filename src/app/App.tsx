import { db, type DaftariDatabase } from '../core/db/daftariDb';
import {
  webLockService,
  type LockService,
} from '../core/services/lockService';
import {
  webShareService,
  type ShareService,
} from '../core/services/shareService';
import { HomeDashboardScreen } from '../features/customers/components/HomeDashboardScreen';
import {
  webBackupService,
  type BackupService,
} from '../features/settings/backupService';
import { LockScreen } from '../features/settings/components/LockScreen';
import { SettingsScreen } from '../features/settings/components/SettingsScreen';
import { CustomerLedgerScreen } from '../features/transactions/components/CustomerLedgerScreen';
import { AppProvider, useAppContext } from './AppContext';

interface AppProps {
  database?: DaftariDatabase;
  lockService?: LockService;
  backupService?: BackupService;
  shareService?: ShareService;
}

function AppShell({
  database = db,
  lockService = webLockService,
  backupService = webBackupService,
  shareService = webShareService,
}: AppProps) {
  const {
    activeScreen,
    openCustomerLedger,
    openSettings,
    goHome,
    isLocked,
    unlockApp,
    lockNow,
  } = useAppContext();

  if (isLocked) {
    return <LockScreen lockService={lockService} onUnlocked={unlockApp} />;
  }

  if (activeScreen.name === 'ledger') {
    return (
      <CustomerLedgerScreen
        customerId={activeScreen.customerId}
        database={database}
        shareService={shareService}
        onBack={goHome}
      />
    );
  }

  if (activeScreen.name === 'settings') {
    return (
      <SettingsScreen
        database={database}
        lockService={lockService}
        backupService={backupService}
        shareService={shareService}
        onBack={goHome}
        onLockNow={lockNow}
      />
    );
  }

  return (
    <HomeDashboardScreen
      database={database}
      onSelectCustomer={openCustomerLedger}
      onOpenSettings={openSettings}
    />
  );
}

export function App({
  database = db,
  lockService = webLockService,
  backupService = webBackupService,
  shareService = webShareService,
}: AppProps) {
  return (
    <AppProvider lockService={lockService}>
      <AppShell
        database={database}
        lockService={lockService}
        backupService={backupService}
        shareService={shareService}
      />
    </AppProvider>
  );
}

export default App;
