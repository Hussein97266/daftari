import { STORAGE_KEYS } from '../constants/appConstants';
import { normalizeDigits } from '../utils/yemeniPhoneNormalizer';

export interface LockService {
  isLockEnabled(): boolean;
  hasPinConfigured(): boolean;
  setPin(pin: string): Promise<void>;
  verifyPin(pin: string): Promise<boolean>;
  disableLock(): void;
  isBiometricSupported(): boolean;
  isBiometricEnabled(): boolean;
  enableBiometric(): Promise<boolean>;
  authenticateBiometric(): Promise<boolean>;
  disableBiometric(): void;
}

function getCryptoApi(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('ميزة التشفير غير مدعومة في هذا المتصفح');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function hashPinWithSalt(
  pin: string,
  salt: string,
): Promise<string> {
  const normalizedPin = normalizeDigits(pin).trim();
  const encoder = new TextEncoder();
  const data = encoder.encode(`${salt}:${normalizedPin}`);
  const digest = await getCryptoApi().subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export function validateFourDigitPin(rawPin: string): string {
  const normalized = normalizeDigits(rawPin).trim();
  if (!/^\d{4}$/.test(normalized)) {
    throw new Error('يجب أن يتكون الرمز السري من 4 أرقام');
  }
  return normalized;
}

export const webLockService: LockService = {
  isLockEnabled(): boolean {
    try {
      return (
        window.localStorage.getItem(STORAGE_KEYS.APP_LOCK_ENABLED) === 'true' &&
        this.hasPinConfigured()
      );
    } catch {
      return false;
    }
  },

  hasPinConfigured(): boolean {
    try {
      return Boolean(
        window.localStorage.getItem(STORAGE_KEYS.PIN_HASH) &&
          window.localStorage.getItem(STORAGE_KEYS.PIN_SALT),
      );
    } catch {
      return false;
    }
  },

  async setPin(rawPin: string): Promise<void> {
    const pin = validateFourDigitPin(rawPin);
    const saltBytes = new Uint8Array(16);
    getCryptoApi().getRandomValues(saltBytes);
    const salt = bytesToHex(saltBytes);
    const hash = await hashPinWithSalt(pin, salt);

    window.localStorage.setItem(STORAGE_KEYS.PIN_SALT, salt);
    window.localStorage.setItem(STORAGE_KEYS.PIN_HASH, hash);
    window.localStorage.setItem(STORAGE_KEYS.APP_LOCK_ENABLED, 'true');
  },

  async verifyPin(rawPin: string): Promise<boolean> {
    const normalized = normalizeDigits(rawPin).trim();
    if (!/^\d{4}$/.test(normalized)) {
      return false;
    }
    const salt = window.localStorage.getItem(STORAGE_KEYS.PIN_SALT);
    const storedHash = window.localStorage.getItem(STORAGE_KEYS.PIN_HASH);
    if (!salt || !storedHash) {
      return false;
    }
    const candidateHash = await hashPinWithSalt(normalized, salt);
    return candidateHash === storedHash;
  },

  disableLock(): void {
    window.localStorage.removeItem(STORAGE_KEYS.APP_LOCK_ENABLED);
    window.localStorage.removeItem(STORAGE_KEYS.PIN_HASH);
    window.localStorage.removeItem(STORAGE_KEYS.PIN_SALT);
    window.localStorage.removeItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID);
  },

  isBiometricSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.isSecureContext === true &&
      typeof window.PublicKeyCredential === 'function' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.credentials?.create) &&
      Boolean(navigator.credentials?.get)
    );
  },

  isBiometricEnabled(): boolean {
    try {
      return Boolean(
        this.isLockEnabled() &&
          window.localStorage.getItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID),
      );
    } catch {
      return false;
    }
  },

  async enableBiometric(): Promise<boolean> {
    if (!this.isBiometricSupported()) {
      return false;
    }
    try {
      const challenge = new Uint8Array(32);
      const userId = new Uint8Array(16);
      getCryptoApi().getRandomValues(challenge);
      getCryptoApi().getRandomValues(userId);

      const credential = (await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'تطبيق دفتري' },
          user: {
            id: userId,
            name: 'daftari-owner',
            displayName: 'صاحب الدفتر',
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!credential) {
        return false;
      }

      const credId = bytesToBase64Url(new Uint8Array(credential.rawId));
      window.localStorage.setItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID, credId);
      return true;
    } catch {
      return false;
    }
  },

  async authenticateBiometric(): Promise<boolean> {
    if (!this.isBiometricSupported()) {
      return false;
    }
    const storedId = window.localStorage.getItem(
      STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID,
    );
    if (!storedId) {
      return false;
    }

    try {
      const challenge = new Uint8Array(32);
      getCryptoApi().getRandomValues(challenge);
      const rawIdBytes = base64UrlToBytes(storedId);
      const credentialIdBuffer = new ArrayBuffer(rawIdBytes.byteLength);
      new Uint8Array(credentialIdBuffer).set(rawIdBytes);

      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              type: 'public-key',
              id: credentialIdBuffer,
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });

      return assertion !== null;
    } catch {
      return false;
    }
  },

  disableBiometric(): void {
    window.localStorage.removeItem(STORAGE_KEYS.WEBAUTHN_CREDENTIAL_ID);
  },
};
