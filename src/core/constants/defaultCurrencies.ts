import type { Currency } from '../../features/currencies/types';

export const DEFAULT_CURRENCIES: Currency[] = [
  { id: 1, name: 'ريال قديم', symbol: 'ر.ق', isActive: true },
  { id: 2, name: 'ريال جديد', symbol: 'ر.ج', isActive: true },
  { id: 3, name: 'ريال سعودي', symbol: 'ر.س', isActive: true },
  { id: 4, name: 'دولار أمريكي', symbol: '$', isActive: true },
];
