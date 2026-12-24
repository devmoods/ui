import { Stack } from '@devmoods/ui';

import { DateForm } from '../../components/DateForm';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return (
    <Stack padding="m" spacing="m">
      <DateForm />
      <output aria-label="Sent">{JSON.stringify(await searchParams)}</output>
    </Stack>
  );
}
