/** Mirrors VendorCategory in the Flutter app (lib/models/vendor.dart). */
export const VENDOR_CATEGORIES: { value: string; label: string }[] = [
  { value: 'buildingMaterials', label: 'Building materials' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'appliances', label: 'Appliances' },
  { value: 'fittings', label: 'Fittings' },
  { value: 'electricals', label: 'Electricals' },
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'decor', label: 'Decor' },
  { value: 'tools', label: 'Tools' },
  { value: 'other', label: 'Other' },
];
export const categoryLabel = (v?: string) => VENDOR_CATEGORIES.find((c) => c.value === v)?.label ?? 'Other';

export const PRODUCT_UNITS = ['item', 'piece', 'pack', 'bag', 'carton', 'set', 'pair', 'metre', 'sq. metre', 'litre', 'kg', 'tonne', 'trip', 'bundle', 'roll', 'sheet'];

export interface Vendor {
  id: string;
  name?: string;
  tagline?: string;
  description?: string;
  category?: string;
  location?: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  tags?: string[];
  ownerUid?: string | null;
  status?: 'pending_payment' | 'pending_review' | 'active' | 'rejected' | 'suspended' | string;
  isActive?: boolean;
  isVerified?: boolean;
  isFeatured?: boolean;
  productCount?: number;
  rating?: number;
  reviewCount?: number;
  onboardingFeePaid?: boolean;
  onboardingFeeWaived?: boolean;
  onboardingFeeAmount?: number;
  onboardingPaidAt?: any;
  rejectionReason?: string;
  suspensionReason?: string;
  commissionPercent?: number;
  createdAt?: any;
  approvedAt?: any;
}

export interface VendorPrivate {
  contactName?: string;
  email?: string;
  phone?: string;
  businessAddress?: string;
  cacNumber?: string;
  cacDocUrl?: string;
  idDocUrl?: string;
  bankName?: string;
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
}

export interface VendorWallet {
  id: string;
  balance?: number;
  pending?: number;
  payoutPending?: number;
  paidOut?: number;
  lifetimeSales?: number;
  lifetimeCommission?: number;
  orderCount?: number;
}

export interface Product {
  id: string;
  vendorId?: string;
  vendorName?: string;
  ownerUid?: string;
  name?: string;
  description?: string;
  price?: number;
  originalPrice?: number | null;
  unit?: string;
  stock?: number;
  sku?: string;
  category?: string;
  imageUrls?: string[];
  specifications?: string[];
  tags?: string[];
  isFeatured?: boolean;
  isInStock?: boolean;
  isActive?: boolean;
  moderationStatus?: 'pending' | 'approved' | 'rejected';
  moderationReason?: string;
  hiddenByAdmin?: boolean;
  hiddenByVendorSuspension?: boolean;
  soldCount?: number;
  rating?: number;
  reviewCount?: number;
  createdAt?: any;
  updatedAt?: any;
}

export interface VendorOrder {
  id: string;
  orderId: string;
  vendorId: string;
  vendorName?: string;
  ownerUid?: string;
  buyerUid?: string;
  buyerName?: string;
  buyerPhone?: string;
  buyerEmail?: string;
  deliveryAddress?: string;
  items: { productId?: string; productName?: string; quantity: number; price: number; subtotal: number; imageUrl?: string | null }[];
  itemCount?: number;
  subtotal: number;
  commissionPercent?: number;
  commission?: number;
  net?: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  trackingNumber?: string;
  cancellationReason?: string;
  timeline?: { status: string; at: string; by?: string; note?: string }[];
  createdAt?: any;
  deliveredAt?: any;
}

export interface VendorPayout {
  id: string;
  vendorId: string;
  vendorName?: string;
  ownerUid?: string;
  amount: number;
  bankName?: string;
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
  status: 'pending' | 'processing' | 'paid' | 'rejected';
  paymentReference?: string;
  rejectionReason?: string;
  createdAt?: any;
  paidAt?: any;
}

export const ORDER_FLOW: Record<VendorOrder['status'], VendorOrder['status'][]> = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'delivered', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

/** Nigerian banks with NIP codes (for payout accounts). */
export const NG_BANKS: { name: string; code: string }[] = [
  { name: 'Access Bank', code: '044' }, { name: 'Citibank Nigeria', code: '023' }, { name: 'Ecobank Nigeria', code: '050' },
  { name: 'Fidelity Bank', code: '070' }, { name: 'First Bank of Nigeria', code: '011' }, { name: 'First City Monument Bank', code: '214' },
  { name: 'Globus Bank', code: '00103' }, { name: 'Guaranty Trust Bank', code: '058' }, { name: 'Heritage Bank', code: '030' },
  { name: 'Jaiz Bank', code: '301' }, { name: 'Keystone Bank', code: '082' }, { name: 'Kuda Bank', code: '50211' },
  { name: 'Lotus Bank', code: '303' }, { name: 'Moniepoint MFB', code: '50515' }, { name: 'OPay', code: '999992' },
  { name: 'PalmPay', code: '999991' }, { name: 'Parallex Bank', code: '104' }, { name: 'Polaris Bank', code: '076' },
  { name: 'Providus Bank', code: '101' }, { name: 'Stanbic IBTC Bank', code: '221' }, { name: 'Standard Chartered', code: '068' },
  { name: 'Sterling Bank', code: '232' }, { name: 'SunTrust Bank', code: '100' }, { name: 'Taj Bank', code: '302' },
  { name: 'Titan Trust Bank', code: '102' }, { name: 'Union Bank of Nigeria', code: '032' }, { name: 'United Bank for Africa', code: '033' },
  { name: 'Unity Bank', code: '215' }, { name: 'Wema Bank', code: '035' }, { name: 'Zenith Bank', code: '057' },
];
