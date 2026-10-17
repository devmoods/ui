// Bugs that were fixed, shown so they can be checked by hand. Each story
// says what to try.
import { type ReactNode, useEffect, useState } from 'react';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Calendar } from './Calendar';
import { Checkbox } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';
import { Combobox } from './Combobox';
import { Counter } from './Counter';
import { DatePicker } from './DatePicker';
import { ErrorBoundary } from './ErrorBoundary';
import { FileInput } from './FileInput';
import { formatCurrency, formatDate } from './format';
import { Stack } from './Layout';
import { NumberInput } from './NumberInput';
import { Rating, useRatingState } from './Rating';
import { Slider } from './Slider';
import { PaginationControls, sorted, usePaginationControls } from './Table';
import { TimePicker } from './TimePicker';
import { useCopyableText } from './useCopyableText';

function Try({ children }: { children: ReactNode }) {
  return <p className="dmk-text-caption1 dmk-text-muted">Try: {children}</p>;
}

function Value({ children }: { children: ReactNode }) {
  return (
    <p className="dmk-text-caption1">
      Value: <code>{children}</code>
    </p>
  );
}

export function CounterDecimals() {
  const [value, setValue] = useState<string | number>(0.1);
  return (
    <Stack style={{ maxWidth: 260 }}>
      <Try>
        type 1.5, -0,5 or 2.05. Press + to get 0.3, not 0.30000000000000004.
      </Try>
      <Counter
        aria-label="Amount"
        value={value}
        step={0.2}
        onChange={(e) => setValue(e.target.value)}
      />
      <Value>{JSON.stringify(value)}</Value>
    </Stack>
  );
}

export function NumberInputComma() {
  const [value, setValue] = useState('');
  return (
    <Stack style={{ maxWidth: 260 }}>
      <Try>type 1,5 (gives 1.5), or 150 and click away (clamped to 100).</Try>
      <NumberInput
        label="Percent (1 to 100)"
        min={1}
        max={100}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <Value>{JSON.stringify(value)}</Value>
    </Stack>
  );
}

export function SliderDefaultValue() {
  return (
    <Stack style={{ maxWidth: 260 }}>
      <Try>drag it. It starts at 20 and moves. Before, it was stuck at 0.</Try>
      <Slider aria-label="Volume" defaultValue={20} />
    </Stack>
  );
}

export function DatePickerTypedDate() {
  const [value, setValue] = useState<Date | null>(new Date(2026, 9, 17));
  return (
    <Stack style={{ maxWidth: 260, paddingBottom: 320 }}>
      <Try>
        replace the date with 2026-12-24 and click somewhere else. Then type foo
        and click away: the old date comes back.
      </Try>
      <DatePicker label="Date" value={value} onChange={setValue} />
      <Value>{value ? formatDate(value) : 'null'}</Value>
    </Stack>
  );
}

export function TimePickerNowWithMax() {
  const [value, setValue] = useState<string | null>(null);
  return (
    <Stack style={{ maxWidth: 260, paddingBottom: 320 }}>
      <Try>
        open it and press Now. The latest allowed time is 08:00, so it picks
        08:00 when it is later than that.
      </Try>
      <TimePicker
        label="Before 08:00"
        max="08:00"
        value={value}
        onChange={setValue}
      />
      <Value>{value ?? 'null'}</Value>
    </Stack>
  );
}

export function CalendarParentRerender() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, []);
  return (
    <Stack>
      <Try>
        go to next month with PageDown. The parent re-renders every second (
        {seconds}s) with a new Date, and the calendar stays where you are.
      </Try>
      <Calendar value={new Date(2026, 9, 17)} />
    </Stack>
  );
}

export function DisabledOptionInGroup() {
  const [value, setValue] = useState<string[]>(['cheese']);
  return (
    <Stack>
      <Try>Ham is disabled and cannot be checked. Before, it could.</Try>
      <CheckboxGroup name="toppings" value={value} onChange={setValue}>
        <Checkbox value="cheese">Cheese</Checkbox>
        <Checkbox value="ham" disabled>
          Ham (sold out)
        </Checkbox>
      </CheckboxGroup>
    </Stack>
  );
}

export function TwoRatings() {
  const first = useRatingState(2);
  const second = useRatingState(4);
  return (
    <Stack>
      <Try>click stars in the second rating. Before, it changed the first.</Try>
      <Rating {...first} />
      <Rating {...second} />
      <Value>
        {first.value} and {second.value}
      </Value>
    </Stack>
  );
}

