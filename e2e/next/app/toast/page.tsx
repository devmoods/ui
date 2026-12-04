'use client';

import { Button, Stack, useToast } from '@devmoods/ui';

// A toast that closes after one second, and room below it, so a press on the
// toast can be let go outside it (#202).
export default function Page() {
  const toast = useToast();
  return (
    <Stack spacing="m" padding="m" style={{ minHeight: '100vh' }}>
      <Button
        onClick={() =>
          toast({
            title: 'Changes saved',
            description: 'Your shop page is updated.',
            duration: 1000,
          })
        }
      >
        Show a toast
      </Button>
    </Stack>
  );
}
