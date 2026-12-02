import { describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatAmountWithSymbol,
  parsePositiveAmountInput,
  PRIVACY_MASK,
} from '../../src/core/utils/currencyFormatter';

describe('currencyFormatter', () => {
  it('formats numbers cleanly and masks amounts when privacy mode is enabled', () => {
    expect(formatAmount(15000)).toBe('15,000');
    expect(formatAmount(-250.5)).toBe('250.5');
    expect(formatAmountWithSymbol(3500, 'ر.ق')).toBe('3,500 ر.ق');
    expect(formatAmount(15000, true)).toBe(PRIVACY_MASK);
    expect(formatAmountWithSymbol(3500, 'ر.ق', true)).toBe(
      `${PRIVACY_MASK} ر.ق`,
    );
  });

  it('parses Western and Arabic-Indic decimal numbers and rejects invalid/non-positive values', () => {
    expect(parsePositiveAmountInput('1500')).toBe(1500);
    expect(parsePositiveAmountInput('1,500.25')).toBe(1500.25);
    expect(parsePositiveAmountInput('٢٥٠٠')).toBe(2500);
    expect(parsePositiveAmountInput('١٢٥٫٥')).toBe(125.5);
    expect(parsePositiveAmountInput('0')).toBeNull();
    expect(parsePositiveAmountInput('-100')).toBeNull();
    expect(parsePositiveAmountInput('abc')).toBeNull();
  });
});
