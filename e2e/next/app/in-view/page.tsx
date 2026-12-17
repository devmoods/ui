'use client';

import { useInView } from '@devmoods/ui';

// A section far below the fold, watched twice: once with `once`, and once
// without. The server HTML must say "false" for both.
export default function Page() {
  const lazy = useInView<HTMLDivElement>({ once: true });
  const live = useInView<HTMLDivElement>({ threshold: [0, 0.5, 1] });

  return (
    <main>
      <p id="lazy-state">{String(lazy.inView)}</p>
      <p id="live-state">
        {String(live.inView)} {live.entry?.intersectionRatio ?? 'none'}
      </p>
      <div style={{ height: '300vh' }} />
      <div id="lazy" ref={lazy.ref} style={{ height: 100 }} />
      <div id="live" ref={live.ref} style={{ height: 100 }} />
      <div style={{ height: '300vh' }} />
    </main>
  );
}
