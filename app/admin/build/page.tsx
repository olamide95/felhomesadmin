'use client';

import Link from 'next/link';
import { serverTimestamp } from 'firebase/firestore';
import { CheckCircle2, HardHat, Lock, Trash2, XCircle } from 'lucide-react';
import { ListingManager, PLATFORM_UID, type ListingConfig } from '@/components/listings/listing-manager';
import { naira, date } from '@/lib/format';

const STAGES = ['Land Acquired', 'Foundation', 'Walls Up', 'Roofing', 'Finishing', 'Almost Complete'];
const pct = (r: any) => (r.targetAmount ? Math.min(100, Math.round(((r.raisedAmount ?? 0) / r.targetAmount) * 100)) : 0);
const live = (r: any) => ['fundraising', 'approved', 'active'].includes(r.status);

const config: ListingConfig = {
  collection: 'build_projects',
  title: 'Build projects',
  description: '“Build with me” projects members can fund from the app.',
  icon: HardHat,
  noun: 'Build project',
  managePerm: 'investments.manage',
  uploadFolder: 'admin_uploads/build_projects',
  fields: [
    { key: 'imageUrls', label: 'Photos', type: 'images', required: true },
    { key: 'title', label: 'Title', type: 'text', required: true, placeholder: 'e.g. 6-unit apartment block, Ajah' },
    { key: 'location', label: 'Location', type: 'text', required: true },
    { key: 'targetAmount', label: 'Funding target', type: 'money', required: true, min: 1 },
    { key: 'durationMonths', label: 'Build duration (months)', type: 'int', required: true, min: 1 },
    { key: 'stage', label: 'Current stage', type: 'select', required: true, options: STAGES.map((s) => ({ value: s, label: s })) },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
  ],
  tabs: [
    { value: 'pending', label: 'Awaiting review', filter: (r) => r.status === 'pending' },
    { value: 'live', label: 'Fundraising', filter: live },
    { value: 'completed', label: 'Completed', filter: (r) => r.status === 'completed' || r.status === 'closed' },
    { value: 'rejected', label: 'Rejected', filter: (r) => r.status === 'rejected' },
    { value: 'all', label: 'All', filter: () => true },
  ],
  defaultTab: 'live',
  subtitle: (r) => `${r.location ?? '—'} · ${r.stage ?? '—'}`,
  status: (r) => r.status ?? 'pending',
  columns: [
    {
      key: 'raised', header: 'Raised', sortValue: pct,
      cell: (r) => (
        <div className="min-w-[140px]">
          <div className="flex justify-between text-xs"><span className="font-semibold">{naira(r.raisedAmount ?? 0)}</span><span className="text-muted-foreground">{pct(r)}%</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-secondary"><div className="h-full rounded-full bg-gold" style={{ width: `${pct(r)}%` }} /></div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">of {naira(r.targetAmount)}</p>
        </div>
      ),
    },
    {
      key: 'by', header: 'Uploaded by', hideBelow: 'md',
      cell: (r) => !r.uploadedBy || r.uploadedBy === PLATFORM_UID
        ? <span className="text-sm font-semibold text-navy">Felhomes</span>
        : <Link href={`/admin/users/${r.uploadedBy}`} onClick={(e) => e.stopPropagation()} className="text-sm text-primary hover:underline">Member</Link>,
    },
    { key: 'date', header: 'Added', hideBelow: 'lg', sortValue: (r) => r.createdAt?.seconds ?? 0, cell: (r) => <span className="text-xs text-muted-foreground">{date(r.createdAt)}</span> },
  ],
  onCreate: () => ({ uploadedBy: PLATFORM_UID, status: 'fundraising', raisedAmount: 0, approvedAt: serverTimestamp() }),
  actions: [
    { label: 'Approve', icon: CheckCircle2, primary: true, show: (r) => r.status === 'pending', done: 'Approved — open for funding in the app',
      patch: () => ({ status: 'fundraising', approvedAt: serverTimestamp(), rejectionReason: null }) },
    { label: 'Reject', icon: XCircle, destructive: true, show: (r) => r.status === 'pending', reason: 'Reason (shown to the member)', done: 'Project rejected',
      confirm: { title: (r) => `Reject “${r.title}”?`, description: 'The member sees the reason.', label: 'Reject' },
      patch: (_r, why) => ({ status: 'rejected', rejectionReason: why }) },
    { label: 'Close funding', icon: Lock, show: live, done: 'Funding closed',
      confirm: { title: (r) => `Close funding for “${r.title}”?`, description: 'Members can no longer contribute.', label: 'Close' },
      patch: () => ({ status: 'closed' }) },
    { label: 'Mark completed', icon: CheckCircle2, show: (r) => live(r) || r.status === 'closed', done: 'Marked completed', patch: () => ({ status: 'completed', completedAt: serverTimestamp() }) },
    { label: 'Delete', icon: Trash2, destructive: true, remove: true, show: (r) => !(r.raisedAmount > 0), done: 'Project deleted',
      confirm: { title: (r) => `Delete “${r.title}”?`, description: 'Only possible before anyone has contributed.', label: 'Delete' } },
  ],
  search: (r) => `${r.title} ${r.location} ${r.stage}`,
};

export default function BuildPage() {
  return <ListingManager config={config} />;
}
