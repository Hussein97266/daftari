import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../../src/core/constants/appConstants';
import { webLockService } from '../../src/core/services/lockService';

describe('LockService (SHA-256 salted PIN)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores a salted SHA-256 hash (never plaintext), validates 4-digit PINs including Arabic numerals, and clears on disable', async () => {
    expect(webLockService.isLockEnabled()).toBe(false);

    await expect(webLockService.setPin('12')).rejects.toThrow(/4 أرقام/);

    await webLockService.setPin('١٢٣٤');
    expect(webLockService.isLockEnabled()).toBe(true);

    const storedHash = window.localStorage.getItem(STORAGE_KEYS.PIN_HASH);
    expect(storedHash).toBeTruthy();
    expect(storedHash).not.toContain('1234');
    expect(storedHash).toHaveLength(64);

    expect(await webLockService.verifyPin('1234')).toBe(true);
    expect(await webLockService.verifyPin('١٢٣٤')).toBe(true);
    expect(await webLockService.verifyPin('0000')).toBe(false);

    webLockService.disableLock();
    expect(webLockService.isLockEnabled()).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEYS.PIN_HASH)).toBeNull();
  });
});
