'use client';

import { useRef, useState } from 'react';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { GripVertical, ImagePlus, Loader2, Plus, Star, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { db, storage } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PRODUCT_UNITS, VENDOR_CATEGORIES, type Product } from '@/lib/marketplace';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';

const MAX_IMAGES = 8;
const MAX_MB = 8;

async function compress(file: File): Promise<Blob> {
  // Downscale large photos in the browser so uploads are fast on mobile data.
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.size < 400 * 1024) return file;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res) => canvas.toBlob((b) => res(b ?? file), 'image/jpeg', 0.85));
}

/** Upload helper shared by product photos, logos and covers. */
export async function uploadImage(folder: string, file: File, onProgress?: (p: number) => void): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  if (file.size > 25 * 1024 * 1024) throw new Error('That image is too large.');
  const blob = await compress(file);
  if (blob.size > MAX_MB * 1024 * 1024) throw new Error(`Images must be under ${MAX_MB}MB.`);
  const name = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
  const r = ref(storage, `${folder}/${name}`);
  const task = uploadBytesResumable(r, blob, { contentType: blob.type || 'image/jpeg', cacheControl: 'public,max-age=31536000' });
  await new Promise<void>((resolve, reject) => {
    task.on('state_changed', (s) => onProgress?.(s.bytesTransferred / s.totalBytes), reject, () => resolve());
  });
  return getDownloadURL(task.snapshot.ref);
}

export interface ProductFormProps {
  /** Existing product to edit; omit to create. */
  product?: Product | null;
  vendorId: string;
  vendorName?: string;
  /** Storage folder for photos (vendors/{uid}/products or admin_uploads/products). */
  uploadFolder: string;
  /** When true, new products start hidden pending admin approval. */
  requiresApproval: boolean;
  /** Admin-created products set ownerUid to the vendor owner. */
  ownerUid: string;
  onSaved: (id: string) => void;
  onCancel?: () => void;
}

