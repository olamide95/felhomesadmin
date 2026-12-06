'use client';

import { useState, type ReactNode } from 'react';
import { addDoc, collection, deleteDoc, doc, orderBy, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { LucideIcon } from 'lucide-react';
import { ImageOff, MoreHorizontal, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import type { Permission } from '@/lib/permissions';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable, type Column } from '@/components/data-table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { ListingFormDialog, type FieldDef } from './listing-form';

export const PLATFORM_UID = '_platform';

export interface RowAction {
  label: string;
  icon?: LucideIcon;
  show: (row: any) => boolean;
  /** Fields to write. Return null to skip. */
  patch?: (row: any, reason?: string) => Record<string, unknown>;
  remove?: boolean;
  confirm?: { title: (row: any) => string; description: string; label: string };
  /** Ask for a reason (stored by `patch`). */
  reason?: string;
  destructive?: boolean;
  primary?: boolean;
  done: string;
}

export interface ListingConfig {
  collection: string;
  title: string;
  description: string;
  icon: LucideIcon;
  noun: string;
  managePerm: Permission;
  fields: FieldDef[];
  uploadFolder: string;
  tabs: { value: string; label: string; filter: (row: any) => boolean }[];
  defaultTab: string;
  subtitle: (row: any) => ReactNode;
  columns: Column<any>[];
  status: (row: any) => string;
  /** Extra fields written when staff create a listing. */
  onCreate: (staffUid: string) => Record<string, unknown>;
  actions: RowAction[];
  /** Whether staff may edit this row's details. */
  editable?: (row: any) => boolean;
  search: (row: any) => string;
}

export function ListingManager({ config: c }: { config: ListingConfig }) {
  const { user, can } = useAuth();
  const canManage = can(c.managePerm);
  const { docs, loading, error } = useFirestoreQuery<any>(c.collection, [orderBy('createdAt', 'desc')], []);
  const [tab, setTab] = useState(c.defaultTab);
  const [editing, setEditing] = useState<any | null | undefined>(undefined); // undefined = closed, null = new
  const [pending, setPending] = useState<{ row: any; action: RowAction } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const tabDef = c.tabs.find((t) => t.value === tab) ?? c.tabs[0];
  const rows = docs.filter(tabDef.filter);

  async function save(data: Record<string, unknown>) {
    try {
      if (editing) {
        await updateDoc(doc(db, c.collection, editing.id), { ...data, updatedAt: serverTimestamp(), updatedBy: user!.uid });
        toast.success(`${c.noun} updated`);
      } else {
        await addDoc(collection(db, c.collection), { ...data, ...c.onCreate(user!.uid), createdAt: serverTimestamp(), createdBy: user!.uid });
        toast.success(`${c.noun} published`);
      }
      setEditing(undefined);
    } catch (e: any) {
      toast.error(e.code === 'permission-denied' ? 'You don’t have permission to do that.' : e.message);
    }
  }

  async function run(row: any, a: RowAction, why?: string) {
    setBusy(true);
    try {
      if (a.remove) await deleteDoc(doc(db, c.collection, row.id));
      else if (a.patch) await updateDoc(doc(db, c.collection, row.id), { ...a.patch(row, why), updatedAt: serverTimestamp(), updatedBy: user!.uid });
      toast.success(a.done);
      setPending(null); setReason('');
    } catch (e: any) {
      toast.error(e.code === 'permission-denied' ? 'You don’t have permission to do that.' : e.message);
    } finally { setBusy(false); }
  }
  const trigger = (row: any, a: RowAction) => (a.confirm || a.reason ? setPending({ row, action: a }) : run(row, a));

  const columns: Column<any>[] = [
    {
      key: 'title', header: c.noun, sortValue: (r) => r.title ?? '',
      cell: (r) => (
        <div className="flex items-center gap-3">
          {r.imageUrls?.[0]
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={r.imageUrls[0]} alt="" className="h-12 w-16 shrink-0 rounded-md border object-cover" />
            : <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-md bg-secondary"><ImageOff className="h-4 w-4 text-muted-foreground" /></span>}
          <div className="min-w-0">
            <p className="truncate font-semibold">{r.title || 'Untitled'}</p>
            <p className="truncate text-xs text-muted-foreground">{c.subtitle(r)}</p>
          </div>
        </div>
      ),
    },
    ...c.columns,
    { key: 'status', header: 'Status', sortValue: c.status, cell: (r) => <StatusBadge status={c.status(r)} /> },
    {
      key: 'act', header: '', align: 'right',
      cell: (r) => {
        const acts = canManage ? c.actions.filter((a) => a.show(r)) : [];
        const primary = acts.find((a) => a.primary);
        const editable = canManage && (c.editable?.(r) ?? true);
        if (!acts.length && !editable) return null;
        return (
          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {primary && <Button size="sm" variant="success" onClick={() => trigger(r, primary)}>{primary.label}</Button>}
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {editable && <DropdownMenuItem onClick={() => setEditing(r)}><Pencil /> Edit details</DropdownMenuItem>}
                {acts.filter((a) => !a.destructive).map((a) => <DropdownMenuItem key={a.label} onClick={() => trigger(r, a)}>{a.icon && <a.icon />} {a.label}</DropdownMenuItem>)}
                {acts.some((a) => a.destructive) && <DropdownMenuSeparator />}
                {acts.filter((a) => a.destructive).map((a) => <DropdownMenuItem key={a.label} destructive onClick={() => trigger(r, a)}>{a.icon && <a.icon />} {a.label}</DropdownMenuItem>)}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },
  ];

  const a = pending?.action;
  return (
    <div className="space-y-6">
      <PageHeader title={c.title} description={c.description}
        action={canManage && <Button onClick={() => setEditing(null)}><Plus /> Add {c.noun.toLowerCase()}</Button>} />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {c.tabs.map((t) => <TabsTrigger key={t.value} value={t.value}>{t.label} ({docs.filter(t.filter).length})</TabsTrigger>)}
        </TabsList>
      </Tabs>
      <DataTable rows={rows} columns={columns} getId={(r) => r.id} loading={loading} error={error}
        onRowClick={canManage ? (r) => (c.editable?.(r) ?? true) && setEditing(r) : undefined}
        search={c.search} searchPlaceholder={`Search ${c.title.toLowerCase()}`} exportName={c.collection}
        empty={<EmptyState icon={c.icon} title={`No ${c.title.toLowerCase()} here`} message={canManage ? `Add one with “Add ${c.noun.toLowerCase()}”.` : 'Nothing to show yet.'}
          action={canManage && <Button size="sm" onClick={() => setEditing(null)}><Plus /> Add {c.noun.toLowerCase()}</Button>} />} />

      {editing !== undefined && (
        <ListingFormDialog open onClose={() => setEditing(undefined)}
          title={editing ? `Edit ${c.noun.toLowerCase()}` : `New ${c.noun.toLowerCase()}`}
          description={editing ? undefined : 'Published by Felhomes and visible in the app straight away.'}
          fields={c.fields} initial={editing} uploadFolder={c.uploadFolder}
          submitLabel={editing ? 'Save changes' : 'Publish'} onSubmit={save} />
      )}

      <ValidationWarningDialog open={!!pending} onOpenChange={(o) => !o && !busy && (setPending(null), setReason(''))}
        title={a?.confirm?.title(pending!.row) ?? `${a?.label}?`} description={a?.confirm?.description ?? ''}
        confirmLabel={a?.confirm?.label ?? a?.label ?? 'Confirm'} confirmVariant={a?.destructive ? 'destructive' : 'default'}
        loading={busy} confirmDisabled={!!a?.reason && reason.trim().length < 3}
        onConfirm={async () => { if (pending) await run(pending.row, pending.action, reason.trim()); }}>
        {a?.reason && <div className="space-y-2"><Label>{a.reason}</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
      </ValidationWarningDialog>
    </div>
  );
}
