import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppUrl,
  normalizeDigits,
  normalizeYemeniPhone,
} from '../../src/core/utils/yemeniPhoneNormalizer';

describe('YemeniPhoneNormalizer', () => {
  it('converts Arabic-Indic digits to Western ASCII', () => {
    expect(normalizeDigits('٧٧١٢٣٤٥٦٧')).toBe('771234567');
  });

  it('prepends 967 to 9-digit mobile numbers starting with 7', () => {
    expect(normalizeYemeniPhone('771234567')).toBe('967771234567');
    expect(normalizeYemeniPhone('73-456-7890')).toBe('967734567890');
    expect(normalizeYemeniPhone('٧١٢ ٣٤٥ ٦٧٨')).toBe('967712345678');
  });

  it('strips leading 0 and prepends 967 for 10-digit 07 numbers', () => {
    expect(normalizeYemeniPhone('0771234567')).toBe('967771234567');
    expect(normalizeYemeniPhone('070 123 4567')).toBe('967701234567');
  });

  it('handles already prefixed +967, 00967, and 96707 typos cleanly', () => {
    expect(normalizeYemeniPhone('+967 771 234 567')).toBe('967771234567');
    expect(normalizeYemeniPhone('00967771234567')).toBe('967771234567');
    expect(normalizeYemeniPhone('+9670771234567')).toBe('967771234567');
  });

  it('returns null for empty or invalid numbers and builds encoded wa.me URLs', () => {
    expect(normalizeYemeniPhone('')).toBeNull();
    expect(normalizeYemeniPhone('123')).toBeNull();
    expect(buildWhatsAppUrl('771234567', 'مرحباً بك')).toBe(
      'https://wa.me/967771234567?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%20%D8%A8%D9%83',
    );
  });
});
