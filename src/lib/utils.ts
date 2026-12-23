import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { IpoRecord } from '@/src/types/ipo';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(value: number, options?: { signed?: boolean; decimals?: number }): string {
  const decimals = options?.decimals ?? 0;
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  const sign = value < 0 ? '-' : options?.signed && value > 0 ? '+' : '';
  return `${sign}₹${formatted}`;
}

export function formatPercent(value: number, options?: { signed?: boolean; decimals?: number }): string {
  const decimals = options?.decimals ?? 1;
  const abs = Math.abs(value).toFixed(decimals);
  const sign = value < 0 ? '-' : options?.signed && value > 0 ? '+' : '';
  return `${sign}${abs}%`;
}

export function formatCrore(value: number): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  }).format(value);
  return `₹${formatted} Cr`;
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatFullDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00`);
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getGmpPercent(ipo: Pick<IpoRecord, 'gmp' | 'priceBandHigh'>): number | null {
  if (ipo.gmp === null || ipo.priceBandHigh <= 0) return null;
  return (ipo.gmp / ipo.priceBandHigh) * 100;
}

export function getEstListingPrice(ipo: Pick<IpoRecord, 'gmp' | 'priceBandHigh'>): number | null {
  if (ipo.gmp === null) return null;
  return ipo.priceBandHigh + ipo.gmp;
}

export function getEstRetailProfit(ipo: Pick<IpoRecord, 'gmp' | 'lotSize'>): number | null {
  if (ipo.gmp === null) return null;
  return ipo.gmp * ipo.lotSize;
}

export function getMinRetailInvestment(ipo: Pick<IpoRecord, 'priceBandHigh' | 'lotSize'>): number {
  return ipo.priceBandHigh * ipo.lotSize;
}

export function getActualListingGain(ipo: IpoRecord): { gainInr: number; gainPercent: number } | null {
  if (ipo.actualListingPrice === undefined) return null;
  const gainInr = ipo.actualListingPrice - ipo.priceBandHigh;
  const gainPercent = (gainInr / ipo.priceBandHigh) * 100;
  return { gainInr, gainPercent };
}

export function getSentimentTone(value: number | null): 'positive' | 'negative' | 'neutral' {
  if (value === null || value === 0) return 'neutral';
  return value > 0 ? 'positive' : 'negative';
}

export function isSmeSegment(segment: IpoRecord['segment']): boolean {
  return segment === 'BSE SME' || segment === 'NSE Emerge';
}
