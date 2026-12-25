import { type ReactNode } from 'react';

export function Tip({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        padding: 'var(--spacing-m)',
        borderRadius: 'var(--border-radius-m)',
        color: 'var(--colors-primary-text)',
        background:
          'color-mix(in srgb, var(--colors-primary) 10%, var(--colors-surface))',
      }}
    >
      {children}
    </div>
  );
}
