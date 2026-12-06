# Felhomes Console — staff dashboard + vendor portal

Next.js 14 (App Router) · Firebase · Tailwind. Two apps in one:

| Path | Who | What |
|---|---|---|
| `/admin/*` | Felhomes staff | Overview, revenue, users, withdrawals (bank CSV), payments, receipts, transactions, vendors, products, orders, vendor payouts, rent-to-own, mortgages, build/land, support, staff & roles, audit log, settings |
| `/vendor/*` | Vendors | Sign-up → pay onboarding fee (Paystack) → review → dashboard, products, orders, earnings & payouts, store settings |

## Roles & privileges
39 permissions, 7 built-in roles (Super admin, Admin, Finance, Operations, Marketplace, Support, Viewer) plus unlimited custom roles (Staff → Roles). Sidebar, pages, buttons, Firestore rules and every Cloud Function check the same permission keys. Every staff action is written to the audit log.

## Deploy
Rules, indexes, storage rules and functions live in the **felhomes** (Flutter) project — the single source of truth. This repo has no rules of its own.

```bash
# 1. backend (from the felhomes project)
cd felhomes/functions && npm ci && npm run build && cd ..
firebase functions:secrets:set PAYSTACK_SECRET_KEY   # if not already set
firebase deploy --only functions,firestore:rules,firestore:indexes,storage
```
When prompted for `WEB_APP_ORIGINS`, enter the console's domain(s), comma-separated, e.g. `https://console.felhomes.com,http://localhost:3000`. Paystack only returns vendors to these origins.

Accept the Storage "cross-service rules" prompt (storage rules read Firestore to check staff permissions).

```bash
# 2. console
cp .env.example .env.local     # optional; defaults point at felhomes
npm ci && npm run build && npm start     # or deploy to Vercel / Firebase Hosting
```

## First-time setup
1. **Bootstrap the first super admin** — create the user in Firebase Auth, then in Firestore create `admins/{uid}`:
   `{ email, name, roleId: "super_admin", status: "active" }`. Sign in at `/login`; permissions sync automatically.
2. Add the rest of your team from **Staff** (they get a password-set link).
3. **Settings → Maintenance → Rebuild analytics** once, to backfill revenue charts from history. After that, triggers keep it live.
4. Settings → Marketplace: onboarding fee, commission %, auto-approve vendors, product approval, minimum payout.
5. Share `https://<console-domain>/vendor/signup` with vendors.

## Vendor money flow
Buyer pays → order is split per vendor → vendor accepts / dispatches / delivers → on delivery, net (minus commission) moves to the vendor's available balance and commission to platform revenue → vendor requests payout → Finance marks it paid (with reference) or rejects (funds return). Cancellations refund the buyer's wallet and restock.

## Known limitations (backend, pre-existing in the mobile app)
- The `wallets` rule still lets signed-in users write; property, rental, rent-to-own and mortgage flows credit wallets from the client. Moving these into Cloud Functions is the next hardening step.
- A rejected vendor's onboarding fee is not refunded automatically (refund it in Paystack and note it on the vendor).
- Vendor earnings release immediately on "delivered"; there is no holding period yet.
