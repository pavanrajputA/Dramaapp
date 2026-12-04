'use client';

import { COIN_PACKS, type VipPlan } from '@drama/shared';
import { useEffect, useRef, useState } from 'react';
import { actions } from '@/lib/store';
import { Icon, useT } from './ui';

export type Purchase = { kind: 'coins'; packId: string } | { kind: 'vip'; plan: VipPlan['id'] };

/**
 * Demo of the Stripe checkout step. In production "Pay" redirects to Stripe Checkout and the
 * coins/VIP are granted by the Stripe webhook on the server – never by the browser.
 */
export function CheckoutDialog({ purchase, onClose, onDone }: { purchase: Purchase | null; onClose: () => void; onDone?: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<'form' | 'paying' | 'done'>('form');
  const [result, setResult] = useState('');

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (purchase && !d.open) {
      setStep('form');
      d.showModal();
    }
    if (!purchase && d.open) d.close();
  }, [purchase]);

  if (!purchase) return <dialog ref={ref} />;

  const label =
    purchase.kind === 'vip'
      ? purchase.plan === 'vip_weekly' ? t.watch.weeklyVip : t.watch.monthlyVip
      : t.watch.packCoins((COIN_PACKS.find((p) => p.id === purchase.packId)?.coins ?? 0).toLocaleString('en-IN'));

  const pay = async () => {
    setStep('paying');
    try {
      if (purchase.kind === 'vip') {
        await actions.buyVip(purchase.plan);
        setResult(t.checkout.doneVip);
      } else {
        setResult(t.checkout.doneCoins(await actions.buyCoins(purchase.packId)));
      }
      setStep('done');
    } catch {
      setResult(t.watch.error);
      setStep('form');
    }
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="checkout-title"
      className="m-auto w-[min(440px,92vw)] rounded-[26px] border border-line bg-surface p-0 text-white backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-4 p-7">
        <div className="flex items-center justify-between">
          <h2 id="checkout-title" className="font-heading text-2xl font-bold">{t.checkout.title}</h2>
          <button type="button" onClick={onClose} aria-label={t.checkout.cancel} className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2">
            <Icon name="close" size={18} />
          </button>
        </div>
        {step === 'done' ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center" role="status">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-success-bg text-success"><Icon name="check" size={40} /></span>
            <p className="font-heading text-2xl font-bold">{result}</p>
            <button
              type="button"
              onClick={() => {
                onDone?.();
                onClose();
              }}
              className="h-14 w-full rounded-full bg-cta text-lg font-bold hover:bg-cta-hover"
            >
              {t.checkout.close}
            </button>
          </div>
        ) : (
          <>
            <p className="rounded-xl bg-bg px-4 py-3 text-lg font-bold">{label} · <span className="text-muted">[₹ price]</span></p>
            <p className="rounded-xl border border-coin/40 bg-coin/10 px-4 py-2 text-sm text-coin">{t.checkout.demo}</p>
            {result === t.watch.error && <p role="alert" className="text-danger">{result}</p>}
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              {t.checkout.card}
              <input inputMode="numeric" defaultValue="4242 4242 4242 4242" className="h-12 rounded-xl border border-line-strong bg-bg px-4 text-lg tracking-wider" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">{t.checkout.expiry}<input defaultValue="12 / 30" className="h-12 rounded-xl border border-line-strong bg-bg px-4 text-lg" /></label>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">{t.checkout.cvc}<input defaultValue="123" inputMode="numeric" className="h-12 rounded-xl border border-line-strong bg-bg px-4 text-lg" /></label>
            </div>
            <button
              type="button"
              disabled={step === 'paying'}
              onClick={pay}
              className="flex h-14 items-center justify-center gap-2 rounded-full bg-cta text-lg font-bold hover:bg-cta-hover disabled:opacity-70"
            >
              <Icon name="lock" size={18} />
              {step === 'paying' ? t.checkout.processing : t.checkout.pay('[₹ price]')}
            </button>
            <p className="flex items-center justify-center gap-2 text-sm text-faint"><Icon name="shield" size={16} />{t.home.stripe}</p>
          </>
        )}
      </div>
    </dialog>
  );
}
