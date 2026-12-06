'use client';

import { CheckCircle2, Lock, RotateCcw, Trash2, TrendingUp } from 'lucide-react';
import { ListingManager, type ListingConfig } from '@/components/listings/listing-manager';
import { naira, date } from '@/lib/format';

const pct = (r: any) => (r.targetAmount ? Math.min(100, Math.round(((r.raisedAmount ?? 0) / r.targetAmount) * 100)) : 0);

const config: ListingConfig = {
  collection: 'investments',
  title: 'Investments',
  description: 'Investment opportunities members can buy units in from the app.',
  icon: TrendingUp,
  noun: 'Investment',
  managePerm: 'investments.manage',
  uploadFolder: 'admin_uploads/investments',
  fields: [
    { key: 'imageUrls', label: 'Photos', type: 'images', required: true },
    { key: 'title', label: 'Title', type: 'text', required: true, placeholder: 'e.g. Ibeju-Lekki Estate Phase 2' },
    { key: 'location', label: 'Location', type: 'text', required: true },
    { key: 'targetAmount', label: 'Target amount', type: 'money', required: true, min: 1 },
    { key: 'minimumUnit', label: 'Minimum investment', type: 'money', required: true, min: 1, hint: 'Smallest amount one member can invest.' },
    { key: 'projectedRoi', label: 'Projected return', type: 'percent', required: true },
    { key: 'durationMonths', label: 'Duration (months)', type: 'int', required: true, min: 1 },
    { key: 'description', label: 'Description', type: 'textarea', required: true },
  ],
  tabs: [
    { value: 'active', label: 'Open', filter: (r) => r.status === 'active' },
    { value: 'closed', label: 'Closed', filter: (r) => r.status === 'closed' },
    { value: 'completed', label: 'Completed', filter: (r) => r.status === 'completed' },
    { value: 'all', label: 'All', filter: () => true },
  ],
  defaultTab: 'active',
  subtitle: (r) => `${r.location ?? '—'} · ${r.durationMonths ?? '—'} months · ${r.projectedRoi ?? r.returnRate ?? '—'}% return`,
  status: (r) => r.status ?? 'draft',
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
    { key: 'min', header: 'Minimum', align: 'right', hideBelow: 'md', cell: (r) => naira(r.minimumUnit) },
    { key: 'date', header: 'Added', hideBelow: 'lg', sortValue: (r) => r.createdAt?.seconds ?? 0, cell: (r) => <span className="text-xs text-muted-foreground">{date(r.createdAt)}</span> },
  ],
  onCreate: () => ({ status: 'active', raisedAmount: 0, investorCount: 0 }),
  actions: [
    { label: 'Close to new investors', icon: Lock, show: (r) => r.status === 'active', done: 'Closed — no new investments',
      confirm: { title: (r) => `Close “${r.title}”?`, description: 'Members can no longer invest. Existing investments are unaffected.', label: 'Close' },
      patch: () => ({ status: 'closed' }) },
    { label: 'Reopen', icon: RotateCcw, show: (r) => r.status === 'closed' || r.status === 'draft', done: 'Open to investors again', patch: () => ({ status: 'active' }) },
    { label: 'Mark completed', icon: CheckCircle2, show: (r) => r.status === 'active' || r.status === 'closed', done: 'Marked completed',
      confirm: { title: (r) => `Mark “${r.title}” completed?`, description: 'Use this once the project has finished.', label: 'Mark completed' },
      patch: () => ({ status: 'completed' }) },
    { label: 'Delete', icon: Trash2, destructive: true, remove: true, show: (r) => !(r.raisedAmount > 0), done: 'Investment deleted',
      confirm: { title: (r) => `Delete “${r.title}”?`, description: 'Only possible before anyone has invested.', label: 'Delete' } },
  ],
  search: (r) => `${r.title} ${r.location}`,
};

export default function InvestmentsPage() {
  return <ListingManager config={config} />;
}
