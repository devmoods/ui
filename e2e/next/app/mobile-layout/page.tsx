'use client';

import {
  ResponsiveMobileAppHeader,
  ResponsiveMobileAppLayout,
} from '@devmoods/ui';

// A phone layout page, taller than the window.
export default function Page() {
  return (
    <ResponsiveMobileAppLayout
      header={
        <ResponsiveMobileAppHeader title="Acme">
          <strong>Acme</strong>
        </ResponsiveMobileAppHeader>
      }
    >
      {Array.from({ length: 60 }, (_, i) => (
        <p key={i}>Line {i + 1}</p>
      ))}
    </ResponsiveMobileAppLayout>
  );
}
