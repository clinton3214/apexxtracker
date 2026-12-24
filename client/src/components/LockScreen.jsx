import React, { useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { AmbientBackdrop } from './AmbientBackdrop';
import { GlassButton, GlassCard, GlassInput } from './ui/Glass';

export function LockScreen({ configured, onUnlock }) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!passcode.trim() || loading) return;
    setError('');
    setLoading(true);
    try {
      await onUnlock(passcode.trim());
    } catch (err) {
      setError(err.message || 'Wrong passcode. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      className="relative flex w-full items-center justify-center overflow-y-auto px-4 py-8"
      style={{ minHeight: 'var(--vvh, 100dvh)' }}
    >
      <AmbientBackdrop />
      <GlassCard glow="ember" pos="bottom" className="page-enter w-full max-w-sm rounded-[30px] p-6 sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div className="inline-flex size-16 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)] ring-1 ring-white/40">
            <img src="/logo.png" alt="Apexx Tracker logo" className="size-full object-contain" />
          </div>

          <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.24em] text-muted-foreground">
            Apexx Tracker
          </p>
          <h1 className="mt-1 font-serif text-4xl italic leading-tight text-foreground">
            Enter passcode
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {configured
              ? 'This tracker is locked to keep your goals and assistant private.'
              : 'APP_PASSCODE is not set on the server yet. Add it in your Render environment variables.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
          <GlassInput
            type="password"
            value={passcode}
            onChange={e => setPasscode(e.target.value)}
            placeholder="Passcode"
            aria-label="Passcode"
            autoComplete="current-password"
            autoFocus
            disabled={!configured || loading}
            className="h-12 text-center tracking-[0.2em]"
          />

          {error ? (
            <p role="alert" className="text-center text-xs font-medium text-destructive">
              {error}
            </p>
          ) : null}

          <GlassButton
            type="submit"
            variant="primary"
            size="lg"
            className="mt-1 w-full"
            disabled={!configured || !passcode.trim() || loading}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Unlocking…
              </>
            ) : (
              <>
                Unlock
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </GlassButton>
        </form>
      </GlassCard>
    </main>
  );
}
