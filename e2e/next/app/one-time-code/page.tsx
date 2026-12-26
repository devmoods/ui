'use client';

import { OtpInput, SearchInput } from '@devmoods/ui';
import { useState } from 'react';

// Fields that can be filled in before the page is hydrated, by the user or
// by the browser.
export default function Page() {
  const [codes, setCodes] = useState<string[]>([]);
  return (
    <main>
      <OtpInput
        autoFocus
        label="Code"
        length={4}
        onComplete={(code) => setCodes((all) => [...all, code])}
      />
      <output aria-label="Codes">{codes.join(' ')}</output>
      <SearchInput aria-label="Search orders" />
    </main>
  );
}
