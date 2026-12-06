'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc, collection, doc, increment, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc,
} from 'firebase/firestore';
import { ArrowLeft, CheckCheck, FileText, MessageSquare, Search, Send } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { ago, dateTime, toDate } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Mirrors lib/services/support_repository.dart in the app. */
interface Thread {
  id: string;
  uid?: string;
  userFullName?: string;
  userEmail?: string;
  lastMessageBody?: string;
  lastMessageAt?: any;
  lastMessageSender?: 'user' | 'admin';
  adminUnreadCount?: number;
  userUnreadCount?: number;
  status?: 'open' | 'closed';
}
interface Message {
  id: string;
  sender: 'user' | 'admin';
  body?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  adminName?: string;
  createdAt?: any;
}

export default function SupportPage() {
  const { adminUser, can } = useAuth();
  const canReply = can('support.reply');
  const threads = useFirestoreQuery<Thread>('support_threads', [orderBy('lastMessageAt', 'desc'), limit(300)]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'open' | 'unread' | 'closed' | 'all'>('open');
  const [q, setQ] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const list = useMemo(() => threads.docs.filter((t) => {
    const unread = (t.adminUnreadCount ?? 0) > 0;
    if (filter === 'unread' && !unread) return false;
    if (filter === 'open' && t.status === 'closed') return false;
    if (filter === 'closed' && t.status !== 'closed') return false;
    const term = q.trim().toLowerCase();
    return !term || `${t.userFullName} ${t.userEmail} ${t.lastMessageBody}`.toLowerCase().includes(term);
  }), [threads.docs, filter, q]);
  const selected = threads.docs.find((t) => t.id === selectedId) ?? null;
  const unreadTotal = threads.docs.filter((t) => (t.adminUnreadCount ?? 0) > 0).length;

  useEffect(() => {
    if (!selectedId) return;
    setLoadingMsgs(true);
    const unsub = onSnapshot(
      query(collection(db, 'support_threads', selectedId, 'messages'), orderBy('createdAt', 'asc'), limit(500)),
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Message));
        setLoadingMsgs(false);
        requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ block: 'end' }));
      },
      () => setLoadingMsgs(false),
    );
    if (canReply) updateDoc(doc(db, 'support_threads', selectedId), { adminUnreadCount: 0 }).catch(() => undefined);
    return () => unsub();
  }, [selectedId, canReply]);

  async function send() {
    const body = reply.trim();
    if (!body || !selected || !canReply) return;
    setSending(true);
    try {
      await addDoc(collection(db, 'support_threads', selected.id, 'messages'), {
        sender: 'admin',
        body,
        adminUid: adminUser?.uid ?? null,
        adminName: adminUser?.displayName ?? 'Felhomes Support',
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'support_threads', selected.id), {
        lastMessageBody: body.length > 140 ? `${body.slice(0, 137)}...` : body,
        lastMessageAt: serverTimestamp(),
        lastMessageSender: 'admin',
        userUnreadCount: increment(1),
        adminUnreadCount: 0,
        status: 'open',
      });
      setReply('');
    } catch (e: any) {
      toast.error(e.message ?? 'Couldn’t send');
    } finally {
      setSending(false);
    }
  }

  async function setStatus(status: 'open' | 'closed') {
    if (!selected) return;
    try {
      await updateDoc(doc(db, 'support_threads', selected.id), { status });
      toast.success(status === 'closed' ? 'Marked resolved' : 'Reopened');
    } catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Support inbox" description="Conversations from the Help screen in the app. Replies reach the member instantly with a push notification." />
      <div className="grid h-[calc(100vh-15rem)] min-h-[520px] overflow-hidden rounded-xl border bg-card shadow-soft lg:grid-cols-[340px_1fr]">
        {/* Thread list */}
        <div className={cn('flex min-h-0 flex-col border-r', selected && 'hidden lg:flex')}>
          <div className="space-y-2 border-b p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search conversations" className="pl-9" />
            </div>
            <div className="flex gap-1">
              {(['open', 'unread', 'closed', 'all'] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={cn('rounded-md px-2.5 py-1 text-xs font-semibold', filter === f ? 'bg-navy text-white' : 'text-muted-foreground hover:bg-secondary')}>
                  {f === 'open' ? 'Open' : f === 'unread' ? `Unread${unreadTotal ? ` (${unreadTotal})` : ''}` : f === 'closed' ? 'Resolved' : 'All'}
                </button>
              ))}
            </div>
          </div>
          <div className="scrollbar-thin flex-1 overflow-y-auto">
            {threads.loading ? (
              <div className="space-y-3 p-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
            ) : list.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">No conversations.</p>
            ) : list.map((t) => {
              const unread = (t.adminUnreadCount ?? 0) > 0;
              return (
                <button key={t.id} onClick={() => setSelectedId(t.id)} className={cn('flex w-full gap-3 border-b px-3 py-3 text-left transition-colors hover:bg-secondary/50', selectedId === t.id && 'bg-gold-soft/50')}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-soft text-xs font-bold text-navy">{(t.userFullName ?? t.userEmail ?? '?').slice(0, 2).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn('truncate text-sm', unread ? 'font-bold' : 'font-medium')}>{t.userFullName || t.userEmail || 'Member'}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{ago(t.lastMessageAt)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cn('truncate text-xs', unread ? 'text-foreground' : 'text-muted-foreground')}>
                        {t.lastMessageSender === 'admin' && <CheckCheck className="mr-1 inline h-3 w-3" />}{t.lastMessageBody}
                      </span>
                      {unread && <span className="ml-auto min-w-[18px] shrink-0 rounded-full bg-gold px-1.5 text-center text-[10px] font-bold text-navy-ink">{t.adminUnreadCount}</span>}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Conversation */}
        <div className={cn('flex min-h-0 flex-col', !selected && 'hidden lg:flex')}>
          {!selected ? (
            <div className="flex flex-1 items-center justify-center"><EmptyState icon={MessageSquare} title="Pick a conversation" message="Choose a member on the left to read and reply." /></div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b px-4 py-3">
                <button onClick={() => setSelectedId(null)} className="rounded-md p-1 hover:bg-secondary lg:hidden" aria-label="Back"><ArrowLeft className="h-4 w-4" /></button>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{selected.userFullName || 'Member'}</p>
                  <p className="truncate text-xs text-muted-foreground">{selected.userEmail}</p>
                </div>
                {selected.status === 'closed' ? <Badge variant="secondary">Resolved</Badge> : <Badge variant="success">Open</Badge>}
                {canReply && (selected.status === 'closed'
                  ? <Button size="sm" variant="outline" onClick={() => setStatus('open')}>Reopen</Button>
                  : <Button size="sm" variant="outline" onClick={() => setStatus('closed')}><CheckCheck /> Resolve</Button>)}
              </div>
              <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-background/60 p-4">
                {loadingMsgs ? <Skeleton className="h-24 w-2/3" /> : messages.map((m) => {
                  const mine = m.sender === 'admin';
                  return (
                    <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                      <div className={cn('max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm', mine ? 'rounded-br-md bg-navy text-white' : 'rounded-bl-md border bg-card')}>
                        {m.attachmentUrl && (m.attachmentType === 'image'
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <a href={m.attachmentUrl} target="_blank" rel="noreferrer"><img src={m.attachmentUrl} alt="" className="mb-1.5 max-h-60 rounded-lg" /></a>
                          : <a href={m.attachmentUrl} target="_blank" rel="noreferrer" className={cn('mb-1.5 flex items-center gap-1.5 underline', mine ? 'text-white' : 'text-primary')}><FileText className="h-4 w-4" />{m.attachmentName ?? 'Attachment'}</a>)}
                        {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                        <p className={cn('mt-1 text-[10.5px]', mine ? 'text-white/60' : 'text-muted-foreground')} title={dateTime(m.createdAt)}>
                          {mine && m.adminName ? `${m.adminName} · ` : ''}{toDate(m.createdAt)?.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' }) ?? 'sending…'}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>
              <div className="border-t p-3">
                {canReply ? (
                  <div className="flex items-end gap-2">
                    <Textarea
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                      placeholder="Write a reply… (Enter to send, Shift+Enter for a new line)"
                      className="min-h-[44px] resize-none"
                      rows={2}
                    />
                    <Button onClick={send} loading={sending} disabled={!reply.trim()} size="icon" className="h-11 w-11 shrink-0" aria-label="Send">{!sending && <Send />}</Button>
                  </div>
                ) : <p className="text-center text-xs text-muted-foreground">Your role can read but not reply.</p>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
