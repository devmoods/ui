import { type ReactNode } from 'react';

export interface LogoProps {
  size?: number | 'inherit';
  name?: ReactNode;
}

export function Logo({ size = 'inherit', name = '@devmoods/ui' }: LogoProps) {
  return (
    <div
      style={{
        display: 'inline-block',
        background: 'var(--colors-gray-80)',
        color: 'var(--colors-white)',
        fontSize: size,
        padding: '12px',
        fontWeight: 600,
        letterSpacing: -2,
        transform: 'rotate(1deg)',
        userSelect: 'none',
        whiteSpace: 'nowrap',
      }}
      className="tx-fade-in"
    >
      {name}
    </div>
  );
}
