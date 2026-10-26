// A Server Component that uses the LinkButton example from llms.txt, a
// 'use client' file with `<Button as={Link}>` (#23).
import { Button, Stack } from '@devmoods/ui';

import { LinkButton } from '../../examples/LinkButton';

export default function Page() {
  return (
    <Stack spacing="m" padding="m">
      <LinkButton href="/server">To the server page</LinkButton>
      <Button as="a" href="/server" id="plain-link">
        Plain link
      </Button>
    </Stack>
  );
}
