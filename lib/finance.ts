import { humanize } from './format';

/** Labels for platform revenue streams (credits to the _platform wallet). */
export const REVENUE_LABELS: Record<string, string> = {
  registrationFee: 'Membership fees',
  vendorOnboardingFee: 'Vendor onboarding',
  marketplaceCommission: 'Marketplace commission',
  propertySale: 'Property commission',
  referralCommission: 'Referral share',
  mortgageProcessingFee: 'Mortgage processing',
  fee: 'Fees',
  rentToOwnDeposit: 'Rent-to-own',
  rentToOwnInstalment: 'Rent-to-own',
};

export const FLOW_LABELS: Record<string, string> = {
  deposit: 'Wallet funding',
  withdrawal: 'Withdrawals',
  registrationFee: 'Membership fees',
  sponsorCommission: 'Sponsor commissions',
  referralCommission: 'Referral commissions',
  propertyPurchase: 'Property purchases',
  propertySale: 'Property sales',
  iouDisbursement: 'IOU disbursed',
  iouRepayment: 'IOU repaid',
  investmentPurchase: 'Investments',
  investmentReturn: 'Investment returns',
  buildProjectFunding: 'Build funding',
  marketplaceOrder: 'Marketplace orders',
  landAcquisition: 'Land',
  refund: 'Refunds',
  adjustment: 'Manual adjustments',
  rentToOwnDeposit: 'RTO deposits',
  rentToOwnInstalment: 'RTO instalments',
  mortgageProcessingFee: 'Mortgage fees',
};

export const revenueLabel = (k: string) => REVENUE_LABELS[k] ?? humanize(k);
export const flowLabel = (k: string) => FLOW_LABELS[k] ?? humanize(k);

/** Brand-led chart palette (ordered). */
export const CHART = ['#1B3A5C', '#C49A2E', '#4E7FA8', '#8A6A1F', '#7FA38C', '#B4654A', '#6E6A99', '#9AA5B1'];
