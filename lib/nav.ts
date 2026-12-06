import {
  LayoutDashboard, LineChart, BarChart3, Wallet, ReceiptText, CreditCard, BookOpen,
  Users, MessageSquare, Megaphone, Home, FileText, KeyRound, Landmark, TrendingUp,
  HardHat, Handshake, Map, Store, Package, ShoppingBag, Banknote, ShieldCheck,
  ScrollText, Settings, type LucideIcon,
} from 'lucide-react';
import type { Permission } from './permissions';

export type BadgeKey = 'withdrawals' | 'receipts' | 'vendors' | 'payouts' | 'support' | 'products' | 'orders';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  perm: Permission;
  exact?: boolean;
  badge?: BadgeKey;
  keywords?: string;
}

export const NAV: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.view', exact: true, keywords: 'home overview' },
      { href: '/admin/revenue', label: 'Revenue', icon: LineChart, perm: 'finance.view', keywords: 'income money earnings profit' },
      { href: '/admin/reports', label: 'Reports', icon: BarChart3, perm: 'reports.view', keywords: 'analytics charts' },
    ],
  },
  {
    label: 'Money',
    items: [
      { href: '/admin/withdrawals', label: 'Withdrawals', icon: Wallet, perm: 'withdrawals.view', badge: 'withdrawals', keywords: 'payout bank csv' },
      { href: '/admin/payment-verifications', label: 'Bank receipts', icon: ReceiptText, perm: 'payments.view', badge: 'receipts', keywords: 'transfer verification' },
      { href: '/admin/payments', label: 'Paystack payments', icon: CreditCard, perm: 'payments.view', keywords: 'card online' },
      { href: '/admin/transactions', label: 'Ledger', icon: BookOpen, perm: 'finance.view', keywords: 'transactions wallet history' },
    ],
  },
  {
    label: 'Members',
    items: [
      { href: '/admin/users', label: 'Members', icon: Users, perm: 'users.view', keywords: 'users customers accounts' },
      { href: '/admin/support', label: 'Support inbox', icon: MessageSquare, perm: 'support.view', badge: 'support', keywords: 'chat help tickets' },
      { href: '/admin/notifications', label: 'Broadcasts', icon: Megaphone, perm: 'notifications.send', keywords: 'push notification announce' },
    ],
  },
  {
    label: 'Real estate',
    items: [
      { href: '/admin/properties', label: 'Properties', icon: Home, perm: 'properties.view', keywords: 'listings houses' },
      { href: '/admin/iou', label: 'IOU', icon: FileText, perm: 'iou.view', keywords: 'loan' },
      { href: '/admin/rent-to-own', label: 'Rent-to-own', icon: KeyRound, perm: 'rto.view', keywords: 'rto' },
      { href: '/admin/mortgages', label: 'Mortgages', icon: Landmark, perm: 'mortgages.view', keywords: 'bank lender' },
    ],
  },
  {
    label: 'Investments',
    items: [
      { href: '/admin/investments', label: 'Investments', icon: TrendingUp, perm: 'investments.view' },
      { href: '/admin/build', label: 'Build projects', icon: HardHat, perm: 'investments.view' },
      { href: '/admin/jv', label: 'Joint ventures', icon: Handshake, perm: 'investments.view' },
      { href: '/admin/land', label: 'Land', icon: Map, perm: 'investments.view', keywords: 'plots site' },
    ],
  },
  {
    label: 'Marketplace',
    items: [
      { href: '/admin/vendors', label: 'Vendors', icon: Store, perm: 'vendors.view', badge: 'vendors', keywords: 'sellers merchants onboarding' },
      { href: '/admin/products', label: 'Products', icon: Package, perm: 'vendors.view', badge: 'products', keywords: 'catalog items' },
      { href: '/admin/orders', label: 'Orders', icon: ShoppingBag, perm: 'orders.view', badge: 'orders', keywords: 'sales delivery' },
      { href: '/admin/payouts', label: 'Vendor payouts', icon: Banknote, perm: 'payouts.view', badge: 'payouts', keywords: 'settlement' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { href: '/admin/staff', label: 'Staff & roles', icon: ShieldCheck, perm: 'staff.view', keywords: 'admins privileges permissions team' },
      { href: '/admin/audit', label: 'Audit log', icon: ScrollText, perm: 'audit.view', keywords: 'activity history who' },
      { href: '/admin/settings', label: 'Settings', icon: Settings, perm: 'settings.manage', keywords: 'config fees rules' },
    ],
  },
];

const ALL_ITEMS = NAV.flatMap((g) => g.items);

/** Old route kept as an alias. */
const ALIASES: Record<string, string> = { '/admin/roles': '/admin/staff' };

/** The view permission a route needs — longest matching nav prefix wins. */
export function permForPath(pathname: string): Permission | null {
  const path = ALIASES[pathname] ?? pathname;
  let best: NavItem | null = null;
  for (const it of ALL_ITEMS) {
    const hit = it.exact ? path === it.href : path === it.href || path.startsWith(it.href + '/');
    if (hit && (!best || it.href.length > best.href.length)) best = it;
  }
  return best?.perm ?? null;
}

export function titleForPath(pathname: string): string {
  const it = ALL_ITEMS.filter((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href))).sort((a, b) => b.href.length - a.href.length)[0];
  return it?.label ?? 'Console';
}

export const ALL_NAV_ITEMS = ALL_ITEMS;
