import { connection } from 'next/server';

import { Calendars } from '../../components/Calendars';

// Rendered on each request, in the time zone of the server (#20).
export default async function Page() {
  await connection();
  return <Calendars />;
}
