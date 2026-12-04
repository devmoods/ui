'use client';

import { Avatar, Image, Stack } from '@devmoods/ui';

export default function Page() {
  return (
    <Stack padding="m" spacing="m">
      <Image id="ok" src="/test.png" alt="Loads" style={{ width: 64 }} />
      <Image
        id="broken"
        src="/missing.png"
        alt="Broken"
        fallback="/test.png"
        style={{ width: 64 }}
      />
      <Avatar id="avatar" name="Kari Nordmann" src="/test.png" size={64} />
      <Avatar
        id="avatar-broken"
        name="Ola Nordmann"
        src="/missing.png"
        size={64}
      />
    </Stack>
  );
}
