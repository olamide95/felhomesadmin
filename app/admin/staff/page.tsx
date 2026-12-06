'use client';

import { useMemo, useState } from 'react';
import { Copy, KeyRound, Lock, MoreHorizontal, Pencil, Plus, RotateCcw, ShieldCheck, Trash2, UserMinus, UserPlus, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable, type Column } from '@/components/data-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn } from '@/lib/functions';
import { date, toDate } from '@/lib/format';
import {
  ALL_PERMISSIONS, BUILT_IN_ROLES, LEGACY_ROLE_MAP, PERMISSIONS, PERMISSION_GROUPS, SUPER_ADMIN_ONLY, sanitizePermissions, type Permission,
} from '@/lib/permissions';
import { cn } from '@/lib/utils';

interface StaffDoc { id: string; email?: string; displayName?: string; roleId?: string; role?: string; status?: string; createdAt?: any }
interface RoleDoc { id: string; name?: string; description?: string; permissions?: string[]; system?: boolean }
interface Role { id: string; name: string; description: string; permissions: Permission[]; system: boolean; locked?: boolean; customised?: boolean }

const roleIdOf = (s: StaffDoc) => s.roleId ?? LEGACY_ROLE_MAP[s.role ?? ''] ?? 'viewer';

export default function StaffPage() {
  const { can, adminUser } = useAuth();
  const canManage = can('staff.manage');
  const canRoles = can('roles.manage');
  const isSuper = adminUser?.roleId === 'super_admin';

  const staff = useFirestoreQuery<StaffDoc>('admins', []);
  const roleDocs = useFirestoreQuery<RoleDoc>('admin_roles', []);

  const roles: Role[] = useMemo(() => {
    const overrides = new Map(roleDocs.docs.map((r) => [r.id, r]));
    const builtIns = Object.values(BUILT_IN_ROLES).map((b) => {
      const o = overrides.get(b.id);
      return o && !b.locked
        ? { ...b, name: o.name ?? b.name, description: o.description ?? b.description, permissions: sanitizePermissions(o.permissions), customised: true }
        : { ...b };
    });
    const custom = roleDocs.docs.filter((r) => !BUILT_IN_ROLES[r.id]).map((r) => ({
      id: r.id, name: r.name ?? r.id, description: r.description ?? '', permissions: sanitizePermissions(r.permissions), system: false,
    }));
    return [...builtIns, ...custom];
  }, [roleDocs.docs]);
  const roleById = (id: string) => roles.find((r) => r.id === id);
  const staffCount = (id: string) => staff.docs.filter((s) => roleIdOf(s) === id).length;

  // ── Staff actions ──
  const [invite, setInvite] = useState(false);
  const [form, setForm] = useState({ displayName: '', email: '', roleId: 'support' });
  const [link, setLink] = useState<{ email: string; url: string; existing?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: 'suspend' | 'activate' | 'remove'; s: StaffDoc } | null>(null);

  async function sendInvite() {
    setBusy(true);
    try {
      const r = await callFn<{ uid: string; resetLink: string; existingAccount: boolean }>('adminCreateStaff', form);
      setInvite(false);
      setLink({ email: form.email, url: r.resetLink, existing: r.existingAccount });
      setForm({ displayName: '', email: '', roleId: 'support' });
      toast.success('Staff member added');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function changeRole(s: StaffDoc, roleId: string) {
    try {
      await callFn('adminUpdateStaff', { uid: s.id, roleId });
      toast.success(`${s.displayName ?? s.email} is now ${roleById(roleId)?.name ?? roleId}`);
    } catch (e: any) { toast.error(e.message); }
  }

  async function doConfirm() {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.kind === 'remove') await callFn('adminRemoveStaff', { uid: confirm.s.id });
      else await callFn('adminUpdateStaff', { uid: confirm.s.id, status: confirm.kind === 'suspend' ? 'suspended' : 'active' });
      toast.success(confirm.kind === 'remove' ? 'Removed from staff' : confirm.kind === 'suspend' ? 'Access suspended' : 'Access restored');
      setConfirm(null);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function resetLink(s: StaffDoc) {
    try {
      const r = await callFn<{ resetLink: string }>('adminStaffResetLink', { uid: s.id });
      setLink({ email: s.email ?? '', url: r.resetLink });
    } catch (e: any) { toast.error(e.message); }
  }

  const assignable = roles.filter((r) => r.id !== 'super_admin' || isSuper);

  const columns: Column<StaffDoc>[] = [
    {
      key: 'name', header: 'Name', sortValue: (s) => s.displayName ?? s.email ?? '',
      cell: (s) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-soft text-xs font-bold text-navy">
            {(s.displayName ?? s.email ?? '?').slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{s.displayName ?? '—'} {s.id === adminUser?.uid && <span className="text-xs font-normal text-muted-foreground">(you)</span>}</p>
            <p className="truncate text-xs text-muted-foreground">{s.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role', header: 'Role', sortValue: (s) => roleById(roleIdOf(s))?.name ?? '',
      cell: (s) => {
        const rid = roleIdOf(s);
        const editable = canManage && s.id !== adminUser?.uid && (rid !== 'super_admin' || isSuper);
        return editable ? (
          <Select value={rid} onValueChange={(v) => changeRole(s, v)}>
            <SelectTrigger className="h-8 w-[190px] text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>{assignable.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
          </Select>
        ) : <Badge variant={rid === 'super_admin' ? 'gold' : 'navy'}>{roleById(rid)?.name ?? rid}</Badge>;
      },
    },
    { key: 'status', header: 'Status', sortValue: (s) => s.status ?? 'active', cell: (s) => <StatusBadge status={s.status ?? 'active'} /> },
    { key: 'added', header: 'Added', hideBelow: 'md', sortValue: (s) => toDate(s.createdAt)?.getTime() ?? 0, cell: (s) => <span className="text-xs text-muted-foreground">{date(s.createdAt)}</span> },
    {
      key: 'act', header: '', align: 'right',
      cell: (s) => canManage && s.id !== adminUser?.uid && (roleIdOf(s) !== 'super_admin' || isSuper) ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => resetLink(s)}><KeyRound /> Password link</DropdownMenuItem>
            {(s.status ?? 'active') === 'active'
              ? <DropdownMenuItem onClick={() => setConfirm({ kind: 'suspend', s })}><UserMinus /> Suspend access</DropdownMenuItem>
              : <DropdownMenuItem onClick={() => setConfirm({ kind: 'activate', s })}><UserCheck /> Restore access</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onClick={() => setConfirm({ kind: 'remove', s })}><Trash2 /> Remove from staff</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null,
    },
  ];

  // ── Role editor ──
  const [editing, setEditing] = useState<Role | null>(null);
  const [draft, setDraft] = useState<{ name: string; description: string; perms: Set<Permission> }>({ name: '', description: '', perms: new Set() });
  const [roleConfirm, setRoleConfirm] = useState<Role | null>(null);

  function openRole(r: Role | null) {
    const base = r ?? { id: '', name: '', description: '', permissions: ['dashboard.view'] as Permission[], system: false };
    setEditing(base as Role);
    setDraft({ name: base.name, description: base.description, perms: new Set(base.permissions) });
  }

  async function saveRole() {
    if (!editing) return;
    setBusy(true);
    try {
      await callFn('adminSaveRole', { id: editing.id || undefined, name: draft.name, description: draft.description, permissions: [...draft.perms] });
      toast.success('Role saved — staff on this role are updated immediately');
      setEditing(null);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function deleteRole() {
    if (!roleConfirm) return;
    setBusy(true);
    try {
      await callFn('adminDeleteRole', { id: roleConfirm.id });
      toast.success(roleConfirm.system ? 'Role reset to defaults' : 'Role deleted');
      setRoleConfirm(null);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const togglePerm = (p: Permission, on: boolean) => setDraft((d) => {
    const n = new Set(d.perms);
    if (on) n.add(p); else n.delete(p);
    return { ...d, perms: n };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & roles"
        description="Who can sign in to the console and what each role is allowed to do. Every change is recorded in the audit log."
        action={canManage && <Button onClick={() => setInvite(true)}><UserPlus /> Add staff</Button>}
      />

      <Tabs defaultValue="staff">
        <TabsList>
          <TabsTrigger value="staff"><Users className="h-3.5 w-3.5" /> Staff ({staff.docs.length})</TabsTrigger>
          <TabsTrigger value="roles"><ShieldCheck className="h-3.5 w-3.5" /> Roles ({roles.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="staff">
          <DataTable
            rows={staff.docs}
            columns={columns}
            getId={(s) => s.id}
            loading={staff.loading}
            error={staff.error}
            search={(s) => `${s.displayName} ${s.email} ${roleById(roleIdOf(s))?.name}`}
            searchPlaceholder="Name, email or role"
            initialSort={{ key: 'name', dir: 'asc' }}
          />
        </TabsContent>

        <TabsContent value="roles">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {roles.map((r) => (
              <Card key={r.id} className="flex flex-col">
                <CardContent className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="flex items-center gap-1.5 font-bold">{r.locked && <Lock className="h-3.5 w-3.5 text-gold-dark" />}{r.name}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {r.system ? <Badge variant="secondary">Built-in</Badge> : <Badge variant="gold">Custom</Badge>}
                        {r.customised && <Badge variant="outline">Edited</Badge>}
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground tabular">{staffCount(r.id)} staff</span>
                  </div>
                  <p className="mt-3 flex-1 text-sm text-muted-foreground">{r.description || 'No description'}</p>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-[11px] text-muted-foreground"><span>Privileges</span><span className="tabular">{r.permissions.length}/{ALL_PERMISSIONS.length}</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-navy" style={{ width: `${(r.permissions.length / ALL_PERMISSIONS.length) * 100}%` }} /></div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => openRole(r)}>
                      {r.locked || !canRoles ? 'View privileges' : <><Pencil /> Edit</>}
                    </Button>
                    {canRoles && !r.locked && (r.customised || !r.system) && (
                      <Button size="sm" variant="ghost" onClick={() => setRoleConfirm(r)} aria-label={r.system ? 'Reset' : 'Delete'}>
                        {r.system ? <RotateCcw /> : <Trash2 />}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {canRoles && (
              <button onClick={() => openRole(null)} className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground">
                <Plus className="h-5 w-5" /> New role
              </button>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Invite */}
      <Dialog open={invite} onOpenChange={(o) => !busy && setInvite(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a staff member</DialogTitle>
            <DialogDescription>They&apos;ll get a link to set their own password. If the email already has a Felhomes account, it&apos;s reused.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Full name</Label><Input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder="Adaeze Okafor" /></div>
            <div className="space-y-2"><Label>Work email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="adaeze@felhomes.com" /></div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={form.roleId} onValueChange={(v) => setForm({ ...form, roleId: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{assignable.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{roleById(form.roleId)?.description}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInvite(false)} disabled={busy}>Cancel</Button>
            <Button onClick={sendInvite} loading={busy} disabled={!form.displayName.trim() || !/^\S+@\S+\.\S+$/.test(form.email)}>Add staff</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Password link */}
      <Dialog open={!!link} onOpenChange={(o) => !o && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share this sign-in link</DialogTitle>
            <DialogDescription>
              Send it to <b>{link?.email}</b> privately (WhatsApp, email). It lets them set a password, then sign in at <code>/admin/login</code>.
              {link?.existing && ' This email already had an account — they can also keep their current password.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input readOnly value={link?.url ?? ''} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button variant="outline" onClick={() => { navigator.clipboard.writeText(link?.url ?? ''); toast.success('Link copied'); }}><Copy /> Copy</Button>
          </div>
          <p className="text-xs text-muted-foreground">Links expire after about an hour. You can generate a new one from the staff menu.</p>
        </DialogContent>
      </Dialog>

      {/* Role editor */}
      <Dialog open={!!editing} onOpenChange={(o) => !busy && !o && setEditing(null)}>
        <DialogContent className="max-w-3xl">
          {editing && (() => {
            const readOnly = !!editing.locked || !canRoles;
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{editing.id ? editing.name : 'New role'}</DialogTitle>
                  <DialogDescription>{readOnly ? (editing.locked ? 'Super Admin always holds every privilege.' : 'You can view but not change roles.') : 'Pick exactly what this role can see and do.'}</DialogDescription>
                </DialogHeader>
                {!readOnly && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2"><Label>Role name</Label><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Finance Officer" /></div>
                    <div className="space-y-2"><Label>Description</Label><Textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="min-h-[40px]" placeholder="What this person does" /></div>
                  </div>
                )}
                <div className="space-y-4">
                  {PERMISSION_GROUPS.map((g) => {
                    const all = ALL_PERMISSIONS.filter((p) => g.prefixes.includes(p.split('.')[0]));
                    const perms = all.filter((p) => !SUPER_ADMIN_ONLY.includes(p));
                    const reserved = all.filter((p) => SUPER_ADMIN_ONLY.includes(p));
                    const on = perms.filter((p) => draft.perms.has(p)).length;
                    return (
                      <div key={g.label} className="rounded-lg border">
                        <div className="flex items-center justify-between border-b bg-secondary/40 px-4 py-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{g.label}</p>
                          {!readOnly && (
                            <button className="text-xs font-semibold text-primary hover:underline" onClick={() => setDraft((d) => {
                              const n = new Set(d.perms);
                              const all = on === perms.length;
                              perms.forEach((p) => (all ? n.delete(p) : n.add(p)));
                              return { ...d, perms: n };
                            })}>
                              {on === perms.length ? 'Clear' : 'Select all'}
                            </button>
                          )}
                        </div>
                        <div className="grid gap-x-4 sm:grid-cols-2">
                          {perms.map((p) => (
                            <label key={p} className={cn('flex items-start gap-3 px-4 py-2.5', !readOnly && 'cursor-pointer hover:bg-secondary/30')}>
                              <Checkbox checked={draft.perms.has(p)} disabled={readOnly} onCheckedChange={(v) => togglePerm(p, !!v)} className="mt-0.5" />
                              <span className="min-w-0">
                                <span className="block text-sm">{PERMISSIONS[p]}</span>
                                <code className="text-[10.5px] text-muted-foreground">{p}</code>
                              </span>
                            </label>
                          ))}
                          {reserved.map((p) => (
                            <div key={p} className="flex items-start gap-3 px-4 py-2.5 opacity-80" title="Only the Super Admin role holds this. It can't be given to other roles.">
                              <Checkbox checked={!!editing.locked} disabled className="mt-0.5" />
                              <span className="min-w-0">
                                <span className="flex items-center gap-1.5 text-sm"><Lock className="h-3 w-3 text-gold-dark" />{PERMISSIONS[p]}</span>
                                <code className="text-[10.5px] text-muted-foreground">{p}</code>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {!readOnly && (
                  <DialogFooter>
                    <span className="mr-auto self-center text-xs text-muted-foreground tabular">{draft.perms.size} privileges selected</span>
                    <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>Cancel</Button>
                    <Button onClick={saveRole} loading={busy} disabled={!draft.name.trim() || draft.perms.size === 0}>Save role</Button>
                  </DialogFooter>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <ValidationWarningDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.kind === 'remove' ? 'Remove from staff?' : confirm?.kind === 'suspend' ? 'Suspend console access?' : 'Restore access?'}
        description={confirm?.kind === 'remove'
          ? `${confirm.s.displayName ?? confirm.s.email} loses console access. Their member account (if any) is untouched.`
          : confirm?.kind === 'suspend'
            ? `${confirm.s.displayName ?? confirm.s.email} is signed out everywhere and can’t use the console until restored.`
            : `${confirm?.s.displayName ?? confirm?.s.email} can sign in again with their current role.`}
        confirmLabel={confirm?.kind === 'remove' ? 'Remove' : confirm?.kind === 'suspend' ? 'Suspend' : 'Restore'}
        confirmVariant={confirm?.kind === 'activate' ? 'default' : 'destructive'}
        loading={busy}
        onConfirm={doConfirm}
      />
      <ValidationWarningDialog
        open={!!roleConfirm}
        onOpenChange={(o) => !o && setRoleConfirm(null)}
        title={roleConfirm?.system ? `Reset “${roleConfirm?.name}” to defaults?` : `Delete “${roleConfirm?.name}”?`}
        description={roleConfirm?.system ? 'Your edits are discarded and staff on this role get the default privileges.' : 'Only roles with no staff assigned can be deleted.'}
        confirmLabel={roleConfirm?.system ? 'Reset' : 'Delete'}
        confirmVariant="destructive"
        loading={busy}
        onConfirm={deleteRole}
      />
    </div>
  );
}
