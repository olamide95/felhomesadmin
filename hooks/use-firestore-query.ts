'use client';

import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, query, type QueryConstraint } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export type WithId<T> = T & { id: string };

/**
 * Live collection query. `deps` controls re-subscription (constraints are
 * rebuilt each render, so they can't be the dependency themselves).
 * Pass `enabled: false` to skip (e.g. when the user lacks permission).
 */
export function useFirestoreQuery<T extends { id: string }>(
  path: string,
  constraints: QueryConstraint[] = [],
  deps: unknown[] = [],
  enabled = true,
) {
  const [docs, setDocs] = useState<T[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const unsub = onSnapshot(
      query(collection(db, path), ...constraints),
      (snap) => {
        setDocs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T));
        setLoading(false);
      },
      (err) => {
        setError(err.code === 'failed-precondition'
          ? 'This view needs a Firestore index. Deploy firestore.indexes.json, then refresh.'
          : err.code === 'permission-denied'
            ? 'Your role cannot read this data.'
            : err.message);
        setLoading(false);
      },
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, enabled, ...deps]);

  return { docs, loading, error };
}

export function useFirestoreDoc<T>(path: string | null) {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState<string | null>(null);
  const [exists, setExists] = useState(false);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      doc(db, path),
      (snap) => {
        setExists(snap.exists());
        setData(snap.exists() ? ({ id: snap.id, ...snap.data() } as WithId<T>) : null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
  }, [path]);

  return { data, loading, error, exists };
}
