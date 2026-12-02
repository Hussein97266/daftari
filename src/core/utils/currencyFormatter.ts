const ARABIC_INDIC_ZERO = 0x0660;
const EASTERN_ARABIC_ZERO = 0x06f0;

const amountFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const PRIVACY_MASK = '••••';

export function formatAmount(amount: number, masked = false): string {
  if (masked) return PRIVACY_MASK;
  return amountFormatter.format(Math.abs(amount));
}

export function formatAmountWithSymbol(
  amount: number,
  symbol: string,
  masked = false,
): string {
  if (masked) return `${PRIVACY_MASK} ${symbol}`;
  return `${formatAmount(amount, false)} ${symbol}`;
}

/**
 * Parses numeric amount strings typed with Western digits (0-9) or
 * Arabic-Indic / Eastern Arabic digits (٠-٩, ۰-۹) and Arabic decimal mark (٫).
 * Returns null if the value is empty, invalid, or <= 0.
 */
export function parsePositiveAmountInput(raw: string): number | null {
  if (!raw) return null;

  let normalized = '';
  for (const ch of raw.trim()) {
    const code = ch.charCodeAt(0);
    if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
      normalized += String(code - ARABIC_INDIC_ZERO);
    } else if (code >= EASTERN_ARABIC_ZERO && code <= EASTERN_ARABIC_ZERO + 9) {
      normalized += String(code - EASTERN_ARABIC_ZERO);
    } else if (ch === '٫') {
      normalized += '.';
    } else if (ch === ',' || ch === '٬' || ch === ' ') {
      // Ignore grouping separators / spaces
      continue;
    } else {
      normalized += ch;
    }
  }

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return Math.round(parsed * 100) / 100;
}