export function ComboboxNewList() {
  const [value, setValue] = useState('a');
  const [fruits, setFruits] = useState(['apple']);
  return (
    <Stack style={{ maxWidth: 300, paddingBottom: 200 }}>
      <Try>
        open the list, then press the button. Avocado shows up at once. Before,
        you had to type first.
      </Try>
      <Button
        variant="outlined"
        size="s"
        onClick={() => setFruits(['apple', 'avocado', 'banana'])}
      >
        Load more fruits
      </Button>
      <Combobox value={value} onChange={setValue} suggestions={fruits} />
    </Stack>
  );
}

export function FileInputDrop() {
  const [names, setNames] = useState<string[]>([]);
  return (
    <Stack style={{ maxWidth: 400 }}>
      <Try>
        drop an image (ignored, only PDF is accepted) or two PDFs (ignored, only
        one is allowed). Pick the same file twice: it counts both times.
      </Try>
      <FileInput
        accept=".pdf"
        onChange={(files) =>
          setNames((prev) => [...prev, ...Array.from(files, (f) => f.name)])
        }
      >
        <div style={{ padding: 24, border: '1px dashed var(--colors-border)' }}>
          Drop a PDF here, or click
        </div>
      </FileInput>
      <Value>{names.join(', ') || 'no files yet'}</Value>
    </Stack>
  );
}

export function CopyText() {
  const { isCopied, onCopy } = useCopyableText('Hello from @devmoods/ui');
  return (
    <Stack alignItems="flex-start">
      <Try>
        press the button. It only says Copied! when copying worked, also without
        the clipboard API (plain http).
      </Try>
      <Button variant="outlined" onClick={onCopy}>
        {isCopied ? 'Copied!' : 'Copy text'}
      </Button>
    </Stack>
  );
}

const allItems = Array.from({ length: 50 }, (_, i) => `Item ${i + 1}`);

export function PaginationWhenFiltering() {
  const [filtered, setFiltered] = useState(false);
  const items = filtered ? allItems.slice(0, 7) : allItems;
  const pagination = usePaginationControls(items.length);
  return (
    <Stack>
      <Try>
        go to page 5, then press Filter. You land on the last page that exists.
        Before, you saw an empty page.
      </Try>
      <Button
        variant="outlined"
        size="s"
        onClick={() => setFiltered((f) => !f)}
        style={{ alignSelf: 'flex-start' }}
      >
        {filtered ? 'Show all 50' : 'Filter to 7 items'}
      </Button>
      <ul>
        {pagination.paginate(items).map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <PaginationControls {...pagination.props} />
    </Stack>
  );
}

export function SortingWithNaN() {
  const rows = [10, NaN, 2, null, 1, 25].map((score) => ({ score }));
  return (
    <Stack>
      <Try>NaN and null are last. Before, 10 came before 1 and 2.</Try>
      <Value>
        {sorted(rows, 'score')
          .map((row) => String(row.score))
          .join(', ')}
      </Value>
    </Stack>
  );
}

export function StackMarginY() {
  return (
    // flow-root keeps the margin inside the gray box, so it can be seen.
    <div style={{ background: 'var(--colors-gray-10)', display: 'flow-root' }}>
      <Stack
        marginY="xl"
        style={{ background: 'var(--colors-primary)', color: 'white' }}
        padding="s"
      >
        Stack with marginY=&quot;xl&quot;. The gray space above and below was
        missing before.
      </Stack>
    </div>
  );
}

export function AvatarFixes() {
  return (
    <Stack horizontal alignItems="center">
      <Avatar name="  Kari   Nordmann " />
      <Avatar name="Ola " size={56} style={{ outline: '3px solid orange' }} />
      <Try>
        initials from a name with extra spaces (KN), and the orange outline from
        the style prop. Both were missing before.
      </Try>
    </Stack>
  );
}

function Bomb(): ReactNode {
  throw new Error('Boom');
}

export function ErrorBoundaryTextFallback() {
  return (
    <ErrorBoundary fallback="Something broke, this text is the fallback.">
      <Bomb />
    </ErrorBoundary>
  );
}

export function FormatHelpers() {
  return (
    <Stack>
      <Value>
        formatDate(&apos;2024-01-15&apos;) = {formatDate('2024-01-15')}
      </Value>
      <Value>
        formatDate(&apos;not a date&apos;) = &quot;{formatDate('not a date')}
        &quot; (crashed before)
      </Value>
      <Value>formatCurrency(1234.5) = {formatCurrency(1234.5)}</Value>
      <Try>
        west of UTC, the first one showed 2024-01-14 before. Set your computer
        to New York time to see it.
      </Try>
    </Stack>
  );
}
