'use client';

import Link from 'next/link';
import { serverTimestamp } from 'firebase/firestore';
import { Archive, CheckCircle2, Home, RotateCcw, Tag, Trash2, XCircle } from 'lucide-react';
import { ListingManager, PLATFORM_UID, type ListingConfig } from '@/components/listings/listing-manager';
import { naira, date } from '@/lib/format';

const CATEGORY: Record<string, string> = { sales: 'For sale', lease: 'Lease', rentals: 'Rental', management: 'Management', rentToOwn: 'Rent-to-own' };
const soldish = (r: any) => r.status === 'sold' || ['sold', 'sold_rto'].includes(r.availability);

const config: ListingConfig = {
  collection: 'properties',
  title: 'Properties',
  description: 'Publish Felhomes listings and review the ones members submit.',
  icon: Home,
  noun: 'Property',
  managePerm: 'properties.moderate',
  uploadFolder: 'admin_uploads/properties',
  fields: [
    { key: 'imageUrls', label: 'Photos', type: 'images', required: true, hint: 'The first photo is the cover in the app.' },
    { key: 'title', label: 'Title', type: 'text', required: true, placeholder: 'e.g. 4-bedroom terrace duplex' },
    { key: 'category', label: 'Listing type', type: 'select', required: true, options: Object.entries(CATEGORY).map(([value, label]) => ({ value, label })) },
    { key: 'location', label: 'Location', type: 'text', required: true, placeholder: 'e.g. Lekki Phase 1, Lagos' },
    { key: 'price', label: 'Price', type: 'money', required: true, min: 1 },
    { key: 'annualRent', label: 'Annual rent', type: 'money', showIf: (v) => v.category === 'rentals' },
    { key: 'rentalDurationMonths', label: 'Rental duration (months)', type: 'int', showIf: (v) => v.category === 'rentals' },
    { key: 'leaseDurationLabel', label: 'Lease duration', type: 'text', placeholder: 'e.g. 99 years', showIf: (v) => v.category === 'lease' },
    { key: 'bedrooms', label: 'Bedrooms', type: 'int' },
    { key: 'bathrooms', label: 'Bathrooms', type: 'int' },
    { key: 'sizeSqm', label: 'Size (sqm)', type: 'number' },
    { key: 'features', label: 'Features', type: 'tags', placeholder: 'e.g. Swimming pool — press Enter' },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
  ],
  tabs: [
    { value: 'pending', label: 'Awaiting review', filter: (r) => r.status === 'pending' },
    { value: 'live', label: 'Live', filter: (r) => r.status === 'approved' && !soldish(r) },
    { value: 'felhomes', label: 'Felhomes listings', filter: (r) => r.ownerUid === PLATFORM_UID },
    { value: 'sold', label: 'Sold', filter: soldish },
    { value: 'rejected', label: 'Rejected', filter: (r) => r.status === 'rejected' },
    { value: 'archived', label: 'Archived', filter: (r) => r.status === 'archived' },
    { value: 'all', label: 'All', filter: () => true },
  ],
  defaultTab: 'pending',
  subtitle: (r) => `${CATEGORY[r.category] ?? 'For sale'} · ${r.location ?? '—'}`,
  status: (r) => (r.status === 'approved' && r.availability && r.availability !== 'available' ? r.availability : r.status ?? 'pending'),
  columns: [
    { key: 'price', header: 'Price', align: 'right', sortValue: (r) => r.price ?? 0, cell: (r) => <span className="font-semibold tabular">{naira(r.price)}</span> },
    {
      key: 'by', header: 'Listed by', hideBelow: 'md', sortValue: (r) => (r.ownerUid === PLATFORM_UID ? 'a' : 'b'),
      cell: (r) => r.ownerUid === PLATFORM_UID
        ? <span className="text-sm font-semibold text-navy">Felhomes</span>
        : <Link href={`/admin/users/${r.ownerUid}`} onClick={(e) => e.stopPropagation()} className="text-sm text-primary hover:underline">Member</Link>,
    },
    { key: 'date', header: 'Added', hideBelow: 'lg', sortValue: (r) => r.createdAt?.seconds ?? 0, cell: (r) => <span className="text-xs text-muted-foreground">{date(r.createdAt)}</span> },
  ],
  onCreate: (uid) => ({ ownerUid: PLATFORM_UID, listedBy: uid, status: 'approved', approvedAt: serverTimestamp(), availability: 'available' }),
  actions: [
    { label: 'Approve', icon: CheckCircle2, primary: true, show: (r) => r.status === 'pending', done: 'Listing approved — now live in the app',
      patch: (r) => ({ status: 'approved', approvedAt: serverTimestamp(), rejectionReason: null, availability: r.availability ?? 'available' }) },
    { label: 'Reject', icon: XCircle, destructive: true, show: (r) => r.status === 'pending', reason: 'Reason (shown to the member)', done: 'Listing rejected',
      confirm: { title: (r) => `Reject “${r.title}”?`, description: 'The member sees the reason and can edit and resubmit.', label: 'Reject' },
      patch: (_r, why) => ({ status: 'rejected', rejectionReason: why }) },
    { label: 'Mark as sold', icon: Tag, show: (r) => r.status === 'approved' && !soldish(r), done: 'Marked as sold',
      confirm: { title: (r) => `Mark “${r.title}” as sold?`, description: 'It stops showing as available in the app.', label: 'Mark sold' },
      patch: () => ({ status: 'sold', availability: 'sold', soldAt: serverTimestamp() }) },
    { label: 'Archive', icon: Archive, show: (r) => r.status === 'approved' && !soldish(r), done: 'Archived — hidden from the app',
      confirm: { title: (r) => `Archive “${r.title}”?`, description: 'It is hidden from the app. You can restore it any time.', label: 'Archive' },
      patch: () => ({ status: 'archived' }) },
    { label: 'Restore to live', icon: RotateCcw, show: (r) => r.status === 'archived' || r.status === 'rejected', done: 'Listing is live again',
      patch: (r) => ({ status: 'approved', rejectionReason: null, availability: r.availability ?? 'available' }) },
    { label: 'Delete', icon: Trash2, destructive: true, remove: true, show: (r) => r.ownerUid === PLATFORM_UID && !soldish(r), done: 'Listing deleted',
      confirm: { title: (r) => `Delete “${r.title}”?`, description: 'This removes it permanently. Archive it instead if you may list it again.', label: 'Delete' } },
  ],
  search: (r) => `${r.title} ${r.location} ${CATEGORY[r.category] ?? ''}`,
};

export default function PropertiesPage() {
  return <ListingManager config={config} />;
}
