# IMPLEMENTATION_PLAN.md — تطبيق دفتري (Daftari) [Offline-First PWA]

## 1. Overview & Non-Negotiable Principles
**دفتري (Daftari)** is a 100% offline-first, Arabic-only RTL, multi-currency debt & ledger **Progressive Web App (PWA)** built with **Vite + React + TypeScript + Dexie.js (IndexedDB) + Tailwind CSS**, architected so it can be wrapped into an Android APK later with **Capacitor** without rewriting business logic.

- **100% Offline-First & Zero Friction:** No backend server, no mandatory login, and NO SMS OTP. Uses `vite-plugin-pwa` (Workbox precaching) + IndexedDB (`Dexie.js`) so the app loads instantaneously offline, works on Android Chrome ("Add to Home Screen"), and immediately lets the shopkeeper add customers and transactions.
- **Arabic-Only RTL UI:** `<html lang="ar" dir="rtl">`, Tailwind CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`), bundled offline Cairo font (`@fontsource/cairo` — zero external CDN dependency), high contrast, and >=48px touch targets.
- **Yemeni Multi-Currency Rule:** A single customer can owe/hold balances in multiple currencies simultaneously. Balances are **never** mixed or converted across currencies. Default currencies seeded on first DB creation:
  1. `ريال قديم` (`ر.ق`)
  2. `ريال جديد` (`ر.ج`)
  3. `ريال سعودي` (`ر.س`)
  4. `دولار أمريكي` (`$`)
- **Dynamic Balance Calculation:** NEVER store a static `balance` field on `customers`. Always compute net balances dynamically by aggregating `transactions` grouped by `(customerId, currencyId)` (`SUM(debt) - SUM(payment)`).
- **Lightweight & Capacitor-Ready:** Minimal runtime dependencies, strict platform abstraction (`ShareService`, `BackupService`, `LockService`) so wrapping with `@capacitor/core` + `@capacitor/android` later is plug-and-play.

---

## 2. Tech Stack & Packages

### Runtime (`dependencies`)
- `react`, `react-dom` — UI runtime
- `dexie`, `dexie-react-hooks` — Structured IndexedDB persistence + reactive `useLiveQuery` hooks
- `html-to-image` — Renders the branded RTL statement card DOM node to a lightweight PNG blob/data URL
- `lucide-react` — Lightweight tree-shaken UI icons
- `@fontsource/cairo` — Self-hosted offline Arabic font (Regular 400, SemiBold 600, Bold 700)

### Tooling & Dev (`devDependencies`)
- `vite`, `@vitejs/plugin-react`, `typescript`
- `vite-plugin-pwa` — Generates Service Worker & Web App Manifest (`dir: "rtl"`, `lang: "ar"`, standalone display, app icons)
- `tailwindcss`, `@tailwindcss/vite` (or `postcss` + `autoprefixer`)
- `vitest`, `fake-indexeddb`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` — Fast headless unit + component tests for Dexie dynamic balance queries and UI flows
- `eslint` + `typescript-eslint` — Static checks alongside `tsc --noEmit`

---

## 3. Feature-First Clean Architecture Folder Structure

