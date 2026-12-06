'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { useAuth } from './auth';
import type { Vendor, VendorPrivate, VendorWallet } from './marketplace';

export interface PlatformConfig {
  vendorOnboardingFee: number;
  vendorCommissionPercent: number;
  requireProductApproval: boolean;
  minVendorPayout: number;
  autoApproveVendors: boolean;
  supportEmail?: string;
  supportPhone?: string;
}

const DEFAULT_CONFIG: PlatformConfig = {
  vendorOnboardingFee: 50000,
  vendorCommissionPercent: 5,
  requireProductApproval: false,
  minVendorPayout: 5000,
  autoApproveVendors: false,
};

interface VendorState {
  loading: boolean;
  /** null = signed in but no store yet. */
  vendor: Vendor | null;
  priv: VendorPrivate | null;
  wallet: VendorWallet | null;
  config: PlatformConfig;
  status: 'none' | 'pending_payment' | 'pending_review' | 'active' | 'rejected' | 'suspended';
  commissionPercent: number;
}

const Ctx = createContext<VendorState | null>(null);

export function VendorProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [vendorLoaded, setVendorLoaded] = useState(false);
  const [priv, setPriv] = useState<VendorPrivate | null>(null);
  const [wallet, setWallet] = useState<VendorWallet | null>(null);
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_CONFIG);

  useEffect(() => onSnapshot(doc(db, 'config', 'platform'), (s) => {
    const d = s.data() ?? {};
    setConfig({
      vendorOnboardingFee: typeof d.vendorOnboardingFee === 'number' ? d.vendorOnboardingFee : DEFAULT_CONFIG.vendorOnboardingFee,
      vendorCommissionPercent: typeof d.vendorCommissionPercent === 'number' ? d.vendorCommissionPercent : DEFAULT_CONFIG.vendorCommissionPercent,
      requireProductApproval: d.requireProductApproval === true,
      minVendorPayout: typeof d.minVendorPayout === 'number' ? d.minVendorPayout : DEFAULT_CONFIG.minVendorPayout,
      autoApproveVendors: d.autoApproveVendors === true,
      supportEmail: d.supportEmail,
      supportPhone: d.supportPhone,
    });
  }, () => undefined), []);

  useEffect(() => {
    setVendorLoaded(false);
    if (!user) { setVendor(null); setPriv(null); setWallet(null); setVendorLoaded(true); return; }
    const u1 = onSnapshot(doc(db, 'vendors', user.uid), (s) => {
      setVendor(s.exists() ? ({ id: s.id, ...s.data() } as Vendor) : null);
      setVendorLoaded(true);
    }, () => { setVendor(null); setVendorLoaded(true); });
    const u2 = onSnapshot(doc(db, 'vendor_private', user.uid), (s) => setPriv(s.exists() ? (s.data() as VendorPrivate) : null), () => setPriv(null));
    const u3 = onSnapshot(doc(db, 'vendor_wallets', user.uid), (s) => setWallet(s.exists() ? ({ id: s.id, ...s.data() } as VendorWallet) : null), () => setWallet(null));
    return () => { u1(); u2(); u3(); };
  }, [user]);

  const status = (vendor?.status ?? (vendor ? (vendor.isActive === false ? 'suspended' : 'active') : 'none')) as VendorState['status'];

  return (
    <Ctx.Provider value={{
      loading: !vendorLoaded,
      vendor, priv, wallet, config, status,
      commissionPercent: typeof vendor?.commissionPercent === 'number' ? vendor.commissionPercent : config.vendorCommissionPercent,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useVendor() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useVendor must be used inside VendorProvider');
  return c;
}

/** What still blocks a vendor from paying / going live. */
export function onboardingChecklist(v: Vendor | null, p: VendorPrivate | null) {
  return [
    { key: 'profile', label: 'Store profile', done: !!(v?.name && v?.category && v?.description && v.description.length >= 30 && v?.location) },
    { key: 'kyc', label: 'Business verification', done: !!(p?.cacNumber && p?.businessAddress && p?.phone && p?.idDocUrl) },
    { key: 'bank', label: 'Payout account', done: !!(p?.accountNumber && p?.bankName && p?.accountName) },
    { key: 'fee', label: 'Onboarding fee', done: !!v?.onboardingFeePaid || !!v?.onboardingFeeWaived },
  ];
}
