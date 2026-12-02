import { STORAGE_KEYS } from '../../core/constants/appConstants';

export interface ShopProfile {
  shopName: string;
  shopPhone: string;
  paymentInfo: string;
}

export const DEFAULT_SHOP_NAME = 'متجر دفتري';

export function getShopProfile(): ShopProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.SHOP_PROFILE);
    if (!raw) {
      return { shopName: '', shopPhone: '', paymentInfo: '' };
    }
    const parsed = JSON.parse(raw) as Partial<ShopProfile>;
    return {
      shopName: typeof parsed.shopName === 'string' ? parsed.shopName : '',
      shopPhone: typeof parsed.shopPhone === 'string' ? parsed.shopPhone : '',
      paymentInfo:
        typeof parsed.paymentInfo === 'string' ? parsed.paymentInfo : '',
    };
  } catch {
    return { shopName: '', shopPhone: '', paymentInfo: '' };
  }
}

export function saveShopProfile(profile: ShopProfile): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEYS.SHOP_PROFILE,
      JSON.stringify({
        shopName: profile.shopName.trim(),
        shopPhone: profile.shopPhone.trim(),
        paymentInfo: profile.paymentInfo.trim(),
      }),
    );
  } catch {
    // Ignore storage access errors
  }
}

export function getDisplayShopName(profile: ShopProfile): string {
  const trimmed = profile.shopName.trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_SHOP_NAME;
}
