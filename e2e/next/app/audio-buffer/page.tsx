'use client';

import { useQuery } from '@devmoods/ui';
import { useState } from 'react';

export default function AudioBufferPage() {
  const [length, setLength] = useState(1);
  const { data, resolvedCount } = useQuery(
    async () => new AudioBuffer({ length, sampleRate: 44100 }),
    [length],
  );

  return (
    <>
      <output aria-label="Frames">{data?.length}</output>
      <output aria-label="Requests">{resolvedCount}</output>
      <button type="button" onClick={() => setLength(2)}>
        Next record
      </button>
    </>
  );
}
