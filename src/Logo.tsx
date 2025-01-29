import { type ReactNode } from 'react';

export interface LogoProps {
  size?: number;
  name?: ReactNode;
}

export function Logo({ size = 40, name = '@devmoods/ui' }: LogoProps) {
  return (
    <div
      style={{
        display: 'inline-block',
        background: 'var(--colors-gray-80)',
        color: 'var(--colors-white)',
        fontSize: size,
        padding: size / 4,
        fontWeight: 600,
        letterSpacing: -2,
        transform: 'rotate(1deg)',
        userSelect: 'none',
      }}
      className="tx-fade-in"
    >
      {name}
    </div>
  );
}
