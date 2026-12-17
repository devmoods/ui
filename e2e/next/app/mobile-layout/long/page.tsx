'use client';

import {
  ResponsiveMobileAppHeader,
  ResponsiveMobileAppLayout,
} from '@devmoods/ui';

// A title that wraps on a narrow phone.
export default function Page() {
  return (
    <ResponsiveMobileAppLayout
      header={
        <ResponsiveMobileAppHeader title="Notification settings">
          {null}
        </ResponsiveMobileAppHeader>
      }
    >
      <p id="first-line">First line</p>
    </ResponsiveMobileAppLayout>
  );
}
