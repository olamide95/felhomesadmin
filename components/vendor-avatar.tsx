import type { Vendor } from '@/lib/marketplace';

export function VendorAvatar({ v, size = 36 }: { v: Pick<Vendor, 'name' | 'logoUrl'>; size?: number }) {
  return v.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={v.logoUrl} alt="" width={size} height={size} className="shrink-0 rounded-lg border object-cover" style={{ width: size, height: size }} />
  ) : (
    <span className="flex shrink-0 items-center justify-center rounded-lg bg-navy-soft text-xs font-bold text-navy" style={{ width: size, height: size }}>
      {(v.name ?? '?').slice(0, 2).toUpperCase()}
    </span>
  );
}
