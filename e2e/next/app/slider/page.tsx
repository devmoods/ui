'use client';

import { Button, Slider } from '@devmoods/ui';
import { useState } from 'react';

export default function Page() {
  const [step, setStep] = useState(1);
  const [max, setMax] = useState(100);
  return (
    <main>
      <Slider aria-label="Speed" defaultValue={80} step={step} max={max} />
      <Button onClick={() => setStep(30)}>Big steps</Button>
      <Button onClick={() => setMax(40)}>Low limit</Button>
      <Button onClick={() => setMax(100)}>High limit</Button>
    </main>
  );
}