```text
daftari/
├── IMPLEMENTATION_PLAN.md
├── index.html                          # <html lang="ar" dir="rtl">, viewport-fit=cover
├── package.json
├── tsconfig.json
├── vite.config.ts                      # React + Tailwind + VitePWA offline manifest & Workbox precache
├── public/
│   ├── icons/                          # PWA 192x192, 512x512 maskable icons
│   └── favicon.svg
├── src/
│   ├── main.tsx                        # Offline Cairo font imports, React root, ErrorBoundary
│   ├── index.css                       # Tailwind import, RTL base typography, print/safe-area utilities
│   ├── app/
│   │   ├── App.tsx                     # App state router (4 screens) + LockGate wrapper
│   │   └── AppContext.tsx              # Privacy mask state, active screen/selected customer navigation
│   ├── core/
│   │   ├── constants/
│   │   │   ├── appConstants.ts         # LocalStorage keys, categories ('زبون' | 'مورد' | 'صديق')
│   │   │   └── defaultCurrencies.ts    # 4 default Yemeni currencies
│   │   ├── db/
│   │   │   ├── daftariDb.ts            # Dexie subclass, schema v1, on('populate') seeding, atomic cascade delete
│   │   │   └── balanceCalculator.ts    # Pure & Dexie-backed dynamic SUM(debt - payment) grouped by (customerId, currencyId)
│   │   ├── services/
│   │   │   ├── shareService.ts         # Web Share API (files/text) + download/wa.me fallback (Capacitor-swappable)
│   │   │   └── lockService.ts          # SHA-256 PIN lock + optional WebAuthn device biometric support
│   │   └── utils/
│   │       ├── currencyFormatter.ts    # Clean number formatting + privacy mask ('••••')
│   │       ├── dateFormatter.ts        # Arabic date/time formatting
│   │       └── yemeniPhoneNormalizer.ts # Strips spaces/dashes, converts Arabic-Indic digits, prepends 967
│   └── features/
│       ├── currencies/
│       │   ├── types.ts                # Currency interface
│       │   └── currencyRepository.ts   # List, active filter, toggle active (guarding >= 1 active), last-used currency pref
│       ├── customers/
│       │   ├── types.ts                # Customer, CustomerBalance, DashboardSummary
│       │   ├── customerRepository.ts   # CRUD + atomic customer+transactions delete + dynamic balance hydration
│       │   └── components/
│       │       ├── HomeDashboardScreen.tsx    # Screen 1: Dashboard
│       │       ├── SummaryHeaderCard.tsx      # Multi-currency 'لك عند الناس' & 'عليك للناس' + Eye toggle
│       │       ├── CustomerListItem.tsx       # Customer card with Red/Green per-currency net badges
│       │       └── AddEditCustomerModal.tsx   # Add/Edit customer modal
│       ├── transactions/
│       │   ├── types.ts                # LedgerTransaction ('debt' | 'payment')
│       │   ├── transactionRepository.ts # Add/delete transaction, chronological customer ledger query
│       │   └── components/
│       │       ├── CustomerLedgerScreen.tsx   # Screen 2: Customer Ledger
│       │       ├── QuickTransactionSheet.tsx  # Screen 3: <3s Quick Transaction Bottom Sheet
│       │       ├── CustomerBalanceStrip.tsx
│       │       └── TransactionRow.tsx
│       ├── statements/
│       │   ├── whatsappStatementService.ts    # Formatted Arabic reminder text + wa.me launcher + html-to-image PNG export
│       │   └── components/
│       │       ├── StatementShareSheet.tsx    # Choose Text vs Image Card
│       │       └── StatementCardTemplate.tsx  # Branded RTL statement card (Shop, Date, Customer, last 5-10 txns, Net Balances, footer)
│       └── settings/
│           ├── types.ts                # ShopProfile
│           ├── backupService.ts        # JSON schema validation + full export/import atomic restore
│           └── components/
│               ├── SettingsScreen.tsx  # Screen 4: Shop Profile, Active Currencies, App Lock, JSON Backup/Restore
│               └── LockScreen.tsx      # PIN / Biometric unlock overlay
└── tests/
    ├── core/
    │   ├── balanceCalculator.test.ts   # Dynamic multi-currency aggregation, zero-net filtering, CASCADE delete
    │   └── yemeniPhoneNormalizer.test.ts
    ├── features/
    │   ├── backupService.test.ts       # JSON export/import validation & round-trip restore
    │   └── whatsappStatement.test.ts   # Arabic text formatting & multi-currency summary accuracy
    └── ui/
        └── dashboardAndQuickTx.test.tsx
```

---

## 4. IndexedDB Schema (Dexie.js) & Dynamic Balance Engine

### 3 Normalized Object Stores (`DaftariDatabase extends Dexie`)
```ts
this.version(1).stores({
  customers: '++id, name, phone, category, createdAt',
  currencies: '++id, name, symbol, isActive',
  transactions: '++id, customerId, currencyId, [customerId+currencyId], type, createdAt',
});
```
1. **`customers`**: `{ id?: number, name: string, phone?: string, category: 'زبون' | 'مورد' | 'صديق', createdAt: number }`
   - **No `balance` field.**
2. **`currencies`**: `{ id?: number, name: string, symbol: string, isActive: boolean }`
   - Seeded once in `db.on('populate')` with:
     1. `{ id: 1, name: 'ريال قديم', symbol: 'ر.ق', isActive: true }`
     2. `{ id: 2, name: 'ريال جديد', symbol: 'ر.ج', isActive: true }`
     3. `{ id: 3, name: 'ريال سعودي', symbol: 'ر.س', isActive: true }`
     4. `{ id: 4, name: 'دولار أمريكي', symbol: '$', isActive: true }`
