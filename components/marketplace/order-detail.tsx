'use client';

import { useState } from 'react';
import { CheckCircle2, MapPin, Package, Phone, Truck, XCircle, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/shared/status-badge';
import { callFn } from '@/lib/functions';
import { dateTime, naira } from '@/lib/format';
import { ORDER_FLOW, type VendorOrder } from '@/lib/marketplace';
import { cn } from '@/lib/utils';

const STEPS: VendorOrder['status'][] = ['pending', 'processing', 'shipped', 'delivered'];
const STEP_LABEL: Record<string, string> = { pending: 'New', processing: 'Preparing', shipped: 'On the way', delivered: 'Delivered' };

/**
 * Order details with fulfilment actions.
 * mode="vendor": the vendor moves the order forward or cancels it.
 * mode="admin": staff with orders.manage can cancel (refund) or act on the vendor's behalf.
 */
export function OrderDetailDialog({
  order, onClose, mode, canAct,
}: { order: VendorOrder | null; onClose: () => void; mode: 'vendor' | 'admin'; canAct: boolean }) {
  const [action, setAction] = useState<VendorOrder['status'] | null>(null);
  const [note, setNote] = useState('');
  const [tracking, setTracking] = useState('');
  const [busy, setBusy] = useState(false);

  if (!order) return null;
  const next = ORDER_FLOW[order.status] ?? [];
  const stepIdx = STEPS.indexOf(order.status);

  async function run(status: VendorOrder['status']) {
    if (!order) return;
    if (status === 'cancelled' && note.trim().length < 3) return toast.error('Tell the buyer why the order is cancelled.');
    setBusy(true);
    try {
      await callFn(mode === 'admin' && status === 'cancelled' ? 'adminCancelVendorOrder' : 'vendorUpdateOrderStatus', {
        vendorOrderId: order.id, status, note: note.trim(), reason: note.trim(), trackingNumber: tracking.trim(),
      });
      toast.success(status === 'cancelled' ? 'Order cancelled — buyer refunded' : status === 'delivered' ? 'Marked delivered — earnings released' : `Order moved to ${STEP_LABEL[status] ?? status}`);
      setAction(null); setNote(''); setTracking('');
      onClose();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>Order #{order.orderId.slice(0, 8).toUpperCase()}</DialogTitle>
            <StatusBadge status={order.status} />
          </div>
          <DialogDescription>
            {mode === 'admin' && <>{order.vendorName} · </>}Placed {dateTime(order.createdAt)}
          </DialogDescription>
        </DialogHeader>

        {order.status !== 'cancelled' ? (
          <ol className="grid grid-cols-4 gap-1">
            {STEPS.map((s, i) => (
              <li key={s} className="text-center">
                <div className={cn('h-1.5 rounded-full', i <= stepIdx ? 'bg-navy' : 'bg-secondary')} />
                <p className={cn('mt-1.5 text-[11px] font-semibold', i <= stepIdx ? 'text-foreground' : 'text-muted-foreground')}>{STEP_LABEL[s]}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Cancelled{order.cancellationReason ? `: ${order.cancellationReason}` : ''}. The buyer was refunded to their wallet.</p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 rounded-lg border p-3 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Deliver to</p>
            <p className="font-semibold">{order.buyerName || 'Felhomes member'}</p>
            {order.buyerPhone && <a href={`tel:${order.buyerPhone}`} className="flex items-center gap-1.5 text-primary"><Phone className="h-3.5 w-3.5" />{order.buyerPhone}</a>}
            {order.buyerEmail && <a href={`mailto:${order.buyerEmail}`} className="flex items-center gap-1.5 text-muted-foreground"><Mail className="h-3.5 w-3.5" />{order.buyerEmail}</a>}
            <p className="flex items-start gap-1.5 text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{order.deliveryAddress || 'No address given'}</p>
          </div>
          <div className="space-y-1.5 rounded-lg border p-3 text-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Money</p>
            <div className="flex justify-between"><span className="text-muted-foreground">Order value</span><span className="tabular">{naira(order.subtotal, true)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Felhomes commission ({order.commissionPercent ?? 0}%)</span><span className="tabular">−{naira(order.commission ?? 0, true)}</span></div>
            <div className="flex justify-between border-t pt-1.5 font-semibold"><span>{mode === 'vendor' ? 'You receive' : 'Vendor receives'}</span><span className="tabular">{naira(order.net ?? order.subtotal, true)}</span></div>
            <p className="text-[11px] text-muted-foreground">{order.status === 'delivered' ? 'Released to the vendor balance.' : 'Released when the order is marked delivered.'}</p>
          </div>
        </div>

        <div className="rounded-lg border">
          {order.items.map((it, i) => (
            <div key={i} className="flex items-center gap-3 border-b px-3 py-2.5 last:border-0">
              {it.imageUrl
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={it.imageUrl} alt="" className="h-10 w-10 rounded-md border object-cover" />
                : <span className="flex h-10 w-10 items-center justify-center rounded-md bg-secondary"><Package className="h-4 w-4 text-muted-foreground" /></span>}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{it.productName}</p>
                <p className="text-xs text-muted-foreground tabular">{it.quantity} × {naira(it.price)}</p>
              </div>
              <p className="text-sm font-semibold tabular">{naira(it.subtotal)}</p>
            </div>
          ))}
        </div>

        {order.trackingNumber && <p className="text-xs text-muted-foreground">Tracking / dispatch ref: <span className="font-mono text-foreground">{order.trackingNumber}</span></p>}

        {order.timeline && order.timeline.length > 1 && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer font-semibold">History</summary>
            <ul className="mt-2 space-y-1">
              {order.timeline.map((t, i) => <li key={i}>{new Date(t.at).toLocaleString('en-NG')} — {STEP_LABEL[t.status] ?? t.status}{t.note ? ` · ${t.note}` : ''}</li>)}
            </ul>
          </details>
        )}

        {canAct && next.length > 0 && (
          action ? (
            <div className="space-y-3 rounded-lg border bg-secondary/40 p-3">
              {action === 'shipped' && (
                <div className="space-y-1.5"><Label>Dispatch / tracking reference <span className="font-normal text-muted-foreground">(optional)</span></Label><Input value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="e.g. GIG-123456 or driver name & phone" /></div>
              )}
              {action === 'cancelled' && (
                <div className="space-y-1.5"><Label>Reason for the buyer</Label><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Out of stock" /></div>
              )}
              {action === 'delivered' && <p className="text-sm">Only confirm once the buyer has received the goods. {mode === 'vendor' ? 'Your earnings' : 'The vendor’s earnings'} for this order are released immediately.</p>}
              <div className="flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => setAction(null)} disabled={busy}>Back</Button>
                <Button size="sm" variant={action === 'cancelled' ? 'destructive' : action === 'delivered' ? 'success' : 'default'} loading={busy} onClick={() => run(action)}>
                  Confirm {action === 'cancelled' ? 'cancellation' : STEP_LABEL[action]?.toLowerCase()}
                </Button>
              </div>
            </div>
          ) : (
            <DialogFooter>
              {next.includes('cancelled') && <Button variant="outline" onClick={() => setAction('cancelled')}><XCircle /> Cancel order</Button>}
              {next.includes('processing') && <Button onClick={() => run('processing')} loading={busy}>Accept & prepare</Button>}
              {next.includes('shipped') && <Button onClick={() => setAction('shipped')}><Truck /> Mark dispatched</Button>}
              {next.includes('delivered') && <Button variant="success" onClick={() => setAction('delivered')}><CheckCircle2 /> Mark delivered</Button>}
            </DialogFooter>
          )
        )}
      </DialogContent>
    </Dialog>
  );
}
