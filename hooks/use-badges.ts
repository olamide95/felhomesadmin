'use client';

import { useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where, type QueryConstraint } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import type { BadgeKey } from '@/lib/nav';
import type { Permission } from '@/lib/permissions';

const SOURCES: Record<BadgeKey, { col: string; where: QueryConstraint[]; perm: Permission }> = {
  withdrawals: { col: 'withdrawal_requests', where: [where('status', '==', 'pending')], perm: 'withdrawals.view' },
  receipts: { col: 'payment_verifications', where: [where('status', '==', 'pending')], perm: 'payments.view' },
  vendors: { col: 'vendors', where: [where('status', '==', 'pending_review')], perm: 'vendors.view' },
  payouts: { col: 'vendor_payouts', where: [where('status', '==', 'pending')], perm: 'payouts.view' },
  products: { col: 'products', where: [where('moderationStatus', '==', 'pending')], perm: 'vendors.view' },
  orders: { col: 'vendor_orders', where: [where('status', '==', 'pending')], perm: 'orders.view' },
  support: { col: 'support_threads', where: [where('adminUnreadCount', '>', 0)], perm: 'support.view' },
};

/** Live counts for pending queues (capped at 99) the staff member can see. */
export function useBadges(): Partial<Record<BadgeKey, number>> {
  const { can, isAdmin } = useAuth();
  const [counts, setCounts] = useState<Partial<Record<BadgeKey, number>>>({});
  const allowedKey = (Object.keys(SOURCES) as BadgeKey[]).filter((k) => can(SOURCES[k].perm)).join(',');

  useEffect(() => {
    if (!isAdmin) return;
    const keys = allowedKey ? (allowedKey.split(',') as BadgeKey[]) : [];
    const unsubs = keys.map((k) =>
      onSnapshot(
        query(collection(db, SOURCES[k].col), ...SOURCES[k].where, limit(99)),
        (snap) => setCounts((c) => ({ ...c, [k]: snap.size })),
        () => setCounts((c) => ({ ...c, [k]: 0 })),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [allowedKey, isAdmin]);

  return counts;
}
