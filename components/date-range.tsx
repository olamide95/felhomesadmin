'use client';

import { CalendarDays } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';

export type RangeKey = '7d' | '30d' | '90d' | 'mtd' | 'lastMonth' | 'ytd' | '12m' | 'custom';

export interface Range { key: RangeKey; from: Date; to: Date; label: string }

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

export function rangeFor(key: RangeKey, custom?: { from: string; to: string }): Range {
  const now = new Date();
  const today = startOfDay(now);
  const back = (n: number) => { const d = new Date(today); d.setDate(d.getDate() - (n - 1)); return d; };
  switch (key) {
    case '7d': return { key, from: back(7), to: now, label: 'Last 7 days' };
    case '30d': return { key, from: back(30), to: now, label: 'Last 30 days' };
    case '90d': return { key, from: back(90), to: now, label: 'Last 90 days' };
    case 'mtd': return { key, from: new Date(now.getFullYear(), now.getMonth(), 1), to: now, label: 'This month' };
    case 'lastMonth': return { key, from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 0), label: 'Last month' };
    case 'ytd': return { key, from: new Date(now.getFullYear(), 0, 1), to: now, label: 'This year' };
    case '12m': return { key, from: back(365), to: now, label: 'Last 12 months' };
    case 'custom': {
      const f = custom?.from ? new Date(custom.from + 'T00:00:00') : back(30);
      const t = custom?.to ? new Date(custom.to + 'T23:59:59') : now;
      return { key, from: f, to: t > now ? now : t, label: 'Custom range' };
    }
  }
}

/** Same-length window immediately before `r`, for comparisons. */
export function previousRange(r: Range): Range {
  const len = r.to.getTime() - r.from.getTime();
  const to = new Date(r.from.getTime() - 86400000);
  return { key: r.key, from: new Date(to.getTime() - len), to, label: 'Previous period' };
}

const iso = (d: Date) => d.toLocaleDateString('en-CA');

export function DateRangePicker({ value, onChange, custom, onCustom }: {
  value: RangeKey;
  onChange: (k: RangeKey) => void;
  custom: { from: string; to: string };
  onCustom: (c: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={value} onValueChange={(v) => onChange(v as RangeKey)}>
        <SelectTrigger className="h-10 w-[170px]"><CalendarDays className="h-4 w-4 text-muted-foreground" /><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="7d">Last 7 days</SelectItem>
          <SelectItem value="30d">Last 30 days</SelectItem>
          <SelectItem value="90d">Last 90 days</SelectItem>
          <SelectItem value="mtd">This month</SelectItem>
          <SelectItem value="lastMonth">Last month</SelectItem>
          <SelectItem value="ytd">This year</SelectItem>
          <SelectItem value="12m">Last 12 months</SelectItem>
          <SelectItem value="custom">Custom…</SelectItem>
        </SelectContent>
      </Select>
      {value === 'custom' && (
        <>
          <Input type="date" className="h-10 w-[150px]" max={iso(new Date())} value={custom.from} onChange={(e) => onCustom({ ...custom, from: e.target.value })} aria-label="From" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" className="h-10 w-[150px]" max={iso(new Date())} value={custom.to} onChange={(e) => onCustom({ ...custom, to: e.target.value })} aria-label="To" />
        </>
      )}
    </div>
  );
}
