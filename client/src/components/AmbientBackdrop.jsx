import React from 'react';

export function AmbientBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10"
      style={{
        background: [
          'radial-gradient(60% 42% at 6% 104%, rgb(var(--glow-ember) / 0.17), transparent 70%)',
          'radial-gradient(46% 36% at 98% 0%, rgb(var(--glow-mint) / 0.12), transparent 70%)',
          'radial-gradient(34% 30% at 90% 60%, rgb(var(--glow-ember) / 0.07), transparent 72%)'
        ].join(', ')
      }}
    />
  );
}
