'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/Header';
import { Icon, Poster, useT } from '@/components/ui';
import { actions, useWeb } from '@/lib/store';

export function SignInView() {
  const { t } = useT();
  const { balance, user, catalog } = useWeb();
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [soon, setSoon] = useState(false);
  const digits = phone.replace(/\D/g, '');
  const e164 = `+91${digits}`;

  // Apple / Google sign-in need their OAuth apps first (client accounts); phone OTP works now.
  const social = () => setSoon(true);

  const sendCode = async () => {
    if (digits.length !== 10) return setError(t.signIn.invalid);
    setError('');
    setBusy(true);
    try {
      await actions.sendOtp(e164);
      setStep('code');
    } catch {
      setError(t.watch.error);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (code.length !== 6) return setError(t.signIn.bad);
    setError('');
    setBusy(true);
    try {
      await actions.verifyOtp(e164, code);
      router.push('/');
    } catch {
      setError(t.signIn.badCode);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1280px] items-center gap-6 px-7 py-3.5">
          <Logo />
          <Link href="/" className="ml-auto text-[17px] font-semibold text-muted">{t.signIn.keep}</Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-wrap items-center gap-10 px-7 py-10">
        <section aria-label={t.signIn.title} className="flex flex-[1_1_460px] flex-col gap-6">
          <div className="grid max-w-[520px] grid-cols-3 gap-3">
            {catalog.slice(0, 3).map((s, i) => (
              <span key={s.id} aria-hidden style={{ transform: `rotate(${[-4, 0, 4][i]}deg)` }}>
                <Poster series={s} className="aspect-[2/3] rounded-2xl shadow-[0_16px_32px_rgba(0,0,0,.4)]" size="sm" />
              </span>
            ))}
          </div>
          <h1 className="font-heading text-[clamp(32px,3.6vw,46px)] font-extrabold leading-[1.08]">{t.signIn.title}</h1>
          <ul className="flex flex-col gap-3 text-[19px] text-soft">
            {t.signIn.points.map((p) => (
              <li key={p} className="flex items-center gap-3">
                <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-success-bg text-success"><Icon name="check" size={16} /></span>{p}
              </li>
            ))}
          </ul>
        </section>

        <section className="flex max-w-[480px] flex-[1_1_420px] flex-col gap-3.5 rounded-[30px] border border-line bg-surface p-8 shadow-[0_30px_60px_rgba(0,0,0,.35)]">
          {user ? (
            <div className="flex flex-col gap-3">
              <p className="text-lg font-semibold text-success" role="status">{t.signIn.signedIn(user.name)}</p>
              <button type="button" onClick={() => void actions.signOut()} className="h-12 rounded-full border border-line-strong font-bold">{t.signIn.signOut}</button>
            </div>
          ) : step === 'phone' ? (
            <>
              <h2 className="font-heading text-[28px] font-bold">{t.signIn.heading}</h2>
              <p className="text-[17px] text-muted">{t.signIn.sub(balance)}</p>
              <button type="button" onClick={social} className="mt-1 flex h-14 items-center justify-center gap-2.5 rounded-full bg-white text-lg font-bold text-bg"><Icon name="apple" size={22} />{t.signIn.apple}</button>
              <button type="button" onClick={social} className="flex h-14 items-center justify-center gap-2.5 rounded-full border border-line-strong bg-bg text-lg font-bold"><Icon name="google" size={22} />{t.signIn.google}</button>
              {soon && <p role="status" className="rounded-xl bg-coin/10 px-4 py-2 text-coin">{t.signIn.soon}</p>}
              <div className="flex items-center gap-3 text-faint"><span className="h-px flex-1 bg-line" />{t.signIn.or}<span className="h-px flex-1 bg-line" /></div>
              <form
                className="flex flex-col gap-3.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendCode();
                }}
              >
                <label htmlFor="phone" className="text-base font-semibold">{t.signIn.mobile}</label>
                <div className="flex gap-2">
                  <span className="flex h-14 items-center rounded-2xl border border-line-strong bg-bg px-3.5 text-lg font-semibold">+91</span>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, '').slice(0, 11))}
                    placeholder="98765 43210"
                    aria-invalid={!!error}
                    aria-describedby={error ? 'phone-error' : undefined}
                    className={`h-14 min-w-0 flex-1 rounded-2xl border bg-bg px-4 text-[19px] ${error ? 'border-danger' : 'border-line-strong'}`}
                  />
                </div>
                {error && <p id="phone-error" className="text-danger">{error}</p>}
                <button type="submit" disabled={busy} className="h-14 rounded-full bg-cta text-lg font-bold hover:bg-cta-hover disabled:opacity-70">{busy ? t.signIn.sending : t.signIn.send}</button>
              </form>
            </>
          ) : (
            <form
              className="flex flex-col gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                void verify();
              }}
            >
              <h2 className="font-heading text-[28px] font-bold">{t.signIn.codeTitle}</h2>
              <p className="text-[17px] text-muted">{t.signIn.codeSent(`+91 ${phone}`)}</p>
              <button type="button" onClick={() => { setStep('phone'); setCode(''); setError(''); }} className="w-fit font-bold text-coin">{t.signIn.change}</button>
              <label htmlFor="otp" className="sr-only">{t.signIn.codeTitle}</label>
              <input
                id="otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="h-16 rounded-2xl border border-line-strong bg-bg text-center font-heading text-3xl tracking-[0.5em]"
              />
              {error && <p className="text-danger">{error}</p>}
              <button type="submit" disabled={busy} className="h-14 rounded-full bg-cta text-lg font-bold hover:bg-cta-hover disabled:opacity-70">{busy ? t.signIn.verifying : t.signIn.verify}</button>
            </form>
          )}
          <p className="text-center text-sm leading-relaxed text-faint">
            {t.signIn.agree[0]} <a href="#" className="text-coin">{t.signIn.agree[1]}</a> {t.signIn.agree[2]} <a href="#" className="text-coin">{t.signIn.agree[3]}</a>.
          </p>
        </section>
      </main>
    </div>
  );
}