export function ProductForm({ product, vendorId, vendorName, uploadFolder, requiresApproval, ownerUid, onSaved, onCancel }: ProductFormProps) {
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [price, setPrice] = useState(product?.price != null ? String(product.price) : '');
  const [originalPrice, setOriginalPrice] = useState(product?.originalPrice != null ? String(product.originalPrice) : '');
  const [unit, setUnit] = useState(product?.unit ?? 'item');
  const [stock, setStock] = useState(product?.stock != null ? String(product.stock) : '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [category, setCategory] = useState(product?.category ?? 'buildingMaterials');
  const [images, setImages] = useState<string[]>(product?.imageUrls ?? []);
  const [specs, setSpecs] = useState<string[]>(product?.specifications?.length ? product.specifications : ['']);
  const [active, setActive] = useState(product ? product.isActive !== false : true);
  const [uploading, setUploading] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const p = Number(price);
  const op = Number(originalPrice);
  const st = Number(stock);
  const errors = {
    name: name.trim().length < 3 ? 'Give the product a clear name.' : '',
    price: !(p > 0) ? 'Enter a price above ₦0.' : '',
    originalPrice: originalPrice && !(op > p) ? 'The “was” price must be higher than the price.' : '',
    stock: stock === '' || !(st >= 0) || !Number.isInteger(st) ? 'Enter the quantity you have (0 or more).' : '',
    images: images.length === 0 ? 'Add at least one photo.' : '',
  };
  const valid = Object.values(errors).every((e) => !e);
  const moderation = product?.moderationStatus ?? (requiresApproval ? 'pending' : 'approved');
  const lockedHidden = !!product && (moderation !== 'approved' || product.hiddenByAdmin);

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_IMAGES - images.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) toast.info(`Up to ${MAX_IMAGES} photos per product.`);
    for (let i = 0; i < list.length; i++) {
      try {
        setUploading(0);
        const url = await uploadImage(uploadFolder, list[i], (x) => setUploading(Math.round(((i + x) / list.length) * 100)));
        setImages((cur) => [...cur, url]);
      } catch (e: any) {
        toast.error(e.message ?? 'Upload failed');
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function move(from: number, to: number) {
    setImages((cur) => {
      const n = [...cur];
      const [x] = n.splice(from, 1);
      n.splice(to, 0, x);
      return n;
    });
  }

  async function save() {
    if (!valid) return toast.error(Object.values(errors).find(Boolean)!);
    setSaving(true);
    const editable = {
      name: name.trim(),
      description: description.trim(),
      price: p,
      originalPrice: originalPrice ? op : null,
      unit,
      stock: st,
      sku: sku.trim(),
      category,
      imageUrls: images,
      specifications: specs.map((s) => s.trim()).filter(Boolean),
      isInStock: st > 0,
      isActive: lockedHidden ? false : active,
      updatedAt: serverTimestamp(),
    };
    try {
      if (product) {
        await updateDoc(doc(db, 'products', product.id), editable);
        toast.success('Product updated');
        onSaved(product.id);
      } else {
        const ref2 = await addDoc(collection(db, 'products'), {
          ...editable,
          isActive: requiresApproval ? false : active,
          vendorId,
          vendorName: vendorName ?? '',
          ownerUid,
          moderationStatus: requiresApproval ? 'pending' : 'approved',
          isFeatured: false,
          rating: 0,
          reviewCount: 0,
          soldCount: 0,
          tags: [],
          createdAt: serverTimestamp(),
        });
        toast.success(requiresApproval ? 'Submitted — it goes live once Felhomes approves it' : 'Product is live');
        onSaved(ref2.id);
      }
    } catch (e: any) {
      toast.error(e.code === 'permission-denied' ? 'You can’t save this product right now. Is your store active?' : e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <section className="space-y-4 rounded-xl border bg-card p-5 shadow-soft">
          <h3 className="font-bold">Photos</h3>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {images.map((url, i) => (
              <div
                key={url}
                draggable
                onDragStart={() => setDragIdx(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragIdx !== null && dragIdx !== i) move(dragIdx, i); setDragIdx(null); }}
                className={cn('group relative aspect-square overflow-hidden rounded-lg border bg-secondary', dragIdx === i && 'opacity-50')}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded bg-navy-ink/80 px-1.5 py-0.5 text-[10px] font-bold text-white"><Star className="h-2.5 w-2.5" /> Cover</span>}
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 to-transparent p-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <GripVertical className="h-4 w-4 text-white" />
                  <button onClick={() => setImages((c) => c.filter((x) => x !== url))} className="rounded bg-white/90 p-0.5 text-destructive" aria-label="Remove photo"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
            {images.length < MAX_IMAGES && (
              <button
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}
                disabled={uploading !== null}
                className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {uploading !== null ? <><Loader2 className="h-5 w-5 animate-spin" />{uploading}%</> : <><ImagePlus className="h-5 w-5" />Add photos</>}
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
          <p className="text-xs text-muted-foreground">First photo is the cover. Drag to reorder. Clear, well-lit photos on a plain background sell best.</p>
          {errors.images && images.length === 0 && <p className="text-xs text-muted-foreground">{errors.images}</p>}
        </section>

        <section className="space-y-4 rounded-xl border bg-card p-5 shadow-soft">
          <h3 className="font-bold">Details</h3>
          <div className="space-y-2">
            <Label>Product name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. Dangote Cement 42.5R — 50kg" />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={3000} className="min-h-[120px]" placeholder="What it is, what it’s for, brand, size, colour, warranty, delivery areas…" />
          </div>
          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{VENDOR_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Specifications</Label>
            {specs.map((s, i) => (
              <div key={i} className="flex gap-2">
                <Input value={s} onChange={(e) => setSpecs((c) => c.map((x, j) => (j === i ? e.target.value : x)))} placeholder="e.g. Weight: 50kg" />
                <Button variant="ghost" size="icon" onClick={() => setSpecs((c) => (c.length > 1 ? c.filter((_, j) => j !== i) : ['']))} aria-label="Remove"><X /></Button>
              </div>
            ))}
            {specs.length < 15 && <Button variant="outline" size="sm" onClick={() => setSpecs((c) => [...c, ''])}><Plus /> Add line</Button>}
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section className="space-y-4 rounded-xl border bg-card p-5 shadow-soft">
          <h3 className="font-bold">Price & stock</h3>
          <div className="space-y-2">
            <Label>Price (₦)</Label>
            <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" />
            {p > 0 && <p className="text-xs text-muted-foreground">{naira(p)} per {unit}</p>}
          </div>
          <div className="space-y-2">
            <Label>“Was” price <span className="font-normal text-muted-foreground">(optional, shows a discount)</span></Label>
            <Input inputMode="decimal" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value.replace(/[^\d.]/g, ''))} />
            {errors.originalPrice && <p className="text-xs text-destructive">{errors.originalPrice}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Sold per</Label>
              <Select value={unit} onValueChange={setUnit}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PRODUCT_UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>In stock</Label>
              <Input inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))} placeholder="0" />
            </div>
          </div>
          <div className="space-y-2"><Label>SKU <span className="font-normal text-muted-foreground">(optional)</span></Label><Input value={sku} onChange={(e) => setSku(e.target.value)} maxLength={60} /></div>
        </section>

        <section className="space-y-3 rounded-xl border bg-card p-5 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-bold">Visible in the app</p>
              <p className="text-xs text-muted-foreground">{lockedHidden ? (product?.hiddenByAdmin ? 'Hidden by Felhomes.' : moderation === 'pending' ? 'Waiting for Felhomes approval.' : 'Not approved — edit and contact support.') : 'Turn off to pause selling.'}</p>
            </div>
            <Switch checked={lockedHidden ? false : active} disabled={lockedHidden || (!product && requiresApproval)} onCheckedChange={setActive} />
          </div>
          {!product && requiresApproval && <p className="rounded-md bg-gold-soft px-3 py-2 text-xs text-gold-dark">New products are reviewed by Felhomes before they appear in the app.</p>}
          {product?.moderationReason && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">Felhomes note: {product.moderationReason}</p>}
        </section>

        <div className="flex gap-2">
          {onCancel && <Button variant="outline" className="flex-1" onClick={onCancel} disabled={saving}>Cancel</Button>}
          <Button className="flex-1" onClick={save} loading={saving} disabled={uploading !== null}>{product ? 'Save changes' : requiresApproval ? 'Submit for review' : 'Publish product'}</Button>
        </div>
      </div>
    </div>
  );
}
