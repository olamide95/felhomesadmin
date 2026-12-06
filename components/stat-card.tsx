import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function StatCard({
  label, value, hint, icon: Icon, href, delta, loading, tone = 'default', className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  href?: string;
  delta?: number | null;
  loading?: boolean;
  tone?: 'default' | 'navy' | 'gold' | 'alert';
  className?: string;
}) {
  const body = (
    <div className={cn(
      'group relative h-full overflow-hidden rounded-xl border p-4 shadow-soft transition-colors',
      tone === 'navy' ? 'border-transparent bg-navy text-white' : 'bg-card',
      tone === 'gold' && 'border-gold/30 bg-gold-soft/60',
      tone === 'alert' && 'border-warning/30 bg-warning/5',
      href && tone !== 'navy' && 'hover:border-primary/30',
      className,
    )}>
      <div className="flex items-start justify-between gap-2">
        <p className={cn('text-[12px] font-semibold', tone === 'navy' ? 'text-white/70' : 'text-muted-foreground')}>{label}</p>
        {Icon && (
          <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
            tone === 'navy' ? 'bg-white/10 text-gold' : tone === 'alert' ? 'bg-warning/10 text-warning' : 'bg-navy-soft text-navy')}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      {loading ? (
        <Skeleton className={cn('mt-2 h-7 w-28', tone === 'navy' && 'bg-white/10')} />
      ) : (
        <p className="mt-1 font-serif text-[26px] font-semibold leading-tight tracking-tight tabular">{value}</p>
      )}
      <div className="mt-1 flex items-center gap-2 text-xs">
        {typeof delta === 'number' && Number.isFinite(delta) && (
          <span className={cn('inline-flex items-center gap-0.5 font-semibold', delta >= 0 ? 'text-success' : 'text-destructive', tone === 'navy' && (delta >= 0 ? 'text-emerald-300' : 'text-red-300'))}>
            {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {Math.abs(delta).toFixed(0)}%
          </span>
        )}
        {hint && <span className={cn(tone === 'navy' ? 'text-white/60' : 'text-muted-foreground')}>{hint}</span>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}
