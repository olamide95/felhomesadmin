'use client';

import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ImagePicker } from './image-picker';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';

export type FieldType = 'text' | 'textarea' | 'money' | 'number' | 'int' | 'percent' | 'select' | 'tags' | 'images';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  /** Takes the full row width (default for textarea, tags, images). */
  wide?: boolean;
  showIf?: (v: Record<string, any>) => boolean;
  min?: number;
}

type Values = Record<string, any>;

const toInput = (f: FieldDef, v: any) =>
  f.type === 'tags' || f.type === 'images' ? (Array.isArray(v) ? v : [])
    : v === undefined || v === null ? '' : String(v);

/** Converts form strings into the types the app expects. Hidden fields are dropped. */
export function toFirestore(fields: FieldDef[], v: Values): Values {
  const out: Values = {};
  for (const f of fields) {
    if (f.showIf && !f.showIf(v)) continue;
    const raw = v[f.key];
    if (['money', 'number', 'percent'].includes(f.type)) { if (raw !== '' && raw != null) out[f.key] = Number(raw); }
    else if (f.type === 'int') { if (raw !== '' && raw != null) out[f.key] = Math.round(Number(raw)); }
    else if (f.type === 'tags' || f.type === 'images') out[f.key] = raw ?? [];
    else out[f.key] = String(raw ?? '').trim();
  }
  return out;
}

export function ListingFormDialog({
  open, onClose, title, description, fields, initial, uploadFolder, submitLabel = 'Save', onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  fields: FieldDef[];
  initial?: Values | null;
  uploadFolder: string;
  submitLabel?: string;
  onSubmit: (data: Values) => Promise<void>;
}) {
  const start = useMemo(() => Object.fromEntries(fields.map((f) => [f.key, toInput(f, initial?.[f.key])])), [fields, initial]);
  const [v, setV] = useState<Values>(start);
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k: string, val: any) => setV((p) => ({ ...p, [k]: val }));

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    for (const f of fields) {
      if (f.showIf && !f.showIf(v)) continue;
      const raw = v[f.key];
      const empty = Array.isArray(raw) ? raw.length === 0 : String(raw ?? '').trim() === '';
      if (f.required && empty) { e[f.key] = f.type === 'images' ? 'Add at least one photo' : 'Required'; continue; }
      if (!empty && ['money', 'number', 'int', 'percent'].includes(f.type)) {
        const n = Number(raw);
        if (!Number.isFinite(n) || n < (f.min ?? 0)) e[f.key] = 'Enter a valid number';
      }
    }
    return e;
  }, [fields, v]);

  async function submit() {
    setTried(true);
    if (Object.keys(errors).length) return;
    setBusy(true);
    try { await onSubmit(toFirestore(fields, v)); } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.filter((f) => !f.showIf || f.showIf(v)).map((f) => {
            const wide = f.wide ?? ['textarea', 'tags', 'images'].includes(f.type);
            const err = tried ? errors[f.key] : undefined;
            const num = ['money', 'number', 'int', 'percent'].includes(f.type);
            return (
              <div key={f.key} className={cn('space-y-1.5', wide && 'sm:col-span-2')}>
                <Label>{f.label}{!f.required && <span className="font-normal text-muted-foreground"> (optional)</span>}</Label>
                {f.type === 'textarea' && <Textarea value={v[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} className="min-h-[110px]" />}
                {(f.type === 'text' || num) && (
                  <div className="relative">
                    {f.type === 'money' && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₦</span>}
                    <Input value={v[f.key]} inputMode={num ? 'decimal' : undefined} placeholder={f.placeholder}
                      className={cn(f.type === 'money' && 'pl-7', f.type === 'percent' && 'pr-8')}
                      onChange={(e) => set(f.key, num ? e.target.value.replace(/[^\d.]/g, '') : e.target.value)} />
                    {f.type === 'percent' && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>}
                  </div>
                )}
                {f.type === 'select' && (
                  <Select value={v[f.key] || undefined} onValueChange={(x) => set(f.key, x)}>
                    <SelectTrigger><SelectValue placeholder={f.placeholder ?? 'Choose'} /></SelectTrigger>
                    <SelectContent>{f.options!.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                  </Select>
                )}
                {f.type === 'tags' && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input value={tag} placeholder={f.placeholder ?? 'Type and press Enter'} onChange={(e) => setTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && tag.trim()) { e.preventDefault(); if (!v[f.key].includes(tag.trim())) set(f.key, [...v[f.key], tag.trim()]); setTag(''); }
                        }} />
                      <Button type="button" variant="outline" disabled={!tag.trim()} onClick={() => { if (!v[f.key].includes(tag.trim())) set(f.key, [...v[f.key], tag.trim()]); setTag(''); }}>Add</Button>
                    </div>
                    {v[f.key].length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {v[f.key].map((t: string) => (
                          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                            {t}<button type="button" aria-label={`Remove ${t}`} onClick={() => set(f.key, v[f.key].filter((x: string) => x !== t))}><X className="h-3 w-3" /></button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {f.type === 'images' && <ImagePicker value={v[f.key]} onChange={(x) => set(f.key, x)} folder={uploadFolder} />}
                {err ? <p className="text-xs text-destructive">{err}</p>
                  : f.type === 'money' && v[f.key] ? <p className="text-xs text-muted-foreground">{naira(Number(v[f.key]))}</p>
                    : f.hint ? <p className="text-xs text-muted-foreground">{f.hint}</p> : null}
              </div>
            );
          })}
        </div>
        <DialogFooter>
          {tried && Object.keys(errors).length > 0 && <p className="mr-auto self-center text-xs text-destructive">Fix the highlighted fields.</p>}
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} loading={busy}>{submitLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
