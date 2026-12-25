import { Button, Stack, Text } from '../../../index';

export function Toolbar() {
  return (
    <Stack horizontal alignItems="center" justifyContent="space-between">
      <Text as="h3" variant="title3">
        Invoices
      </Text>
      <Stack horizontal inline spacing="s">
        <Button variant="outlined">Export</Button>
        <Button>New</Button>
      </Stack>
    </Stack>
  );
}
