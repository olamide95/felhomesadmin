/**
 * Staff permission catalogue. MIRRORED in felhomes/functions/src/permissions.ts —
 * keep both files identical when adding a permission.
 */
export const PERMISSIONS = {
  // Overview & finance
  "dashboard.view": "See the overview dashboard",
  "finance.view": "See revenue, ledger and platform balances",
  "finance.export": "Export financial data (CSV)",
  // Wallet operations
  "withdrawals.view": "See withdrawal requests",
  "withdrawals.process": "Mark withdrawals paid / reject with refund",
  "withdrawals.export": "Export withdrawals for bank upload (CSV)",
  "payments.view": "See Paystack payments and bank receipts",
  "payments.verify": "Approve or reject bank-transfer receipts",
  "wallets.credit": "Put money into member wallets: manual credit, receipt approval, IOU disbursement, referral commissions (Super Admin only)",
  // Members
  "users.view": "See members and their wallets",
  "users.manage": "Edit, suspend or reinstate members",
  // Real estate & lending
  "properties.view": "See property listings",
  "properties.moderate": "Add, edit, approve or reject property listings",
  "iou.view": "See IOU applications",
  "iou.manage": "Approve, reject and disburse IOUs",
  "rto.view": "See rent-to-own applications",
  "rto.manage": "Approve, reject or forfeit rent-to-own",
  "mortgages.view": "See mortgage applications",
  "mortgages.manage": "Advance mortgage stages",
  "investments.view": "See investments, build, JV and land",
  "investments.manage": "Add and manage investments, build projects, land and JV",
  // Marketplace
  "vendors.view": "See vendors and applications",
  "vendors.review": "Approve or reject vendor applications",
  "vendors.manage": "Edit, suspend or reactivate vendors",
  "products.moderate": "Approve, hide or feature products",
  "orders.view": "See marketplace orders",
  "orders.manage": "Cancel and refund marketplace orders",
  "payouts.view": "See vendor payout requests",
  "payouts.process": "Pay or reject vendor payouts",
  // Support & comms
  "support.view": "Read support conversations",
  "support.reply": "Reply to members in support",
  "notifications.send": "Send push broadcasts",
  // Reports
  "reports.view": "See reports & analytics",
  "reports.export": "Export reports (CSV)",
  // Administration
  "staff.view": "See staff accounts",
  "staff.manage": "Invite, edit, suspend staff",
  "roles.manage": "Create and edit roles & privileges",
  "settings.manage": "Change platform settings and business rules",
  "audit.view": "See the audit log",
} as const;

export type Permission = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** Privileges that only the Super Admin role can ever hold. They cannot be given to any other role. */
export const SUPER_ADMIN_ONLY: readonly Permission[] = ["wallets.credit"];
const grantable = ALL_PERMISSIONS.filter((p) => !SUPER_ADMIN_ONLY.includes(p));
const views = grantable.filter((p) => p.endsWith(".view"));
const except = (...ex: Permission[]) => grantable.filter((p) => !ex.includes(p));

export interface RoleDef {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  system: boolean;
  locked?: boolean;
}

export const BUILT_IN_ROLES: Record<string, RoleDef> = {
  super_admin: {
    id: "super_admin",
    name: "Super Admin",
    description: "Full control, including staff, roles and settings.",
    permissions: ALL_PERMISSIONS,
    system: true,
    locked: true,
  },
  admin: {
    id: "admin",
    name: "Administrator",
    description: "Runs day-to-day operations. Cannot manage staff, roles or settings.",
    permissions: except("staff.manage", "roles.manage", "settings.manage"),
    system: true,
  },
  finance: {
    id: "finance",
    name: "Finance",
    description: "Money in and out: withdrawals, receipts, payouts, revenue.",
    permissions: [
      "dashboard.view", "finance.view", "finance.export",
      "withdrawals.view", "withdrawals.process", "withdrawals.export",
      "payments.view", "payments.verify", "payouts.view", "payouts.process",
      "users.view", "vendors.view", "orders.view", "reports.view", "reports.export",
    ],
    system: true,
  },
  operations: {
    id: "operations",
    name: "Operations",
    description: "Listings, lending and investment products.",
    permissions: [
      "dashboard.view", "users.view",
      "properties.view", "properties.moderate",
      "iou.view", "iou.manage", "rto.view", "rto.manage",
      "mortgages.view", "mortgages.manage",
      "investments.view", "investments.manage", "reports.view",
    ],
    system: true,
  },
  marketplace: {
    id: "marketplace",
    name: "Marketplace Manager",
    description: "Vendors, products, orders and payouts.",
    permissions: [
      "dashboard.view", "users.view",
      "vendors.view", "vendors.review", "vendors.manage", "products.moderate",
      "orders.view", "orders.manage", "payouts.view",
      "support.view", "support.reply",
    ],
    system: true,
  },
  support: {
    id: "support",
    name: "Support Agent",
    description: "Helps members; read-only elsewhere.",
    permissions: [
      "dashboard.view", "users.view", "support.view", "support.reply",
      "properties.view", "orders.view", "withdrawals.view", "payments.view",
    ],
    system: true,
  },
  viewer: {
    id: "viewer",
    name: "Viewer",
    description: "Read-only access to everything.",
    permissions: views,
    system: true,
  },
};

/** Old single-field roles from the v2 dashboard. */
export const LEGACY_ROLE_MAP: Record<string, string> = {
  super_admin: "super_admin",
  admin: "admin",
  moderator: "operations",
  viewer: "viewer",
};

export function sanitizePermissions(input: unknown): Permission[] {
  if (!Array.isArray(input)) return [];
  const set = new Set<Permission>();
  for (const p of input) {
    if (typeof p === "string" && p in PERMISSIONS && !SUPER_ADMIN_ONLY.includes(p as Permission)) set.add(p as Permission);
  }
  return [...set];
}

/** Sidebar grouping for the role editor. */
export const PERMISSION_GROUPS: { label: string; prefixes: string[] }[] = [
  { label: "Overview & finance", prefixes: ["dashboard", "finance", "reports"] },
  { label: "Wallet operations", prefixes: ["withdrawals", "payments", "wallets"] },
  { label: "Members & support", prefixes: ["users", "support", "notifications"] },
  { label: "Real estate & lending", prefixes: ["properties", "iou", "rto", "mortgages", "investments"] },
  { label: "Marketplace", prefixes: ["vendors", "products", "orders", "payouts"] },
  { label: "Administration", prefixes: ["staff", "roles", "settings", "audit"] },
];
