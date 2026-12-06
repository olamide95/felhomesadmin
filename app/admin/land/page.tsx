'use client';

import { serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, EyeOff, Map, RotateCcw, Tag, Trash2 } from 'lucide-react';
import { ListingManager, PLATFORM_UID, type ListingConfig } from '@/components/listings/listing-manager';
import { naira, date } from '@/lib/format';

const size = (r: any) => r.sizeSqm ?? r.sizeSquareMeters;

const config: ListingConfig = {
  collection: 'lands',
  title: 'Site & services land',
  description: 'Plots members can buy outright from their wallet in the app.',
  icon: Map,
  noun: 'Land plot',
  managePerm: 'investments.manage',
  uploadFolder: 'admin_uploads/lands',
  fields: [
    { key: 'imageUrls', label: 'Photos', type: 'images', required: true },
    { key: 'title', label: 'Title', type: 'text', required: true, placeholder: 'e.g. 600sqm plot, Abijo GRA' },
    { key: 'location', label: 'Location', type: 'text', required: true },
    { key: 'sizeSqm', label: 'Size (sqm)', type: 'number', required: true, min: 1 },
    { key: 'price', label: 'Price', type: 'money', required: true, min: 1 },
    { key: 'description', label: 'Description', type: 'textarea', required: true, placeholder: 'Title documents, access road, services…' },
  ],
  tabs: [
    { value: 'available', label: 'Available', filter: (r) => r.status === 'available' },
    { value: 'pending', label: 'Not published', filter: (r) => ['pending', 'approved', 'unlisted'].includes(r.status) },
    { value: 'sold', label: 'Sold', filter: (r) => r.status === 'sold' },
    { value: 'all', label: 'All', filter: () => true },
  ],
  defaultTab: 'available',
  subtitle: (r) => `${r.location ?? '—'}${size(r) ? ` · ${size(r)} sqm` : ''}`,
  status: (r) => (r.status === 'approved' ? 'pending' : r.status ?? 'pending'),
  columns: [
    { key: 'price', header: 'Price', align: 'right', sortValue: (r) => r.price ?? 0, cell: (r) => <span className="font-semibold tabular">{naira(r.price)}</span> },
    { key: 'date', header: 'Added', hideBelow: 'lg', sortValue: (r) => r.createdAt?.seconds ?? 0, cell: (r) => <span className="text-xs text-muted-foreground">{date(r.createdAt)}</span> },
  ],
  onCreate: () => ({ status: 'available', ownerUid: PLATFORM_UID }),
  editable: (r) => r.status !== 'sold',
  actions: [
    { label: 'Publish', icon: CheckCircle2, primary: true, show: (r) => ['pending', 'approved', 'unlisted'].includes(r.status), done: 'Published — now available in the app',
      patch: () => ({ status: 'available', approvedAt: serverTimestamp() }) },
    { label: 'Unpublish', icon: EyeOff, show: (r) => r.status === 'available', done: 'Hidden from the app', patch: () => ({ status: 'unlisted' }) },
    { label: 'Mark as sold (offline)', icon: Tag, show: (r) => r.status === 'available', done: 'Marked sold',
      confirm: { title: (r) => `Mark “${r.title}” as sold?`, description: 'Use this for sales made outside the app.', label: 'Mark sold' },
      patch: () => ({ status: 'sold', soldOffline: true, acquiredAt: serverTimestamp() }) },
    { label: 'Relist', icon: RotateCcw, show: (r) => r.status === 'sold' && r.soldOffline && !r.acquiredBy, done: 'Available again', patch: () => ({ status: 'available', soldOffline: false }) },
    { label: 'Delete', icon: Trash2, destructive: true, remove: true, show: (r) => !r.acquiredBy, done: 'Plot deleted',
      confirm: { title: (r) => `Delete “${r.title}”?`, description: 'This removes it permanently.', label: 'Delete' } },
  ],
  search: (r) => `${r.title} ${r.location}`,
};

export default function LandPage() {
  return <ListingManager config={config} />;
}