3. **`transactions`**: `{ id?: number, customerId: number, currencyId: number, amount: number, type: 'debt' | 'payment', note?: string, createdAt: number }`
   - Deleting a customer executes inside `db.transaction('rw', db.customers, db.transactions, ...)` to cascade-delete all matching transactions atomically.

### Dynamic Balance Calculation (`balanceCalculator.ts`)
- **Per-customer net balance per currency:**
  Iterates transactions for `customerId` (or all transactions in one IndexedDB scan for the dashboard), accumulating `Map<currencyId, number>` as:
  `net += tx.type === 'debt' ? tx.amount : -tx.amount`
  - `net > 0` => Customer owes shop (`عليه`, Red badge).
  - `net < 0` => Shop owes customer (`له`, Green badge).
  - `Math.abs(net) < 0.0001` => Settled (omitted from non-zero badges).
- **Dashboard Totals (`لك عند الناس` vs `عليك للناس`) per active currency:**
  Groups first by `(customerId, currencyId)` so each customer's net position in a currency contributes to `receivables` (when `net > 0`) or `payables` (when `net < 0`), then totals per active `currencyId` without ever summing across different currencies.

---

## 5. MVP Screens (Strictly 4 Screens) & Viral Statement Engine

### Screen 1: Home Dashboard (`الشاشة الرئيسية`)
- **Top Bar:** App title `دفتري`, Eye Privacy Toggle button (masks all monetary values globally as `••••`), Settings button.
- **`SummaryHeaderCard`:** Per-active-currency breakdown of `لك عند الناس` (Green) and `عليك للناس` (Red).
- **Instant Search & Filters:** Search by name or phone (handles Arabic-Indic digits) + category filter chips (`الكل`, `زبون`, `مورد`, `صديق`).
- **Customer List:** High-contrast cards showing customer name, category tag, and compact per-currency net balance pills (Red for `عليه`, Green for `له`, or `خالص`).
- **Floating Action Button (`+`):** Opens quick action menu or direct Add Customer / Quick Transaction sheet.

### Screen 2: Customer Ledger Screen (`صفحة العميل`)
- **Header:** Customer name, phone number, one-tap Call button (`tel:`), edit/delete customer menu, and net balance strip per currency.
- **Chronological Ledger:** Reverse-chronological transaction list with date/time, type badge (`عليه` / `له`), optional note, currency symbol, color-coded amount, and delete confirmation.
- **Bottom Action Bar:**
  - Large Red button: **`عليه (دين)`**
  - Large Green button: **`له (سداد)`**
  - Prominent **`مشاركة كشف حساب واتساب`** button.

### Screen 3: Quick Transaction Bottom Sheet (`تسجيل عملية سريعة`)
- Engineered for **<3 seconds** entry:
  - Auto-focused large numeric input (`inputMode="decimal"`, `autoFocus`) to immediately open the mobile numeric keypad.
  - Segmented toggle (`عليه` / `له`) pre-filled from whichever button opened it.
  - Customer selector dropdown/chips if opened from Dashboard (pre-locked if opened from Customer Ledger).
  - Active currency selector chips auto-remembering the last used currency in `localStorage` (`daftari_last_currency_id`).
  - Optional short note field + automatic `Date.now()` timestamp + large **حفظ** button.

### Screen 4: Settings & Backup Screen (`الإعدادات`)
- **Shop Profile:** Edit `اسم المحل` and `رقم المحل` (stored in `localStorage`, shown on exported WhatsApp statements).
- **Active Currencies:** Toggle switches for the 4 currencies (prevents disabling the last active currency).
- **App Lock:** Toggle PIN lock (4–6 digit PIN hashed via Web Crypto SHA-256) + optional WebAuthn biometric quick-unlock where supported by the browser/device.
- **Dual JSON Backup:**
  - **تصدير نسخة احتياطية (JSON):** Exports `{ app: 'daftari', schemaVersion: 1, exportedAt, shopProfile, currencies, customers, transactions }` as `daftari-backup-YYYY-MM-DD.json` via Web Share API (e.g. straight to WhatsApp Saved Messages) with instant file download fallback.
  - **استعادة نسخة احتياطية (JSON):** File picker validating JSON structure, types, required tables, and currency/customer references before prompting with a destructive confirmation modal and performing an atomic Dexie restore.

