'use client';

import {
  Button,
  Calendar,
  DatePicker,
  DateRangePicker,
  RelativeTime,
} from '@devmoods/ui';
import { useState } from 'react';

// The same objects in every render, like from an app that keeps its data.
const date = new Date('2026-10-20T00:30:00Z');
const range = { start: date, end: new Date('2026-10-25T00:30:00Z') };
const keepDate = () => {};

export default function Page() {
  const [, setRenders] = useState(0);
  const [sent, setSent] = useState('');
  const [picked, setPicked] = useState<Date | null>(null);
  return (
    <main>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSent(Array.from(data.values()).join(' '));
        }}
      >
        <DatePicker label="Day" name="day" value={date} onChange={keepDate} />
        <DateRangePicker
          label="Trip"
          startName="from"
          endName="to"
          value={range}
          onChange={keepDate}
        />
        <Button type="submit">Send</Button>
      </form>
      <p data-testid="sent">{sent}</p>
      <RelativeTime data-testid="time" date={date} locale="en" />
      <Calendar value={picked ?? date} onChange={setPicked} />
      <p data-testid="picked">{picked?.toDateString()}</p>
      <Button onClick={() => setRenders((count) => count + 1)}>Render</Button>
    </main>
  );
}
