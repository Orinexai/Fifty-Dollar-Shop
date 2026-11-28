import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(value: number | string | undefined | null, symbol = '$'): string {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value || 0);
  if (!Number.isFinite(num)) {
    return `${symbol}0.00`;
  }
  return `${symbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function stripHtml(html: string | undefined | null): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function safeUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function computeDiscountPercent(regularPrice?: string | number, salePrice?: string | number): number {
  const reg = Number(regularPrice || 0);
  const sale = Number(salePrice || 0);
  if (!Number.isFinite(reg) || !Number.isFinite(sale) || reg <= 0 || sale <= 0 || sale >= reg) {
    return 0;
  }
  return Math.round(((reg - sale) / reg) * 100);
}
