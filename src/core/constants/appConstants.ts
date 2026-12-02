export const CUSTOMER_CATEGORIES = ['زبون', 'مورد', 'صديق'] as const;

export type CustomerCategory = (typeof CUSTOMER_CATEGORIES)[number];

export type TransactionType = 'debt' | 'payment';

export const STORAGE_KEYS = {
  LAST_CURRENCY_ID: 'daftari_last_currency_id',
  SHOP_PROFILE: 'daftari_shop_profile',
  PRIVACY_MASKED: 'daftari_privacy_masked',
  PIN_HASH: 'daftari_pin_hash',
  PIN_SALT: 'daftari_pin_salt',
  APP_LOCK_ENABLED: 'daftari_app_lock_enabled',
  WEBAUTHN_CREDENTIAL_ID: 'daftari_webauthn_cred_id',
  LAST_BACKUP_AT: 'daftari_last_backup_at',
} as const;

export const STATEMENT_FOOTER = 'تم إعداد الكشف عبر تطبيق دفتري';
