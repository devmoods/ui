import { Stack } from '@devmoods/ui';

import { FormValues, OptionForm } from '../../components/FormValues';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return (
    <Stack padding="m" spacing="m">
      <FormValues />
      <output aria-label="Sent">{JSON.stringify(await searchParams)}</output>
      <OptionForm />
    </Stack>
  );
}
