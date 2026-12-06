'use client';

import { useEffect, useState } from 'react';
import { collection, documentId, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export interface Person {
  uid: string;
  fullName?: string;
  email?: string;
  phone?: string;
  referralCode?: string;
}

const cache = new Map<string, Person>();

/** Resolves member uids to names/emails, batching 30 per query and caching. */
export function usePeople(uids: (string | undefined | null)[]) {
  const [, force] = useState(0);
  const key = [...new Set(uids.filter((u): u is string => !!u))].sort().join(',');

  useEffect(() => {
    const missing = key ? key.split(',').filter((u) => !cache.has(u)) : [];
    if (!missing.length) return;
    let alive = true;
    (async () => {
      for (let i = 0; i < missing.length; i += 30) {
        const chunk = missing.slice(i, i + 30);
        try {
          const snap = await getDocs(query(collection(db, 'users'), where(documentId(), 'in', chunk)));
          snap.docs.forEach((d) => cache.set(d.id, { uid: d.id, ...(d.data() as any) }));
        } catch { /* ignore — names are a convenience */ }
        chunk.forEach((u) => { if (!cache.has(u)) cache.set(u, { uid: u }); });
      }
      if (alive) force((n) => n + 1);
    })();
    return () => { alive = false; };
  }, [key]);

  return (uid?: string | null): Person | undefined => (uid ? cache.get(uid) : undefined);
}
