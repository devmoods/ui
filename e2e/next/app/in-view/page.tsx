'use client';

import { useInView } from '@devmoods/ui';

// A section far below the fold, watched twice: once with `once`, and once
// without. The server HTML must say "false" for both. Further down, a box
// with a threshold the browser can not store exactly (0.7).
export default function Page() {
  const lazy = useInView<HTMLDivElement>({ once: true });
  const live = useInView<HTMLDivElement>({ threshold: [0, 0.5, 1] });
  const edge = useInView<HTMLDivElement>({ threshold: 0.7 });

  return (
    <main>
      <p id="lazy-state">{String(lazy.inView)}</p>
      <p id="live-state">
        {String(live.inView)} {live.entry?.intersectionRatio ?? 'none'}
      </p>
      <p id="edge-state">{String(edge.inView)}</p>
      <div style={{ height: '300vh' }} />
      <div id="lazy" ref={lazy.ref} style={{ height: 100 }} />
      <div id="live" ref={live.ref} style={{ height: 100 }} />
      <div style={{ height: '300vh' }} />
      <div id="edge" ref={edge.ref} style={{ height: 100 }} />
      <div style={{ height: '300vh' }} />
    </main>
  );
}
