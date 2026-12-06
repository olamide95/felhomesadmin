import type { ReactNode } from 'react';
import Image from 'next/image';

/** Split-screen frame for sign-in / sign-up pages. */
export function AuthFrame({
  eyebrow, headline, sub, points, children,
}: { eyebrow: string; headline: string; sub: string; points?: string[]; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-navy-ink p-12 text-white lg:flex lg:flex-col">
        <Image src="/brand/mark_light.png" alt="" width={520} height={520} className="pointer-events-none absolute -bottom-24 -right-24 h-[520px] w-auto opacity-[0.06]" />
        <Image src="/brand/wordmark_light.png" alt="Felhomes" width={150} height={34} className="h-8 w-auto self-start" priority />
        <div className="relative mt-auto max-w-md">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold">{eyebrow}</p>
          <h1 className="mt-4 font-serif text-[44px] font-semibold leading-[1.08] tracking-tight">{headline}</h1>
          <p className="mt-4 text-[15px] leading-relaxed text-white/65">{sub}</p>
          {points && (
            <ul className="mt-8 space-y-3">
              {points.map((p) => (
                <li key={p} className="flex items-start gap-3 text-sm text-white/80">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="relative mt-12 text-xs text-white/35">© {new Date().getFullYear()} Felhomes. Earn &amp; pass it on.</p>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px]">
          <Image src="/brand/logo_full.png" alt="Felhomes" width={120} height={90} className="mx-auto mb-8 h-20 w-auto lg:hidden" priority />
          {children}
        </div>
      </div>
    </div>
  );
}
