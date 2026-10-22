import { connection } from 'next/server';

import { Kitchen } from '../../components/Kitchen';

export default async function Page() {
  // Render on each request, so "today" in the calendars is the same day on
  // the server and in the browser. Stale "today" is tested in /dates-static.
  await connection();
  return <Kitchen />;
}
