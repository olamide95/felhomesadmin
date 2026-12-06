'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  collection, doc, documentId, getAggregateFromServer, getCountFromServer, onSnapshot,
  orderBy, query, sum, where, type QueryConstraint,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { lagosDay } from '@/lib/format';

export interface DailyStats {
  id: string;
  day: string;
  revenue?: number;
  revenueByKind?: Record<string, number>;
  inflow?: Record<string, number>;
  outflow?: Record<string, number>;
  newUsers?: number;
  activations?: number;
  txCount?: number;
  paystack?: { count?: number; volume?: number; fees?: number };
  withdrawalsPaid?: { count?: number; amount?: number };
  marketplace?: { orders?: number; gmv?: number };
}

export function dayKeysBetween(from: Date, to: Date): string[] {
  const out: string[] = [];
  const d = new Date(from);
  d.setHours(12, 0, 0, 0);
  const end = new Date(to);
  end.setHours(12, 0, 0, 0);
  while (d <= end) {
    out.push(lagosDay(d));
    d.setDate(d.getDate() + 1);
  }
  return [...new Set(out)];
}

/** Live daily roll-ups between two dates (inclusive), zero-filled. */
export function useDailyStats(from: Date, to: Date, enabled = true) {
  const fromKey = lagosDay(from);
  const toKey = lagosDay(to);
  const [rows, setRows] = useState<DailyStats[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    setLoading(true);
    return onSnapshot(
      query(collection(db, 'stats_daily'), where(documentId(), '>=', fromKey), where(documentId(), '<=', toKey), orderBy(documentId())),
      (snap) => {
        setRows(snap.docs.map((d) => ({ id: d.id, day: d.id, ...d.data() }) as DailyStats));
        setLoading(false);
      },
      (e) => { setError(e.message); setLoading(false); },
    );
  }, [fromKey, toKey, enabled]);

  const series = useMemo(() => {
    const map = new Map(rows.map((r) => [r.day, r]));
    return dayKeysBetween(from, to).map((day) => map.get(day) ?? ({ id: day, day } as DailyStats));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, fromKey, toKey]);

  return { rows, series, loading, error };
}

export function useGlobalStats(enabled = true) {
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(enabled);
  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    return onSnapshot(doc(db, 'stats', 'global'), (s) => { setData(s.data() ?? {}); setLoading(false); }, () => setLoading(false));
  }, [enabled]);
  return { data, loading };
}

/** One-shot server-side count (cheap: billed per 1,000 matches). */
export function useCount(path: string, constraints: QueryConstraint[], key: string, enabled = true) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    getCountFromServer(query(collection(db, path), ...constraints))
      .then((r) => alive && setCount(r.data().count))
      .catch(() => alive && setCount(null));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key, enabled]);
  return count;
}

/** Sum of member wallet balances (what Felhomes owes members). */
export function useWalletLiability(enabled = true) {
  const [value, setValue] = useState<{ total: number; platform: number } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      try {
        const agg = await getAggregateFromServer(collection(db, 'wallets'), { total: sum('balance'), pending: sum('pendingWithdrawals') });
        setValue((v) => ({ total: Number(agg.data().total ?? 0) + Number(agg.data().pending ?? 0), platform: v?.platform ?? 0 }));
      } catch {
        if (alive) setValue(null);
      }
    })();
    const unsub = onSnapshot(doc(db, 'wallets', '_platform'), (s) =>
      alive && setValue((v) => ({ total: v?.total ?? 0, platform: Number(s.data()?.balance ?? 0) })), () => undefined);
    return () => { alive = false; unsub(); };
  }, [enabled]);
  return value;
}

export function sumKinds(m?: Record<string, number>) {
  return Object.values(m ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);
}
