'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Star, X } from 'lucide-react';
import { toast } from 'sonner';
import { uploadImage } from '@/components/marketplace/product-form';
import { cn } from '@/lib/utils';

/** Multi-photo uploader. First photo is the cover the app shows. */
export function ImagePicker({ value, onChange, folder, max = 10 }: { value: string[]; onChange: (v: string[]) => void; folder: string; max?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, max - value.length);
    if (!list.length) { toast.error(`Up to ${max} photos.`); return; }
    const out = [...value];
    try {
      for (let i = 0; i < list.length; i++) {
        setProgress(i / list.length);
        out.push(await uploadImage(folder, list[i], (p) => setProgress((i + p) / list.length)));
        onChange([...out]);
      }
    } catch (e: any) {
      toast.error(e.message ?? 'Upload failed');
    } finally {
      setProgress(null);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {value.map((url, i) => (
        <div key={url} className="group relative aspect-square overflow-hidden rounded-lg border bg-secondary">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" className="h-full w-full object-cover" />
          {i === 0 ? (
            <span className="absolute left-1 top-1 rounded bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">Cover</span>
          ) : (
            <button type="button" title="Make cover" onClick={() => onChange([url, ...value.filter((u) => u !== url)])}
              className="absolute left-1 top-1 hidden rounded bg-white/90 p-1 text-navy group-hover:block"><Star className="h-3 w-3" /></button>
          )}
          <button type="button" aria-label="Remove photo" onClick={() => onChange(value.filter((u) => u !== url))}
            className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"><X className="h-3 w-3" /></button>
        </div>
      ))}
      {value.length < max && (
        <button type="button" disabled={progress !== null} onClick={() => input.current?.click()}
          className={cn('flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-xs font-medium text-muted-foreground transition hover:border-primary hover:text-primary', progress !== null && 'pointer-events-none')}>
          {progress !== null ? <><Loader2 className="h-5 w-5 animate-spin" />{Math.round(progress * 100)}%</> : <><ImagePlus className="h-5 w-5" />Add photos</>}
        </button>
      )}
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
    </div>
  );
}
