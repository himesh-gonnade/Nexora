export type SalaryFrequency = 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function getCurrencySymbol(currency?: string): string {
  const code = (currency || 'INR').toUpperCase();
  return CURRENCY_SYMBOLS[code] || '₹';
}

export function formatCurrencyAmount(amount: number, currency = 'INR'): string {
  const code = (currency || 'INR').toUpperCase();
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  const symbol = getCurrencySymbol(code);
  return `${symbol}${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount)}`;
}

const FREQUENCY_LABEL: Record<SalaryFrequency, string> = {
  HOURLY: '/ hour',
  DAILY: '/ day',
  MONTHLY: '/ month',
  YEARLY: '/ year',
};

export function formatSalaryRangeDisplay(params: {
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryCurrency?: string | null;
  salaryFrequency?: SalaryFrequency | null;
  salaryRange?: string | null;
}): string {
  const { salaryMin, salaryMax, salaryCurrency, salaryFrequency, salaryRange } = params;
  if (salaryMin != null || salaryMax != null) {
    const code = (salaryCurrency || 'INR').toUpperCase();
    const freq = salaryFrequency || 'YEARLY';
    const suffix = FREQUENCY_LABEL[freq] || '/ year';
    if (salaryMin != null && salaryMax != null && salaryMin !== salaryMax) {
      return `${formatCurrencyAmount(salaryMin, code)} – ${formatCurrencyAmount(salaryMax, code)} ${suffix}`;
    }
    const single = salaryMin ?? salaryMax ?? 0;
    return `${formatCurrencyAmount(single, code)} ${suffix}`;
  }
  return salaryRange || 'Not specified';
}

export function isRichTextEmpty(html?: string | null): boolean {
  if (!html) return true;
  const text = html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  return text.length === 0;
}