### WhatsApp Viral Statement Engine
- **Yemeni Phone Normalizer (`yemeniPhoneNormalizer.ts`):**
  - Converts Arabic-Indic digits (`٠–٩`) to ASCII (`0–9`), strips spaces/dashes/parentheses/`+`/`00`.
  - If 9 digits starting with `7` -> prepends `967` (`9677XXXXXXXX`).
  - If 10 digits starting with `07` -> strips `0` and prepends `967` (`9677XXXXXXXX`).
  - Preserves already-normalized `9677XXXXXXXX`.
- **Option 1 (Formatted Text):**
  - Polite Yemeni Arabic summary with greeting, Shop Name, per-currency net balances (`عليكم: ...` / `لكم: ...`), and footer `"تم إعداد الكشف عبر تطبيق دفتري"`.
  - Opens `https://wa.me/<normalized>?text=<encoded>` (or `navigator.share` / clipboard copy if customer has no phone).
- **Option 2 (Statement Image Card via `html-to-image`):**
  - Renders `StatementCardTemplate` in clean RTL layout and captures a lightweight PNG (`toBlob` with `pixelRatio: 2`, `cacheBust: true`, bundled offline Cairo font so fonts never drop offline).
  - Includes: Shop Name & Phone, Date, Customer Name, last 5–10 transactions, Net Balance per currency, and footer `"تم إعداد الكشف عبر تطبيق دفتري"`.
  - Shares PNG via `navigator.share({ files: [file] })` with automatic PNG download fallback if Web Share files aren't supported on the user's browser.

---

## 6. Capacitor Future-Wrapping Structure
- Hash/state-based navigation (no server-side URL paths required).
- `ShareService`, `BackupService`, and `LockService` isolated behind `src/core/services/` so later adding `@capacitor/share`, `@capacitor/filesystem`, and native biometrics requires zero changes to UI screens or Dexie repositories.
- `vite.config.ts` uses relative-compatible base handling and clean `dist/` output ready for `capacitor.config.ts` (`webDir: 'dist'`).

---

## 7. Phased Execution Plan & Verification Gates

- **Phase 1: Project Setup, RTL Theme, Dexie Schema & Core Unit Tests**
  - Initialize Vite + React + TypeScript + Tailwind CSS + `vite-plugin-pwa` + `@fontsource/cairo` + `vitest` + `fake-indexeddb`.
  - Implement `DaftariDatabase`, currency seeding, `balanceCalculator.ts`, `yemeniPhoneNormalizer.ts`, `currencyFormatter.ts`.
  - Write unit tests for dynamic multi-currency aggregation, multi-currency isolation, atomic customer cascade deletion, and Yemeni phone normalization.
  - **Gate:** `npx tsc --noEmit`, `npm run lint`, and `npm test` pass cleanly.

- **Phase 2: Home Dashboard, Customer CRUD & Quick Transaction Sheet**
  - Implement `currencyRepository`, `customerRepository`, `transactionRepository`.
  - Build `HomeDashboardScreen`, `SummaryHeaderCard`, `CustomerListItem`, `AddEditCustomerModal`, and `QuickTransactionSheet`.
  - Add component/integration tests verifying customer creation, <3s quick transactions, last-currency memory, and dynamic multi-currency dashboard totals.
  - **Gate:** `npx tsc --noEmit`, `npm run lint`, and `npm test` pass cleanly.

- **Phase 3: Customer Ledger Screen & WhatsApp Statement Engine**
  - Build `CustomerLedgerScreen` with `tel:` call button, chronological transactions, delete confirmation, and `عليه (دين)` / `له (سداد)` buttons.
  - Build `whatsappStatementService`, `StatementCardTemplate`, and `StatementShareSheet` (`wa.me` text + `html-to-image` PNG export/share).
  - Add unit tests for Arabic statement text generation and ledger transaction ordering.
  - **Gate:** `npx tsc --noEmit`, `npm run lint`, and `npm test` pass cleanly.

- **Phase 4: Settings, Privacy Toggle, App Lock, JSON Backup & PWA Build Verification**
  - Wire global Eye privacy toggle across all screens and summary cards.
  - Build `SettingsScreen` (Shop Profile, Active Currencies toggle with last-currency guard, PIN/Biometric `LockScreen`).
  - Implement `backupService` (JSON export/share + schema-validated import/restore with confirmation modal) and tests for round-trip backup/restore.
  - **Gate:** `npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` (producing offline PWA bundle in `dist/`) pass cleanly.
