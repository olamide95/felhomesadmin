'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut,
  sendPasswordResetEmail, type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { BUILT_IN_ROLES, LEGACY_ROLE_MAP, ALL_PERMISSIONS, sanitizePermissions, type Permission } from './permissions';
import { callFn } from './functions';

/** @deprecated kept for older pages — use roleId. */
export type AdminRole = string;

export interface AdminUser {
  uid: string;
  email: string;
  displayName?: string;
  role: string;
  roleId: string;
  roleName: string;
  status: 'active' | 'suspended';
}

/** @deprecated Legacy flag set. New code should call `can('…')`. */
export interface Permissions {
  canApproveProperties: boolean;
  canApproveWithdrawals: boolean;
  canApproveIou: boolean;
  canApproveRto: boolean;
  canAdvanceMortgage: boolean;
  canApprovePayments: boolean;
  canReplySupport: boolean;
  canManageUsers: boolean;
  canSuspendUsers: boolean;
  canViewFinancials: boolean;
  canExportReports: boolean;
  canManageRoles: boolean;
  canManageSettings: boolean;
  canManageVendors: boolean;
  canManageInvestments: boolean;
  canViewAll: boolean;
}

function legacyFlags(has: (p: Permission) => boolean): Permissions {
  return {
    canApproveProperties: has('properties.moderate'),
    canApproveWithdrawals: has('withdrawals.process'),
    canApproveIou: has('iou.manage'),
    canApproveRto: has('rto.manage'),
    canAdvanceMortgage: has('mortgages.manage'),
    canApprovePayments: has('payments.verify'),
    canReplySupport: has('support.reply'),
    canManageUsers: has('users.manage'),
    canSuspendUsers: has('users.manage'),
    canViewFinancials: has('finance.view'),
    canExportReports: has('reports.export'),
    canManageRoles: has('roles.manage'),
    canManageSettings: has('settings.manage'),
    canManageVendors: has('vendors.manage'),
    canManageInvestments: has('investments.manage'),
    canViewAll: has('dashboard.view'),
  };
}

type StaffState = 'loading' | 'none' | 'active' | 'suspended';

type AuthState = {
  user: User | null;
  loading: boolean;
  staffState: StaffState;
  adminUser: AdminUser | null;
  /** @deprecated */ role: string | null;
  /** @deprecated */ permissions: Permissions | null;
  isAdmin: boolean;
  permissionSet: Set<Permission>;
  can: (p: Permission | Permission[]) => boolean;
  canAny: (ps: Permission[]) => boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffDoc, setStaffDoc] = useState<Record<string, any> | null>(null);
  const [staffState, setStaffState] = useState<StaffState>('loading');
  const [roleOverride, setRoleOverride] = useState<{ name?: string; permissions: Permission[] } | null>(null);
  const synced = useRef<string | null>(null);

  useEffect(() => onAuthStateChanged(auth, (u) => {
    setUser(u);
    setAuthReady(true);
    if (!u) {
      setStaffDoc(null);
      setStaffState('none');
    } else {
      setStaffState('loading');
    }
  }), []);

  // Live staff record — role or suspension changes apply without reload.
  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, 'admins', user.uid),
      (snap) => {
        if (!snap.exists()) {
          setStaffDoc(null);
          setStaffState('none');
          return;
        }
        const d = snap.data();
        setStaffDoc(d);
        setStaffState((d.status ?? 'active') === 'active' ? 'active' : 'suspended');
        // One-time back-fill for records created before granular roles.
        if (synced.current !== user.uid && (!d.roleId || !Array.isArray(d.permissions))) {
          synced.current = user.uid;
          callFn('adminSyncMe', {}).catch(() => undefined);
        }
      },
      () => {
        setStaffDoc(null);
        setStaffState('none');
      },
    );
  }, [user]);

  const roleId: string | null = staffDoc
    ? (staffDoc.roleId ?? LEGACY_ROLE_MAP[String(staffDoc.role ?? '')] ?? 'viewer')
    : null;

  // Custom roles / overrides of built-in roles live in admin_roles.
  useEffect(() => {
    if (!roleId || roleId === 'super_admin' || staffState !== 'active') {
      setRoleOverride(null);
      return;
    }
    return onSnapshot(
      doc(db, 'admin_roles', roleId),
      (snap) => setRoleOverride(snap.exists()
        ? { name: snap.data().name, permissions: sanitizePermissions(snap.data().permissions) }
        : null),
      () => setRoleOverride(null),
    );
  }, [roleId, staffState]);

  const permissionSet = useMemo(() => {
    if (!roleId || staffState !== 'active') return new Set<Permission>();
    if (roleId === 'super_admin') return new Set<Permission>(ALL_PERMISSIONS);
    const list = roleOverride?.permissions ?? BUILT_IN_ROLES[roleId]?.permissions ?? [];
    return new Set<Permission>(list);
  }, [roleId, roleOverride, staffState]);

  const can = useCallback(
    (p: Permission | Permission[]) => (Array.isArray(p) ? p.every((x) => permissionSet.has(x)) : permissionSet.has(p)),
    [permissionSet],
  );
  const canAny = useCallback((ps: Permission[]) => ps.some((x) => permissionSet.has(x)), [permissionSet]);

  const adminUser: AdminUser | null = staffDoc && user && roleId
    ? {
      uid: user.uid,
      email: user.email ?? staffDoc.email ?? '',
      displayName: staffDoc.displayName ?? user.displayName ?? undefined,
      role: roleId,
      roleId,
      roleName: roleOverride?.name ?? BUILT_IN_ROLES[roleId]?.name ?? roleId,
      status: (staffDoc.status ?? 'active') as 'active' | 'suspended',
    }
    : null;

  const loading = !authReady || (!!user && staffState === 'loading');

  const value: AuthState = {
    user,
    loading,
    staffState,
    adminUser: staffState === 'active' ? adminUser : null,
    role: staffState === 'active' ? roleId : null,
    permissions: staffState === 'active' ? legacyFlags((p) => permissionSet.has(p)) : null,
    isAdmin: staffState === 'active',
    permissionSet,
    can,
    canAny,
    signIn: async (e, p) => {
      await signInWithEmailAndPassword(auth, e.trim(), p);
    },
    signOut: () => fbSignOut(auth),
    resetPassword: (e) => sendPasswordResetEmail(auth, e.trim()),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function friendlyAuthError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Email or password is incorrect.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes or reset your password.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact an administrator.';
    case 'auth/network-request-failed':
      return 'Network problem. Check your connection and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Sign in instead.';
    case 'auth/weak-password':
      return 'Choose a stronger password (at least 8 characters).';
    default:
      return (e as Error)?.message ?? 'Something went wrong.';
  }
}
