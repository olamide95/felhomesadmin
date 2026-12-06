'use client';

import type { ReactNode } from 'react';
import { TriangleAlert, ShieldCheck } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: 'default' | 'destructive' | 'success';
  onConfirm: () => void | Promise<void>;
  loading?: boolean;
  children?: ReactNode;
  confirmDisabled?: boolean;
}

/** Confirmation before an irreversible action. Optional children for inputs (reason, reference…). */
export function ValidationWarningDialog({
  open, onOpenChange, title, description, confirmLabel = 'Confirm', cancelLabel = 'Cancel',
  confirmVariant = 'default', onConfirm, loading = false, children, confirmDisabled,
}: Props) {
  const danger = confirmVariant === 'destructive';
  return (
    <Dialog open={open} onOpenChange={(o) => !loading && onOpenChange(o)}>
      <DialogContent hideClose={loading} onEscapeKeyDown={(e) => loading && e.preventDefault()} onInteractOutside={(e) => loading && e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-start gap-3">
            <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
              danger ? 'bg-destructive/10 text-destructive' : 'bg-gold-soft text-gold-dark')}>
              {danger ? <TriangleAlert className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
            </div>
            <div className="space-y-1 pt-0.5">
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription>{description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {children && <div className="space-y-3">{children}</div>}
        <DialogFooter>
          <Button variant="outline" disabled={loading} onClick={() => onOpenChange(false)}>{cancelLabel}</Button>
          <Button
            variant={danger ? 'destructive' : confirmVariant === 'success' ? 'success' : 'default'}
            loading={loading}
            disabled={confirmDisabled}
            onClick={() => onConfirm()}
            className="min-w-[110px]"
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
