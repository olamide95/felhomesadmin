import { cn } from '@/lib/utils';

type Tone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'slate' | 'gold';

const TONE: Record<Tone, string> = {
  green: 'bg-success/10 text-success',
  amber: 'bg-warning/10 text-warning',
  red: 'bg-destructive/10 text-destructive',
  blue: 'bg-navy-soft text-navy',
  violet: 'bg-violet-100 text-violet-700',
  slate: 'bg-secondary text-muted-foreground',
  gold: 'bg-gold-soft text-gold-dark',
};

const STATUS: Record<string, Tone> = {
  pending: 'amber', pending_review: 'amber', pending_payment: 'slate', reserved: 'amber', submitted: 'slate',
  approved: 'green', active: 'green', completed: 'green', paid: 'green', available: 'green', delivered: 'green', success: 'green',
  rejected: 'red', failed: 'red', cancelled: 'red', bankDeclined: 'red', suspended: 'red', forfeited: 'red', flagged: 'red', abandoned: 'slate',
  sold: 'blue', sold_rto: 'blue', processing: 'blue', shipped: 'violet', bankApproved: 'blue', disbursed: 'blue',
  reviewing: 'violet', bankContacted: 'violet', awaitingBankResponse: 'violet', documentsReceived: 'violet', fundraising: 'violet',
  archived: 'slate', draft: 'slate', initialized: 'slate', init_failed: 'red', featured: 'gold',
};

const LABEL: Record<string, string> = {
  sold_rto: 'Sold (RTO)', bankApproved: 'Bank approved', bankDeclined: 'Bank declined', bankContacted: 'Bank contacted',
  awaitingBankResponse: 'Awaiting bank', documentsReceived: 'Docs received', pending_review: 'In review',
  pending_payment: 'Awaiting fee', init_failed: 'Init failed', initialized: 'Started',
};

export function StatusBadge({ status, className }: { status?: string | null; className?: string }) {
  const s = status ?? '';
  const tone = STATUS[s] ?? 'slate';
  const label = LABEL[s] ?? (s ? s.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^\w/, (c) => c.toUpperCase()) : '—');
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold', TONE[tone], className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  );
}
