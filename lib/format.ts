import { Timestamp } from 'firebase/firestore';

export type TsLike = Timestamp | { seconds: number } | Date | string | null | undefined;

export function toDate(v: TsLike | unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return v;
  if (v instanceof Timestamp) return v.toDate();
  if (typeof v === 'object' && v && 'seconds' in (v as any)) return new Date((v as any).seconds * 1000);
  if (typeof v === 'string') {
    const d = new Date(v);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

const ngn = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });
const ngn2 = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function naira(v: unknown, precise = false): string {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0;
  return (precise ? ngn2 : ngn).format(n).replace('NGN', '₦');
}

export function compactNaira(v: unknown): string {
  const n = typeof v === 'number' ? v : Number(v) || 0;
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e9) return `${sign}₦${(a / 1e9).toFixed(a >= 1e10 ? 0 : 1)}B`;
  if (a >= 1e6) return `${sign}₦${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M`;
  if (a >= 1e3) return `${sign}₦${(a / 1e3).toFixed(a >= 1e4 ? 0 : 1)}K`;
  return naira(n);
}

export function num(v: unknown): string {
  return new Intl.NumberFormat('en-NG').format(Number(v) || 0);
}

export function date(v: unknown): string {
  const d = toDate(v as TsLike);
  return d ? d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

export function dateTime(v: unknown): string {
  const d = toDate(v as TsLike);
  return d ? d.toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
}

export function ago(v: unknown): string {
  const d = toDate(v as TsLike);
  if (!d) return '—';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)}d ago`;
  return date(d);
}

/** Lagos calendar day key, matching functions/src/settings.ts lagosDay(). */
export function lagosDay(d = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' });
}

export function humanize(s: string | undefined | null): string {
  if (!s) return '—';
  return s
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function pct(part: number, whole: number): string {
  if (!whole) return '0%';
  return `${((part / whole) * 100).toFixed(1)}%`;
}
