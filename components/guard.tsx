'use client';

import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import type { Permission } from '@/lib/permissions';

/** Renders children only when the staff member holds the permission(s). */
export function Can({ perm, any, children, fallback = null }: {
  perm?: Permission | Permission[];
  any?: Permission[];
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { can, canAny } = useAuth();
  const ok = (perm ? can(perm) : true) && (any ? canAny(any) : true);
  return <>{ok ? children : fallback}</>;
}

export function NoAccess({ perm }: { perm?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-24 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-navy-soft">
        <Lock className="h-6 w-6 text-navy" />
      </div>
      <h2 className="font-serif text-2xl font-semibold">You don&apos;t have access to this page</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Your role doesn&apos;t include {perm ? <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">{perm}</code> : 'this privilege'}.
        Ask a Super Admin to update your role.
      </p>
    </div>
  );
}
