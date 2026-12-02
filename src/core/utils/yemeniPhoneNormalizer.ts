const ARABIC_INDIC_ZERO = 0x0660;
const EASTERN_ARABIC_ZERO = 0x06f0;

/**
 * Converts Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits to Western ASCII (0-9).
 */
export function normalizeDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    const code = ch.charCodeAt(0);
    if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
      out += String(code - ARABIC_INDIC_ZERO);
    } else if (code >= EASTERN_ARABIC_ZERO && code <= EASTERN_ARABIC_ZERO + 9) {
      out += String(code - EASTERN_ARABIC_ZERO);
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Normalizes Yemeni mobile phone numbers to international WhatsApp format (`9677XXXXXXXX`).
 *
 * Rules:
 * - Converts Arabic-Indic digits and strips whitespace, dashes, parentheses, `+`, and leading `00`.
 * - 9 digits starting with `7` (e.g. `771234567`) -> `967771234567`.
 * - 10 digits starting with `07` (e.g. `0771234567`) -> `967771234567`.
 * - Handles common `96707XXXXXXXX` typo -> `9677XXXXXXXX`.
 * - Preserves valid `9677XXXXXXXX` (12 digits).
 * - Returns `null` if empty or not a valid phone digits string.
 */
export function normalizeYemeniPhone(raw?: string | null): string | null {
  if (!raw) return null;

  let cleaned = normalizeDigits(raw).replace(/[\s\-().+]/g, '');
  cleaned = cleaned.replace(/\D/g, '');

  if (!cleaned) return null;

  if (cleaned.startsWith('00')) {
    cleaned = cleaned.slice(2);
  }

  if (cleaned.length === 9 && cleaned.startsWith('7')) {
    return `967${cleaned}`;
  }

  if (cleaned.length === 10 && cleaned.startsWith('07')) {
    return `967${cleaned.slice(1)}`;
  }

  if (cleaned.length === 13 && cleaned.startsWith('96707')) {
    return `967${cleaned.slice(4)}`;
  }

  if (cleaned.length === 12 && cleaned.startsWith('9677')) {
    return cleaned;
  }

  // Fallback for landline or international numbers that still have >= 7 digits
  return cleaned.length >= 7 ? cleaned : null;
}

export function buildWhatsAppUrl(
  rawPhone: string | undefined | null,
  message: string,
): string | null {
  const normalized = normalizeYemeniPhone(rawPhone);
  if (!normalized) return null;

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
