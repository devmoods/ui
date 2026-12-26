import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Profiler, useState } from 'react';

import { LocaleProvider } from './LocaleProvider';
import { MobileNavigationStack } from './MobileNavigationStack';
import { Modal } from './Modal';
import { Panel } from './Panel';
import { watchDialogEscape } from './testDialogEscape';
import { createTheme } from './theme';
import { ThemeScope } from './ThemeScope';
import { TimePicker } from './TimePicker';
import { Playground, TableBooking } from './TimePicker.stories';

function Controlled({
  onChange,
  initialValue = '09:30',
  ...props
}: Omit<React.ComponentProps<typeof TimePicker>, 'value' | 'label'> & {
  initialValue?: string | null;
}) {
  const [value, setValue] = useState<string | null>(initialValue);
  return (
    <TimePicker
      {...props}
      label="Time"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

beforeAll(() => {
  // Not implemented in jsdom.
  Element.prototype.scrollIntoView = vi.fn();
});

const columnNames = {
  hours: /^(HH|Hour)$/,
  minutes: 'MM',
  seconds: 'SS',
  period: 'Period',
};

const column = (name: keyof typeof columnNames) =>
  screen.getByRole('listbox', { name: columnNames[name] });

const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

test('<TimePicker /> gives each picker its own ids', async () => {
  const user = userEvent.setup();
  render(
    <>
      <TimePicker label="Start" />
      <TimePicker label="End" />
    </>,
  );

  await user.click(screen.getByLabelText('Start'));
  const startId = column('hours').getAttribute('aria-labelledby');
  await user.click(screen.getByLabelText('End'));
  const endId = column('hours').getAttribute('aria-labelledby');

  expect(startId).not.toBe(endId);
});

test('<TimePicker /> keeps focus in the input when clicked, so you can type', async () => {
  render(<Controlled />);
  const input = screen.getByLabelText('Time');

  await userEvent.click(input);
  await flush();

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(input).toHaveFocus();
});

test('<TimePicker /> keyboard focus stays in the column the user is in', async () => {
  render(<Controlled />);

  await userEvent.click(screen.getByLabelText('Time'));
  await userEvent.keyboard('{ArrowDown}');
  await flush();

  expect(column('hours')).toContainElement(
    document.activeElement as HTMLElement,
  );

  await userEvent.keyboard('{ArrowRight}');
  await flush();

  expect(column('minutes')).toContainElement(
    document.activeElement as HTMLElement,
  );
  expect(document.activeElement).toHaveTextContent('30');

  await userEvent.keyboard('{ArrowDown}');
  await flush();

  expect(column('minutes')).toContainElement(
    document.activeElement as HTMLElement,
  );
  expect(document.activeElement).toHaveTextContent('31');
});

test('<TimePicker /> opens again after Escape when tabbing back in', async () => {
  render(
    <>
      <Controlled />
      <button type="button">Elsewhere</button>
    </>,
  );
  const input = screen.getByLabelText('Time');

  await userEvent.click(input);

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await userEvent.keyboard('{Escape}');

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(input).toHaveFocus();

  await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }));
  await userEvent.tab({ shift: true });

  expect(input).toHaveFocus();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

describe('<TimePicker /> Now', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 17, 22, 7, 42));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    ['inside the limits', {}, '22:07'],
    ['after max', { max: '17:00' }, '17:00'],
    ['before min', { min: '23:00' }, '23:00'],
  ])('uses the current time %s', async (_, limits, expected) => {
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} {...limits} />);

    await userEvent.click(screen.getByLabelText('Time'));
    await userEvent.click(screen.getByRole('button', { name: 'Now' }));

    expect(onChange).toHaveBeenCalledWith(expected);
  });

  test.each([
    ['before a min with seconds', { min: '23:00:30' }, '23:00:30'],
    ['after a max with seconds', { max: '17:00:15' }, '17:00:15'],
    // A step that would never get to the next option counts as 60.
    ['with step 0', { step: 0 }, '22:07:42'],
    ['with a step below 0', { step: -5 }, '22:07:42'],
    ['with step NaN', { step: NaN }, '22:07:42'],
  ])('uses the current time %s', async (_, props, expected) => {
    const onChange = vi.fn();
    render(
      <TimePicker label="Time" onChange={onChange} showSeconds {...props} />,
    );

    await userEvent.click(screen.getByLabelText('Time'));
    await userEvent.click(screen.getByRole('button', { name: 'Now' }));

    expect(onChange).toHaveBeenCalledWith(expected);
  });

  test('rounds the seconds to the step', async () => {
    const onChange = vi.fn();
    render(
      <TimePicker label="Time" onChange={onChange} showSeconds step={15} />,
    );

    await userEvent.click(screen.getByLabelText('Time'));
    await userEvent.click(screen.getByRole('button', { name: 'Now' }));

    expect(onChange).toHaveBeenCalledWith('22:07:30');
  });
});

const option = (
  name: 'hours' | 'minutes' | 'seconds' | 'period',
  text: string,
) => within(column(name)).getByRole('option', { name: text });

const clockButton = () => screen.getByRole('button', { name: 'Choose time' });

describe('<TimePicker /> display', () => {
  test('shows the value in 24-hour format', () => {
    render(<TimePicker label="Time" value="09:05" />);

    expect(screen.getByLabelText('Time')).toHaveValue('09:05');
  });

  test('shows seconds when asked', () => {
    render(<TimePicker label="Time" value="09:05:07" showSeconds />);

    expect(screen.getByLabelText('Time')).toHaveValue('09:05:07');
  });

  test.each([
    ['00:15', '12:15 AM'],
    ['12:00', '12:00 PM'],
    ['18:30', '6:30 PM'],
  ])('shows %s as %s in 12-hour format', (value, expected) => {
    render(<TimePicker label="Time" value={value} use12Hour />);

    expect(screen.getByLabelText('Time')).toHaveValue(expected);
  });

  test.each([
    ['empty', ''],
    ['without minutes', '9'],
    ['not a number', 'aa:bb'],
    ['out of range', '25:00'],
    ['bad seconds', '10:00:99'],
  ])('shows nothing when the value is %s', (_, value) => {
    render(<TimePicker label="Time" value={value} />);

    expect(screen.getByLabelText('Time')).toHaveValue('');
  });

  test('follows a new value from the parent', () => {
    const { rerender } = render(<TimePicker label="Time" value="09:00" />);
    rerender(<TimePicker label="Time" value="14:45" />);

    expect(screen.getByLabelText('Time')).toHaveValue('14:45');

    rerender(<TimePicker label="Time" value="08:00" />);

    expect(screen.getByLabelText('Time')).toHaveValue('08:00');

    rerender(<TimePicker label="Time" value={null} />);

    expect(screen.getByLabelText('Time')).toHaveValue('');
  });

  test('forwards the ref to the input', () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<TimePicker label="Time" ref={ref} />);

    expect(ref.current).toBe(screen.getByLabelText('Time'));
  });
});

describe('<TimePicker /> typing', () => {
  test.each([
    ['14:30', '14:30'],
    ['2:30 pm', '14:30'],
    ['12 am', '00:00'],
    ['12p', '12:00'],
    ['9a', '09:00'],
    ['7.15', '07:15'],
    ['14:', '14:00'],
    ['14.', '14:00'],
    ['2:30:', '02:30'],
    ['2: pm', '14:00'],
    ['2:30 P.M.', '14:30'],
    ['2:30 p. m.', '14:30'],
    ['pm 2:30', '14:30'],
    ['AM12:05', '00:05'],
    [' 9 : 15 ', '09:15'],
  ])('reads "%s" as %s on blur', async (typed, expected) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.type(input, typed);
    await user.tab();

    expect(onChange).toHaveBeenCalledWith(expected);
  });

  test('keeps seconds when they are shown', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} showSeconds />);
    const input = screen.getByLabelText('Time');

    await user.type(input, '10:20:30{Enter}');

    expect(onChange).toHaveBeenCalledWith('10:20:30');
  });

  test('updates the picker after typing in 12-hour format', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} use12Hour />);
    const input = screen.getByLabelText('Time');

    await user.type(input, '3:45 pm{Enter}');

    expect(onChange).toHaveBeenCalledWith('15:45');

    await user.click(input);

    expect(option('hours', '3')).toHaveAttribute('aria-selected', 'true');
    expect(option('period', 'PM')).toHaveAttribute('aria-selected', 'true');

    await user.clear(input);
    await user.type(input, '9 am{Enter}');

    expect(option('hours', '9')).toHaveAttribute('aria-selected', 'true');
    expect(option('period', 'AM')).toHaveAttribute('aria-selected', 'true');

    await user.clear(input);
    await user.type(input, '12:10 am{Enter}');

    expect(option('hours', '12')).toHaveAttribute('aria-selected', 'true');
  });

  test.each([
    ['nonsense', 'abc'],
    ['too many parts', '1:2:3:4'],
    ['13 pm', '13 pm'],
    ['0 am', '0 am'],
    ['out of range', '24:00'],
    ['bad seconds', '10:00:61'],
    ['bad minutes', '10:xx'],
    ['an unknown period', '2:30 xm'],
    ['a period on both sides', 'am 2:30 pm'],
    ['letters after the time', '14:30x'],
    ['a space in the time', '2 30'],
    ['only a period', 'pm'],
    ['a sign', '+14:30'],
    ['two colons at the end', '14::'],
  ])('throws away %s and shows the old value', async (_, typed) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" value="08:00" onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.type(input, typed);

    expect(input).toHaveValue(typed);

    await user.tab();

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('08:00');
  });

  test.each([
    ['emptied', ''],
    ['only spaces', '   '],
  ])('clears the value when the field is %s', async (_, typed) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    if (typed) {
      await user.type(input, typed);
    }
    await user.tab();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
  });

  test('clears the value with Enter in an emptied field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
    expect(input).toHaveValue('');

    // Blur does not clear again. The field stays empty, and a new time can
    // be typed.
    await user.tab();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('');

    await user.type(input, '11:15{Enter}');

    expect(input).toHaveValue('11:15');
  });

  test('clears once when the field is emptied and Clear is clicked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
    expect(input).toHaveValue('');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('throws away a time outside min and max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker
        label="Time"
        value="10:00"
        min="09:00"
        max="17:00"
        onChange={onChange}
      />,
    );
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.type(input, '18:00');
    await user.tab();

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('10:00');
  });

  test('blur without typing does nothing', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onChange} />);
    await user.click(screen.getByLabelText('Time'));
    await user.tab();

    expect(onChange).not.toHaveBeenCalled();
  });

  test('Escape throws away what was typed and closes the picker', async () => {
    const user = userEvent.setup();
    const onKeyDown = vi.fn();
    render(<TimePicker label="Time" value="10:00" onKeyDown={onKeyDown} />);
    const input = screen.getByLabelText('Time');

    await user.click(input);
    await user.clear(input);
    await user.type(input, '11');
    onKeyDown.mockClear();
    await user.keyboard('{Escape}');

    expect(input).toHaveValue('10:00');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onKeyDown).toHaveBeenCalledTimes(1);

    // The input still has focus, so a click opens the picker again.
    await user.click(input);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test.each([
    ['rounds down', '10:07', '10:00'],
    ['rounds up', '10:08', '10:15'],
    ['rounds up into the next hour', '10:53', '11:00'],
    ['keeps a time on the step', '10:30', '10:30'],
  ])(
    'a typed time not on the step %s to the nearest step',
    async (_, typed, saved) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <Controlled initialValue="09:00" onChange={onChange} step={900} />,
      );
      const input = screen.getByLabelText('Time');

      await user.click(input);
      await user.keyboard(`{Control>}a{/Control}${typed}{Enter}`);

      expect(onChange).toHaveBeenLastCalledWith(saved);
      expect(input).toHaveValue(saved);

      // The picker shows the saved time as picked.
      await user.keyboard('{Escape}{ArrowDown}');
      const minute = saved.slice(3);

      expect(option('minutes', minute)).toHaveAttribute(
        'aria-selected',
        'true',
      );
    },
  );

  test('a typed time not on the step goes to the nearest step inside min and max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Controlled
        initialValue="10:00"
        onChange={onChange}
        step={900}
        min="09:10"
        max="17:00"
      />,
    );
    const input = screen.getByLabelText('Time');

    await user.click(input);
    await user.keyboard('{Control>}a{/Control}09:11{Enter}');

    expect(onChange).toHaveBeenLastCalledWith('09:15');
  });

  test('rounds typed seconds to the step', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Controlled
        initialValue="10:00:00"
        onChange={onChange}
        step={15}
        showSeconds
      />,
    );
    const input = screen.getByLabelText('Time');

    await user.click(input);
    await user.keyboard('{Control>}a{/Control}10:20:20{Enter}');

    expect(onChange).toHaveBeenLastCalledWith('10:20:15');
  });

  test('keeps a typed time when no step is inside min and max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Controlled
        initialValue={null}
        onChange={onChange}
        step={900}
        min="10:05"
        max="10:10"
      />,
    );
    const input = screen.getByLabelText('Time');

    await user.click(input);
    await user.keyboard('10:07{Enter}');

    expect(onChange).toHaveBeenLastCalledWith('10:07');
  });
});

describe('<TimePicker /> in other languages', () => {
  test.each([
    ['en-US', '2:30 PM'],
    ['ko-KR', '오후 2:30'],
    ['zh-TW', '下午2:30'],
    ['ar-EG', '2:30 م'],
    ['hi-IN', '2:30 pm'],
    ['es-MX', '2:30 p.m.'],
    ['nb-NO', '14:30'],
  ])('shows 14:30 in %s as %s', (locale, expected) => {
    render(
      <LocaleProvider locale={locale}>
        <TimePicker label="Time" value="14:30" />
      </LocaleProvider>,
    );

    expect(screen.getByLabelText('Time')).toHaveValue(expected);
  });

  test('uses the names of the locale with use12Hour', () => {
    render(<TimePicker label="Time" value="09:05" locale="nb" use12Hour />);

    expect(screen.getByLabelText('Time')).toHaveValue('9:05 a.m.');
  });

  test('uses AM and PM when the locale has no names for them', () => {
    const spy = vi
      .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
      .mockReturnValue([
        { type: 'hour', value: '2' },
        { type: 'literal', value: ':' },
        { type: 'minute', value: '30' },
      ]);
    // The names are cached per locale, so this uses a tag no other test
    // uses. Its cache entry is fake from here on.
    render(<TimePicker label="Time" value="14:30" locale="en-ZZ" use12Hour />);
    spy.mockRestore();

    expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');
  });

  test('puts seconds before the period', () => {
    const { rerender } = render(
      <TimePicker label="Time" value="14:30:15" locale="ko-KR" showSeconds />,
    );

    expect(screen.getByLabelText('Time')).toHaveValue('오후 2:30:15');

    rerender(
      <TimePicker label="Time" value="14:30:15" locale="en-US" showSeconds />,
    );

    expect(screen.getByLabelText('Time')).toHaveValue('2:30:15 PM');
  });

  test('shows the names of the locale in the period list', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled locale="ko-KR" onChange={onChange} />);
    await user.click(screen.getByLabelText('Time'));

    expect(
      within(column('period'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['오전', '오후']);

    await user.click(option('period', '오후'));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('21:30');
    expect(screen.getByLabelText('Time')).toHaveValue('오후 9:30');
  });

  test.each([
    ['ko-KR', '오전 9:15', '09:15'],
    ['ko-KR', '오후9:15', '21:15'],
    ['ko-KR', '9:15 PM', '21:15'],
    ['zh-TW', '下午2:30', '14:30'],
    ['ar-EG', '2:30 م', '14:30'],
    ['ar-EG', '2:30 \u200fص', '02:30'],
    ['es-MX', '2:30 p. m.', '14:30'],
    ['es-MX', '2:30 PM', '14:30'],
    ['es-MX', '14:30', '14:30'],
  ])('reads typed text in %s: "%s" is %s', async (locale, typed, expected) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} locale={locale} />);

    await user.type(screen.getByLabelText('Time'), typed);
    await user.tab();

    expect(onChange).toHaveBeenCalledWith(expected);
  });
});

describe('<TimePicker /> opening and closing', () => {
  test('calls the user onFocus and onClick', async () => {
    const user = userEvent.setup();
    const onFocus = vi.fn();
    const onClick = vi.fn();
    render(<TimePicker label="Time" onFocus={onFocus} onClick={onClick} />);
    const input = screen.getByLabelText('Time');

    await user.click(input);

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', { name: 'Time picker' })).toBeVisible();
  });

  test('onClick with preventDefault keeps the picker closed', async () => {
    const user = userEvent.setup();
    render(
      <TimePicker label="Time" onClick={(event) => event.preventDefault()} />,
    );
    const input = screen.getByLabelText('Time');

    // Focus opens it. After Escape, a click on the focused field would
    // open it again.
    await user.click(input);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(input);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('calls the user onBlur when the field loses focus', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(
      <>
        <TimePicker label="Time" onBlur={onBlur} />
        <button type="button">Other</button>
      </>,
    );

    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Other' }));

    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onBlur.mock.calls[0][0].target).toBe(screen.getByLabelText('Time'));
  });

  test('saves typed text and calls the user onBlur', async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    const onChange = vi.fn();
    render(<TimePicker label="Time" onBlur={onBlur} onChange={onChange} />);

    await user.type(screen.getByLabelText('Time'), '14:30');
    await user.tab();

    expect(onChange).toHaveBeenCalledWith('14:30');
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  test('Enter opens the picker and moves focus to the hours', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" value="10:00" />);

    await user.tab();
    await user.keyboard('{Enter}');
    await flush();

    expect(option('hours', '10')).toHaveFocus();
  });

  test('the clock button opens and closes the picker', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" value="10:00" />);

    await user.click(clockButton());
    await flush();

    expect(option('hours', '10')).toHaveFocus();

    await user.click(clockButton());

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('closes on a click outside, not on a click inside', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TimePicker label="Time" />
        <p>Outside</p>
      </>,
    );
    await user.click(screen.getByLabelText('Time'));

    await user.click(option('hours', '05'));
    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByText('Outside'));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('stays open on a press outside that is not a click, like a scroll', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <TimePicker label="Time" value="10:00" onChange={onChange} />
        <p>Outside</p>
      </>,
    );
    const input = screen.getByLabelText('Time');
    const outside = screen.getByText('Outside');

    await user.clear(input);
    await user.type(input, '14:30');

    // The browser takes over the finger to scroll. Safari on iPhone also
    // gives no click for a tap on plain text.
    fireEvent.pointerDown(outside, { pointerType: 'touch' });
    fireEvent.pointerCancel(outside, { pointerType: 'touch' });
    await flush();

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveValue('14:30');
    expect(onChange).not.toHaveBeenCalled();
  });

  test.each([
    ['the clock button', clockButton],
    ['a click outside', () => screen.getByText('Outside')],
  ])(
    '%s saves text typed before focus moved into the picker',
    async (_, target) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <>
          <Controlled onChange={onChange} />
          <p>Outside</p>
        </>,
      );
      const input = screen.getByLabelText('Time');

      await user.clear(input);
      await user.type(input, '14:30');
      await user.keyboard('{ArrowDown}');
      await flush();

      expect(onChange).not.toHaveBeenCalled();

      await user.click(target());

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(onChange.mock.calls).toEqual([['14:30']]);
      expect(input).toHaveValue('14:30');
    },
  );

  test('typed text left by a pick with a finger is not saved later', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <Controlled onChange={onChange} />
        <p>Outside</p>
      </>,
    );
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.type(input, '14:30');

    // A finger on OK leaves focus alone, so the field gets no focus event.
    await user.pointer({
      keys: '[TouchA]',
      target: screen.getByRole('button', { name: 'OK' }),
    });

    expect(onChange.mock.calls).toEqual([['09:30']]);

    await user.click(clockButton());
    await flush();
    await user.click(screen.getByText('Outside'));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue('09:30');
  });

  // Focus stays in the field, so no blur ends the press.
  describe.each([
    ['a finger scrolled the times', true],
    ['a press that did not move focus', false],
  ])('after %s', (_, canceled) => {
    const renderPressed = async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(
        <>
          <Controlled onChange={onChange} />
          <input aria-label="Note" />
        </>,
      );
      const input = screen.getByLabelText('Time');

      await user.click(input);
      fireEvent.pointerDown(option('hours', '10'), { pointerType: 'touch' });

      if (canceled) {
        fireEvent.pointerCancel(option('hours', '10'), {
          pointerType: 'touch',
        });
      }

      return { user, onChange, input };
    };

    test('Tab saves typed text', async () => {
      const { user, onChange, input } = await renderPressed();

      await user.clear(input);
      await user.type(input, '14:30');
      await user.tab();

      expect(onChange.mock.calls).toEqual([['14:30']]);
    });

    test('text typed after Escape is saved when focus leaves the field', async () => {
      const { user, onChange, input } = await renderPressed();

      await user.keyboard('{Escape}');
      await user.clear(input);
      // Not `type`, as its click opens the picker again.
      await user.keyboard('14:30');

      expect(screen.queryByRole('dialog')).toBeNull();

      await user.click(screen.getByLabelText('Note'));

      expect(onChange.mock.calls).toEqual([['14:30']]);
    });
  });

  test('does not scroll the page when it moves focus to the times', async () => {
    const user = userEvent.setup();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    onTestFinished(() => focus.mockRestore());
    const scrollIntoView = vi.mocked(Element.prototype.scrollIntoView);

    render(<Controlled />);
    scrollIntoView.mockClear();

    await user.click(clockButton());
    await flush();

    const hour = option('hours', '09');

    expect(hour).toHaveFocus();
    expect(focus.mock.calls[focus.mock.contexts.indexOf(hour)]).toEqual([
      { preventScroll: true },
    ]);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  test('closes when Tab moves focus to the next field', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TimePicker label="Time" value="10:00" />
        <input aria-label="Note" />
      </>,
    );

    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.tab();

    expect(screen.getByLabelText('Note')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Tab goes past the picker when the field is the last one', async () => {
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <TimePicker label="Time" value="10:00" />
      </>,
    );

    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.tab();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Time')).not.toHaveFocus();
  });

  test('closes when focus moves to a field that stops the focus event', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TimePicker label="Time" value="10:00" />
        <input aria-label="Note" onFocus={(e) => e.stopPropagation()} />
      </>,
    );
    const note = screen.getByLabelText('Note');

    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    act(() => note.focus());

    expect(note).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('closes when the field turns disabled, and opens again after', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TimePicker label="Time" value="10:00" />);

    await user.click(clockButton());
    await flush();

    expect(option('hours', '10')).toHaveFocus();

    rerender(<TimePicker label="Time" value="10:00" disabled />);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(clockButton()).toBeDisabled();

    rerender(<TimePicker label="Time" value="10:00" />);
    await user.tab();

    expect(screen.getByLabelText('Time')).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('Enter in a form opens the picker or saves the time, and does not submit (#195)', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    const onChange = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <Controlled onChange={onChange} />
        <button type="submit">Send</button>
      </form>,
    );
    const input = screen.getByLabelText('Time');

    await user.click(input);
    await user.keyboard('{Escape}{Enter}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await user.clear(input);
    await user.type(input, '11:15{Enter}');

    expect(onChange).toHaveBeenLastCalledWith('11:15');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('onKeyDown with preventDefault stops the keys of the field (#195)', async () => {
    const user = userEvent.setup();
    let armed = false;
    render(
      <TimePicker
        label="Time"
        value="10:00"
        onKeyDown={(event) => {
          if (armed) {
            event.preventDefault();
          }
        }}
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    armed = true;
    await user.keyboard('{Escape}');

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    armed = false;
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();

    armed = true;
    await user.keyboard('{ArrowDown}');

    expect(screen.queryByRole('dialog')).toBeNull();

    await user.keyboard('{Enter}');

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('typing and clicking OK does not emit onChange twice from blur', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onChange} />);

    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.clear(input);
    await user.type(input, '11:30');
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('clicking multiple options in the popover does not leave a stale flag that skips a later Tab commit', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onChange} />);

    const input = screen.getByLabelText('Time');
    await user.click(input);
    const hours = screen.getByRole('listbox', { name: 'HH' });
    const minutes = screen.getByRole('listbox', { name: 'MM' });
    await user.click(within(hours).getByRole('option', { name: '12' }));
    await user.click(within(minutes).getByRole('option', { name: '15' }));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('12:15');

    onChange.mockClear();
    await user.clear(input);
    await user.type(input, '14:30');
    await user.tab();

    expect(onChange).toHaveBeenCalledWith('14:30');
  });

  test('Now button is disabled and does not commit when no step fits in [min, max]', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker
        label="Time"
        value={null}
        step={900}
        min="10:05"
        max="10:10"
        onChange={onChange}
      />,
    );

    await user.click(screen.getByLabelText('Time'));
    const nowButton = screen.getByRole('button', { name: 'Now' });

    expect(nowButton).toBeDisabled();

    await user.click(nowButton);

    expect(onChange).not.toHaveBeenCalled();
  });

  test('switching to readOnly discards unsaved typed text so blur does not emit onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <TimePicker label="Time" value="10:00" onChange={onChange} />,
    );

    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.clear(input);
    await user.type(input, '11:30');

    rerender(
      <TimePicker label="Time" value="10:00" readOnly onChange={onChange} />,
    );
    await user.tab();

    expect(onChange).not.toHaveBeenCalled();
  });

  test('a parent that cancels a key in capture stops the keys of the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <div
        onKeyDownCapture={(event) => {
          if (event.key === 'Enter' || event.key === 'ArrowDown') {
            event.preventDefault();
          }
        }}
      >
        <Controlled onChange={onChange} />
      </div>,
    );
    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.keyboard('{Escape}{ArrowDown}');

    expect(screen.queryByRole('dialog')).toBeNull();

    await user.keyboard('{Enter}');

    expect(screen.queryByRole('dialog')).toBeNull();

    // A typed time is not saved either.
    await user.clear(input);
    await user.type(input, '11:15{Enter}');

    expect(onChange).not.toHaveBeenCalled();
  });

  test('a read-only field does not open the picker (#194)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <TimePicker label="Time" value="10:00" onChange={onChange} />,
    );
    await user.click(clockButton());
    await flush();

    expect(screen.getByRole('dialog')).toBeInTheDocument();

    rerender(
      <TimePicker label="Time" value="10:00" onChange={onChange} readOnly />,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(clockButton()).toBeDisabled();

    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.keyboard('{ArrowDown}{Enter}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  test('Shift+Tab in the hours goes back to the input, not the page after it', async () => {
    const user = userEvent.setup();
    render(
      <>
        <TimePicker label="Time" value="10:00" />
        <input aria-label="Note" />
      </>,
    );

    await user.click(clockButton());
    await flush();

    expect(option('hours', '10')).toHaveFocus();

    await user.tab({ shift: true });

    expect(screen.getByLabelText('Time')).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('Tab from OK closes the picker, and the next Tab goes on', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <TimePicker label="Time" value="10:00" onChange={onChange} />
        <input aria-label="Note" />
      </>,
    );
    const input = screen.getByLabelText('Time');

    await user.click(clockButton());
    await flush();
    await user.click(option('hours', '11'));
    act(() => screen.getByRole('button', { name: 'OK' }).focus());

    await user.tab();

    expect(input).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    // The hour that was not saved is gone when the picker opens again.
    await user.keyboard('{ArrowDown}');
    await flush();

    expect(option('hours', '10')).toHaveFocus();
    expect(option('hours', '10')).toHaveAttribute('aria-selected', 'true');
    expect(option('minutes', '00')).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Escape}');
    await user.tab();

    expect(screen.getByLabelText('Note')).toHaveFocus();
  });

  test('Tab from OK saves a typed time, and not the time picked in the columns', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <Controlled initialValue="23:58" onChange={onChange} />
        <input aria-label="Note" />
      </>,
    );
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.type(input, '17:45');
    await user.keyboard('{ArrowDown}');
    await flush();
    await user.keyboard('{ArrowUp}');
    await flush();

    expect(option('hours', '22')).toHaveFocus();

    act(() => screen.getByRole('button', { name: 'OK' }).focus());
    await user.tab();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
    expect(input).toHaveValue('17:45');
    expect(onChange.mock.calls).toEqual([['17:45']]);

    // The saved time is picked when the picker opens again.
    await user.keyboard('{ArrowDown}');
    await flush();

    expect(option('hours', '17')).toHaveFocus();
    expect(option('hours', '17')).toHaveAttribute('aria-selected', 'true');
    expect(option('minutes', '45')).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Escape}');
    await user.tab();

    expect(screen.getByLabelText('Note')).toHaveFocus();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('Tab from Clear saves a typed time when no time can be picked', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Controlled min="10:05" max="10:10" step={1800} onChange={onChange} />,
    );
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.type(input, '10:07');
    await user.keyboard('{ArrowDown}');
    await flush();

    expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus();

    await user.tab();

    expect(input).toHaveFocus();
    expect(onChange.mock.calls).toEqual([['10:07']]);
  });

  test('a view on top closes the picker and saves a typed time', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const views = [
      { key: 'home', content: <Controlled onChange={onChange} /> },
      { key: 'next', content: <p>Next</p> },
    ];
    const { rerender } = render(
      <MobileNavigationStack views={views.slice(0, 1)} onBack={() => {}} />,
    );
    const input = screen.getByLabelText('Time');

    await user.clear(input);
    await user.type(input, '14:30');
    await user.keyboard('{ArrowDown}');
    await flush();

    expect(onChange).not.toHaveBeenCalled();

    rerender(<MobileNavigationStack views={views} onBack={() => {}} />);
    await flush();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange.mock.calls).toEqual([['14:30']]);
  });

  test('Shift+Tab from OK stays in the picker', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" value="10:00" />);

    await user.click(clockButton());
    await flush();
    act(() => screen.getByRole('button', { name: 'OK' }).focus());

    await user.tab({ shift: true });

    expect(screen.getByRole('button', { name: 'Now' })).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('other keys outside the input do not close it', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" />);
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('a');

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('Escape in the columns closes and gives focus back to the input', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" value="10:00" />);
    const input = screen.getByLabelText('Time');

    await user.tab();
    await user.keyboard('{ArrowDown}');
    await flush();

    expect(option('hours', '10')).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
  });

  test('Enter in the columns saves the time and gives focus back to the input', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.tab();
    await user.keyboard('{ArrowDown}');
    await flush();

    expect(option('hours', '09')).toHaveFocus();

    await user.keyboard('{ArrowDown}{Enter}');

    expect(onChange).toHaveBeenCalledWith('10:30');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
    expect(input).toHaveValue('10:30');

    // Focus came back without opening the picker again.
    await flush();

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test.each([
    ['OK', '09:30'],
    ['Now', expect.stringMatching(/^\d\d:\d\d$/)],
    ['Clear', null],
  ])(
    '%s with the keyboard gives focus back to the input',
    async (name, expected) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<Controlled onChange={onChange} />);
      const input = screen.getByLabelText('Time');

      await user.tab();
      await user.keyboard('{ArrowDown}');
      await flush();
      act(() => screen.getByRole('button', { name }).focus());

      await user.keyboard('{Enter}');

      expect(onChange).toHaveBeenCalledWith(expected);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(input).toHaveFocus();

      await flush();

      expect(screen.queryByRole('dialog')).toBeNull();
    },
  );

  test('OK with the mouse gives focus back to the input', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const input = screen.getByLabelText('Time');

    await user.click(clockButton());
    await flush();
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
  });

  test('OK with a touch does not focus the input, so no keyboard opens', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    await user.click(clockButton());
    await flush();
    await user.pointer({
      keys: '[TouchA]',
      target: screen.getByRole('button', { name: 'OK' }),
    });

    expect(onChange).toHaveBeenCalledWith('09:30');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).not.toHaveFocus();
  });

  test('OK with a pen does not focus the input either', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const input = screen.getByLabelText('Time');

    await user.click(clockButton());
    await flush();
    const ok = screen.getByRole('button', { name: 'OK' });
    fireEvent.pointerDown(ok, { pointerType: 'pen' });
    act(() => {
      fireEvent.click(ok);
    });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).not.toHaveFocus();
  });

  test('a key after a touch gives focus back to the input again', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const input = screen.getByLabelText('Time');

    await user.click(clockButton());
    await flush();
    await user.pointer({ keys: '[TouchA]', target: option('hours', '10') });
    act(() => option('hours', '10').focus());
    await user.keyboard('{Enter}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
  });

  test('a touch in an earlier picker does not stop focus coming back', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const input = screen.getByLabelText('Time');

    await user.click(clockButton());
    await flush();
    await user.pointer({
      keys: '[TouchA]',
      target: screen.getByRole('button', { name: 'OK' }),
    });

    // A screen reader click sends no pointer or key events.
    await user.click(clockButton());
    await flush();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    });

    expect(input).toHaveFocus();
  });
});

test('<TimePicker /> does not render again when the page scrolls', async () => {
  const user = userEvent.setup();
  const onRender = vi.fn();
  render(
    <Profiler id="picker" onRender={onRender}>
      <TimePicker label="Time" showSeconds />
    </Profiler>,
  );
  const nextFrame = () =>
    act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

  await user.click(screen.getByLabelText('Time'));

  // Ariakit places the popover after a few frames and renders when it is
  // done. Wait until a frame passes without a render.
  await waitFor(async () => {
    onRender.mockClear();
    await nextFrame();
    await nextFrame();

    expect(onRender).not.toHaveBeenCalled();
  });

  for (let i = 0; i < 20; i++) {
    fireEvent.scroll(window);
  }
  await nextFrame();

  expect(onRender).not.toHaveBeenCalled();
});

describe('<TimePicker /> picking with the mouse', () => {
  test('picks hour, minute and second, and OK commits', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker
        label="Time"
        value="10:00"
        onChange={onChange}
        showSeconds
        step={30}
      />,
    );
    await user.click(screen.getByLabelText('Time'));

    expect(within(column('seconds')).getAllByRole('option')).toHaveLength(2);

    await user.click(option('hours', '13'));
    await user.click(option('minutes', '45'));
    await user.click(option('seconds', '30'));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenCalledWith('13:45:30');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('shows minutes in steps', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" step={900} />);
    await user.click(screen.getByLabelText('Time'));

    expect(
      within(column('minutes'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['00', '15', '30', '45']);
  });

  test('picks AM and PM in 12-hour format', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled initialValue="10:00" onChange={onChange} use12Hour />);
    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByText('Hour')).toBeInTheDocument();

    await user.click(option('hours', '12'));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('00:00');

    await user.click(screen.getByLabelText('Time'));
    await user.click(option('period', 'PM'));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('12:00');

    await user.click(screen.getByLabelText('Time'));
    await user.click(option('hours', '3'));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('15:00');
  });

  test('starts at the PM value in 12-hour format', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker label="Time" value="14:30" onChange={onChange} use12Hour />,
    );
    await user.click(screen.getByLabelText('Time'));

    expect(option('hours', '2')).toHaveAttribute('aria-selected', 'true');
    expect(option('period', 'PM')).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('14:30');
  });

  test('uses 12 hours from the locale with a PM value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker
        label="Time"
        value="18:00"
        onChange={onChange}
        locale="en-US"
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.click(option('minutes', '15'));
    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('18:15');
  });

  test('follows a PM value from the parent in 12-hour format', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <TimePicker label="Time" value="09:00" onChange={onChange} use12Hour />,
    );
    rerender(
      <TimePicker label="Time" value="23:45" onChange={onChange} use12Hour />,
    );
    await user.click(screen.getByLabelText('Time'));

    expect(option('hours', '11')).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('23:45');
  });

  test('starts at 12 AM without a value in 12-hour format', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" onChange={onChange} use12Hour />);
    await user.click(screen.getByLabelText('Time'));

    expect(option('hours', '12')).toHaveAttribute('aria-selected', 'true');
    expect(option('period', 'AM')).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('00:00');
  });

  test.each([
    ['17:10', false, true, '5'],
    ['17:10', true, false, '17'],
    ['08:10', false, true, '8'],
  ])(
    'keeps %s when use12Hour changes from %s to %s',
    async (value, from, to, hourOption) => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const { rerender } = render(
        <TimePicker
          label="Time"
          value={value}
          onChange={onChange}
          use12Hour={from}
        />,
      );
      rerender(
        <TimePicker
          label="Time"
          value={value}
          onChange={onChange}
          use12Hour={to}
        />,
      );
      await user.click(screen.getByLabelText('Time'));

      expect(option('hours', hourOption)).toHaveAttribute(
        'aria-selected',
        'true',
      );

      await user.click(screen.getByRole('button', { name: 'OK' }));

      expect(onChange).toHaveBeenLastCalledWith(value);
    },
  );

  test('uses a new value when use12Hour changes at the same time', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(
      <TimePicker label="Time" value="17:10" onChange={onChange} />,
    );
    rerender(
      <TimePicker label="Time" value="20:00" onChange={onChange} use12Hour />,
    );
    await user.click(screen.getByLabelText('Time'));

    expect(option('hours', '8')).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenLastCalledWith('20:00');
  });

  test('disables times outside min and max', async () => {
    const user = userEvent.setup();
    render(
      <TimePicker
        label="Time"
        value="09:30"
        min="09:15"
        max="17:30"
        use12Hour
      />,
    );
    await user.click(screen.getByLabelText('Time'));

    expect(option('hours', '8')).toBeDisabled();
    expect(option('hours', '9')).toBeEnabled();
    expect(option('minutes', '10')).toBeDisabled();
    expect(option('minutes', '20')).toBeEnabled();
    expect(option('period', 'AM')).toBeEnabled();

    await user.click(option('period', 'PM'));

    expect(option('hours', '6')).toBeDisabled();
    expect(option('hours', '5')).toBeEnabled();
  });

  test('disables seconds outside min and max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker
        label="Time"
        min="09:00:30"
        max="17:00:15"
        showSeconds
        onChange={onChange}
      />,
    );
    await user.click(screen.getByLabelText('Time'));

    // It opens at min.
    expect(option('seconds', '30')).toHaveAttribute('aria-selected', 'true');
    expect(option('seconds', '29')).toBeDisabled();
    expect(option('minutes', '01')).toBeEnabled();

    await user.click(option('minutes', '01'));

    expect(option('seconds', '00')).toBeEnabled();

    await user.click(option('hours', '17'));

    expect(option('minutes', '01')).toBeDisabled();
    expect(option('seconds', '15')).toBeEnabled();
    expect(option('seconds', '16')).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).toHaveBeenCalledWith('17:00:15');
  });

  test('disables a period with no allowed time', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" min="13:00" use12Hour />);
    await user.click(screen.getByLabelText('Time'));

    expect(option('period', 'AM')).toBeDisabled();
  });

  test('OK does nothing when the picked time is not allowed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <TimePicker label="Time" min="12:00" max="11:00" onChange={onChange} />,
    );
    await user.click(screen.getByLabelText('Time'));

    await user.click(screen.getByRole('button', { name: 'OK' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('Clear sets the value to null', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onChange} />);
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(onChange).toHaveBeenCalledWith(null);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('works without onChange', async () => {
    const user = userEvent.setup();
    render(<TimePicker label="Time" value="10:00" />);
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'OK' }));
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Now' }));
    await user.type(screen.getByLabelText('Time'), '11:00');
    // Clicking outside blurs the input and closes the picker.
    await user.click(document.body);

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('<TimePicker /> Now in 12-hour format', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    [new Date(2026, 9, 17, 22, 7, 42), 'PM', '10'],
    [new Date(2026, 9, 17, 0, 7, 42), 'AM', '12'],
  ])('selects the right hour and period', async (now, period, hour) => {
    const user = userEvent.setup();
    vi.setSystemTime(now);
    render(<Controlled initialValue={null} use12Hour showSeconds />);
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Now' }));
    await user.click(screen.getByLabelText('Time'));

    expect(option('period', period)).toHaveAttribute('aria-selected', 'true');
    expect(option('hours', hour)).toHaveAttribute('aria-selected', 'true');
  });
});

describe('<TimePicker /> keyboard in the columns', () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    user = userEvent.setup();
  });

  async function openWithKeyboard(element: React.ReactElement) {
    render(element);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    await flush();
  }

  const key = async (keys: string) => {
    await user.keyboard(keys);
    await flush();
  };

  test('arrows, Home and End move inside a column', async () => {
    await openWithKeyboard(<TimePicker label="Time" value="10:00" />);

    await key('{ArrowUp}');

    expect(option('hours', '09')).toHaveFocus();

    await key('{Home}');

    expect(option('hours', '00')).toHaveFocus();

    await key('{ArrowUp}');

    expect(option('hours', '00')).toHaveFocus();

    await key('{End}');

    expect(option('hours', '23')).toHaveFocus();

    await key('{ArrowDown}');

    expect(option('hours', '23')).toHaveFocus();

    await key('x');

    expect(option('hours', '23')).toHaveFocus();
  });

  test('arrows skip disabled options', async () => {
    await openWithKeyboard(
      <TimePicker label="Time" value="12:00" min="10:00" max="14:00" />,
    );

    await key('{Home}');

    expect(option('hours', '10')).toHaveFocus();

    await key('{End}');

    expect(option('hours', '14')).toHaveFocus();

    await key('{ArrowDown}');

    expect(option('hours', '14')).toHaveFocus();

    await key('{Home}');
    await key('{ArrowUp}');

    expect(option('hours', '10')).toHaveFocus();
  });

  test('opens fine when the value is not one of the steps', async () => {
    await openWithKeyboard(
      <TimePicker label="Time" value="09:07" step={300} />,
    );

    expect(option('hours', '09')).toHaveFocus();
    expect(
      within(column('minutes')).queryByRole('option', { selected: true }),
    ).toBeNull();
  });

  test('Home and End do nothing when every option is disabled', async () => {
    await openWithKeyboard(<TimePicker label="Time" min="12:00" max="11:00" />);
    const first = option('hours', '00');

    expect(first).toBeDisabled();

    // A disabled option can not get focus, so a user can not press keys on
    // it. Send the keys straight to it to check the handler.
    fireEvent.keyDown(first, { key: 'Home' });
    fireEvent.keyDown(first, { key: 'End' });
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    await flush();

    expect(option('hours', '00')).toHaveAttribute('aria-selected', 'true');
  });

  test('Tab and arrows move between columns', async () => {
    await openWithKeyboard(
      <TimePicker label="Time" value="10:20:30" showSeconds use12Hour />,
    );
    const input = screen.getByLabelText('Time');

    expect(option('hours', '10')).toHaveFocus();

    await key('{ArrowLeft}');

    expect(option('hours', '10')).toHaveFocus();

    // Shift+Tab in the first column goes back to the input.
    await key('{Shift>}{Tab}{/Shift}');

    expect(input).toHaveFocus();

    await key('{ArrowDown}');

    expect(option('hours', '10')).toHaveFocus();

    await key('{Tab}');

    expect(option('minutes', '20')).toHaveFocus();

    await key('{ArrowRight}');

    expect(option('seconds', '30')).toHaveFocus();

    await key('{ArrowDown}');

    expect(option('seconds', '31')).toHaveFocus();

    await key('{ArrowUp}');

    expect(option('seconds', '30')).toHaveFocus();

    await key('{Tab}');

    expect(option('period', 'AM')).toHaveFocus();

    await key('{ArrowDown}');

    expect(option('period', 'PM')).toHaveFocus();

    await key('{ArrowRight}');

    expect(option('period', 'PM')).toHaveFocus();

    // Tab in the last column goes on to the buttons.
    await key('{Tab}');

    expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus();

    await key('{Shift>}{Tab}{/Shift}');

    expect(option('period', 'PM')).toHaveFocus();

    await key('{Shift>}{Tab}{/Shift}');

    expect(option('seconds', '30')).toHaveFocus();
  });

  test.each(['{Enter}', ' '])('"%s" commits the selection', async (k) => {
    const onChange = vi.fn();
    await openWithKeyboard(
      <TimePicker label="Time" value="10:00" onChange={onChange} />,
    );
    await key('{ArrowDown}');
    await key(k);

    expect(onChange).toHaveBeenCalledWith('11:00');
  });

  test.each([
    // An afternoon min in 12-hour format starts at PM.
    [{ min: '13:00', use12Hour: true }, '1', '13:00'],
    [{ min: '09:15', step: 900 }, '09', '09:15'],
    [{ value: '22:00', max: '17:30' }, '17', '17:30'],
  ])(
    'starts at the nearest allowed time without a value, or with one outside min and max (%o)',
    async (props, hour, time) => {
      const onChange = vi.fn();
      await openWithKeyboard(
        <TimePicker label="Time" {...props} onChange={onChange} />,
      );

      expect(option('hours', hour)).toHaveFocus();

      await key('{Enter}');

      expect(onChange).toHaveBeenCalledWith(time);
    },
  );

  test('a new hour keeps the minute inside min, so Enter saves', async () => {
    const onChange = vi.fn();
    await openWithKeyboard(
      <TimePicker label="Time" value="10:15" min="09:30" onChange={onChange} />,
    );
    await key('{ArrowUp}');

    expect(option('hours', '09')).toHaveFocus();
    expect(option('minutes', '30')).toHaveAttribute('aria-selected', 'true');

    await key('{Enter}');

    expect(onChange).toHaveBeenCalledWith('09:30');
  });

  test('a new period keeps the time inside max', async () => {
    const onChange = vi.fn();
    await openWithKeyboard(
      <TimePicker
        label="Time"
        value="10:15"
        max="17:00"
        use12Hour
        onChange={onChange}
      />,
    );
    await key('{ArrowRight}{ArrowRight}{ArrowDown}');

    expect(option('period', 'PM')).toHaveFocus();

    await key('{Enter}');

    expect(onChange).toHaveBeenCalledWith('17:00');
  });

  test('Shift+Tab from Clear stops in a column without a selected step', async () => {
    await openWithKeyboard(
      <TimePicker label="Time" value="09:07" step={300} />,
    );
    act(() => screen.getByRole('button', { name: 'Clear' }).focus());
    await key('{Shift>}{Tab}{/Shift}');

    expect(option('minutes', '00')).toHaveFocus();
  });

  test('focuses the first minute when the selected one is not a step', async () => {
    await openWithKeyboard(
      <TimePicker label="Time" value="09:07" step={300} />,
    );
    await key('{ArrowRight}');

    expect(option('minutes', '00')).toHaveFocus();
  });

  test('does nothing when the picker closed before the focus moved', async () => {
    // No delay between the keys, so the picker closes before the focus
    // timer from ArrowDown runs.
    user = userEvent.setup({ delay: null });
    await openWithKeyboard(<TimePicker label="Time" value="10:00" />);
    await user.keyboard('{ArrowDown}{Escape}');
    await flush();

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Time')).toHaveFocus();
  });
});

describe('<TimePicker /> in a Modal', () => {
  const picker = () => screen.queryByRole('dialog', { name: 'Time picker' });

  test('the first Escape in the input closes only the picker', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Booking" onDismiss={onDismiss}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );
    const input = await screen.findByLabelText('Time');

    await user.click(input);

    expect(picker()).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(picker()).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('an Escape that throws away typed text does not close the Modal', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Booking" onDismiss={onDismiss}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );
    const input = await screen.findByLabelText('Time');
    const shown = (input as HTMLInputElement).value;

    await user.click(input);
    await user.keyboard('{Escape}');

    expect(picker()).toBeNull();

    await user.keyboard('{Backspace}');

    expect(picker()).toBeNull();

    await user.keyboard('{Escape}');

    expect(input).toHaveValue(shown);
    expect(onDismiss).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('Escape in the columns closes only the picker', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Booking" onDismiss={onDismiss}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );
    const input = await screen.findByLabelText('Time');

    await user.click(clockButton());
    await flush();

    expect(option('hours', '10')).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(picker()).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('an Escape with focus on the page closes only the picker', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Booking" onDismiss={onDismiss}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );

    const input = await screen.findByLabelText('Time');
    await user.click(input);
    // The picker stays open when focus goes to the body, for example when
    // the on-screen keyboard is closed. It is on top, so Escape is for it.
    act(() => input.blur());

    expect(picker()).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(picker()).toBeNull();
    expect(onDismiss).not.toHaveBeenCalled();
    expect(input).toHaveFocus();

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('an Escape from another field still reaches the Modal', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(
      <Modal title="Booking" onDismiss={onDismiss}>
        <TimePicker label="Time" value="10:00" />
        <input aria-label="Note" />
      </Modal>,
    );

    await user.click(await screen.findByLabelText('Time'));

    expect(picker()).toBeInTheDocument();

    // Focus that moves out closes the picker. The Escape then goes to the
    // Modal as normal.
    act(() => screen.getByLabelText('Note').focus());

    expect(picker()).toBeNull();

    await user.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(picker()).toBeNull();
  });
});

test('<TimePicker /> an Escape in another field leaves focus there', async () => {
  const user = userEvent.setup();
  const onNoteEscape = vi.fn();
  render(
    <>
      <TimePicker label="Time" value="10:00" />
      <input
        aria-label="Note"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onNoteEscape();
          }
        }}
      />
    </>,
  );
  const note = screen.getByLabelText('Note');

  await user.click(screen.getByLabelText('Time'));

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.tab();

  expect(note).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();

  await user.keyboard('{Escape}');

  expect(onNoteEscape).toHaveBeenCalledTimes(1);
  expect(note).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();
});

describe('TimePicker stories', () => {
  test('TableBooking asks for a missing date, then books the table', async () => {
    const user = userEvent.setup();
    render(<TableBooking />);

    await user.clear(screen.getByLabelText('Date'));
    await user.type(screen.getByLabelText('Time'), '17:30');
    await user.tab();
    await user.click(screen.getByRole('button', { name: 'Book table' }));

    expect(screen.getByText('Pick a date for your table.')).toBeInTheDocument();
    expect(screen.queryByText('Your table is booked')).toBeNull();

    await user.type(screen.getByLabelText('Date'), '2030-05-10');
    await user.tab();
    await user.click(screen.getByRole('button', { name: 'Book table' }));

    expect(await screen.findByText('Your table is booked')).toBeInTheDocument();
  });

  test('Playground code sets 12 or 24 hours, so a locale does not change it', async () => {
    const user = userEvent.setup();
    const { container } = render(<Playground />);
    const code = () => container.querySelector('pre')?.textContent;

    expect(code()).toContain('use12Hour={false}');

    await user.click(screen.getByRole('radio', { name: '12 hours' }));

    expect(code()).toContain('use12Hour');
    expect(code()).not.toContain('use12Hour={false}');
  });
});

describe('<TimePicker /> in a portal', () => {
  const picker = () => screen.getByRole('dialog', { name: 'Time picker' });

  test('is not inside a Panel, so its overflow hidden does not cut it off', async () => {
    const user = userEvent.setup();
    render(
      <Panel data-testid="panel">
        <TimePicker label="Time" />
      </Panel>,
    );

    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByTestId('panel')).not.toContainElement(picker());
  });

  test('inside a native <dialog>, it goes into the dialog, and each Escape closes one', async () => {
    const user = userEvent.setup();
    render(
      <dialog open data-testid="native" lang="nb">
        <TimePicker label="Time" value="10:00" />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const input = screen.getByLabelText('Time');

    // A modal <dialog> makes the rest of the page inert, and is drawn above
    // it.
    await user.click(clockButton());
    await flush();

    expect(screen.getByTestId('native')).toContainElement(picker());
    expect(picker()).toHaveAttribute('lang', 'nb');
    expect(option('hours', '10')).toHaveFocus();

    // Escape in the columns closes only the picker.
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Time picker' })).toBeNull();
    expect(input).toHaveFocus();
    expect(native.closed).toEqual([false]);

    // With the picker closed, Escape closes the <dialog>.
    await user.keyboard('{Escape}');

    expect(native.closed).toEqual([false, true]);
  });

  test('inside a Modal, it is in the Modal, so the Modal does not make it inert', async () => {
    const user = userEvent.setup();
    render(
      <Modal title="Booking" onDismiss={() => {}}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );

    await user.click(await screen.findByLabelText('Time'));
    const modal = screen.getByRole('dialog', { name: 'Booking' });

    expect(picker().closest('[inert]')).toBeNull();
    expect(modal.parentElement).toContainElement(picker());
  });

  test('keeps the colors of a ThemeScope, but stacks like the page', async () => {
    const user = userEvent.setup();
    render(
      <ThemeScope
        theme={createTheme({
          colors: { surface: '#06131c' },
          zIndex: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        })}
        data-testid="scope"
      >
        <TimePicker label="Time" />
      </ThemeScope>,
    );

    await user.click(screen.getByLabelText('Time'));

    expect(screen.getByTestId('scope')).not.toContainElement(picker());

    // On the box with the background, not on the wrapper with the z-index.
    const box = picker().firstElementChild as HTMLElement;

    expect(box.style.getPropertyValue('--colors-surface')).toBe('#06131c');
    expect(picker().style.getPropertyValue('--colors-surface')).toBe('');
    expect(box.style.getPropertyValue('--z-index-8')).toBe('');
  });
});

test('<TimePicker /> puts className and style on the outer element, and leaves out defaultValue', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  const props = { defaultValue: '10:00' } as object;
  const { container } = render(
    <TimePicker
      label="Time"
      value={null}
      className="picker"
      style={{ flex: 1 }}
      {...props}
    />,
  );
  const root = container.firstElementChild as HTMLElement;

  expect(root).toHaveClass('picker');
  expect(root.style.flex).toBe('1 1 0%');
  expect(screen.getByLabelText('Time')).toHaveValue('');
  expect(error).not.toHaveBeenCalled();
});

test('<TimePicker /> tells screen readers that it opens a picker', async () => {
  const user = userEvent.setup();
  render(<Controlled />);
  const input = screen.getByLabelText('Time');

  // aria-expanded is not allowed on a text field, so it is a combobox.
  expect(input).toHaveAttribute('role', 'combobox');
  expect(input).toHaveAttribute('aria-haspopup', 'dialog');
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).not.toHaveAttribute('aria-controls');

  await user.click(input);

  expect(input).toHaveAttribute('aria-expanded', 'true');
  expect(input).toHaveAttribute('aria-controls', screen.getByRole('dialog').id);

  await user.keyboard('{Escape}');

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(input).toHaveAttribute('aria-expanded', 'false');
  expect(input).not.toHaveAttribute('aria-controls');
});

test('<TimePicker /> commits or discards typed text when closing after moving into the popover', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <div>
      <TimePicker label="Time" value="10:00" onChange={onChange} />
      <button type="button">Outside</button>
    </div>,
  );
  const input = screen.getByLabelText('Time');

  // Type invalid text, click into the popover (e.g. an hour option), then click outside.
  await user.click(input);
  await user.clear(input);
  await user.type(input, 'abc');
  const dialog = screen.getByRole('dialog');
  await user.click(dialog);
  await user.click(screen.getByRole('button', { name: 'Outside' }));

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(input).toHaveValue('10:00');
  expect(onChange).not.toHaveBeenCalled();

  // Type valid text, move focus into the popover, then press Escape.
  await user.click(input);
  await user.clear(input);
  await user.type(input, '14:30');
  await user.keyboard('{ArrowDown}');
  await user.keyboard('{Escape}');

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(input).toHaveValue('10:00');
  expect(onChange).not.toHaveBeenCalled();

  // Moving focus out of the typed input programmatically commits only once.
  await user.click(input);
  await user.clear(input);
  await user.type(input, '14:30');
  const outside = screen.getByRole('button', { name: 'Outside' });
  act(() => outside.focus());

  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith('14:30');
});

describe('<TimePicker /> in a fieldset that is disabled while it is open', () => {
  const renderOpen = async () => {
    const onChange = vi.fn();
    render(
      <fieldset data-testid="fieldset">
        <TimePicker label="Time" value="10:00" onChange={onChange} />
      </fieldset>,
    );
    await userEvent.click(screen.getByLabelText('Time'));
    const fieldset = screen.getByTestId<HTMLFieldSetElement>('fieldset');
    return { onChange, fieldset };
  };

  test('closes the picker', async () => {
    const { fieldset } = await renderOpen();
    act(() => {
      fieldset.disabled = true;
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('throws away typed text that waits for the picker to close', async () => {
    const { onChange, fieldset } = await renderOpen();
    const input = screen.getByLabelText('Time');

    await userEvent.clear(input);
    await userEvent.type(input, '14:30');
    await userEvent.keyboard('{ArrowDown}');
    await flush();

    expect(input).toHaveValue('14:30');

    act(() => {
      fieldset.disabled = true;
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    expect(input).toHaveValue('10:00');
    expect(onChange).not.toHaveBeenCalled();
  });

  test.each(['Now', 'OK', 'Clear'])(
    'does not change the value with %s',
    async (button) => {
      const { onChange, fieldset } = await renderOpen();
      const target = screen.getByRole('button', { name: button });
      // Before the picker sees it and closes.
      act(() => {
        fieldset.disabled = true;
        fireEvent.click(target);
      });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      expect(onChange).not.toHaveBeenCalled();
    },
  );
});

test('<TimePicker /> ignores ArrowDown, Enter and Escape during IME composition', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<TimePicker label="Time" value="10:00" onChange={onChange} />);
  const input = screen.getByLabelText('Time');

  await user.click(input);

  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.clear(input);
  await user.type(input, '오후');

  const arrowEvent = new KeyboardEvent('keydown', {
    key: 'ArrowDown',
    bubbles: true,
    cancelable: true,
    isComposing: true,
  });
  fireEvent(input, arrowEvent);

  expect(arrowEvent.defaultPrevented).toBe(false);

  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

  expect(input).toHaveFocus();
  expect(input).toHaveValue('오후');

  fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
  fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });

  expect(input).toHaveValue('오후');
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 229 });

  expect(input).toHaveValue('오후');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test.each([
  ['minute step', { min: '10:05', max: '10:10', step: 1800 }],
  [
    'second step',
    { min: '10:00:05', max: '10:00:10', step: 30, showSeconds: true },
  ],
])(
  '<TimePicker /> focuses Clear on ArrowDown and tabs cleanly to the next field when no time is allowed (%s)',
  async (_, props) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <TimePicker label="Time" {...props} onChange={onChange} />
        <button type="button">Next</button>
      </>,
    );
    const input = screen.getByLabelText('Time');

    act(() => input.focus());
    await user.keyboard('{ArrowDown}');

    expect(screen.getByRole('button', { name: 'Now' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'OK' })).toBeDisabled();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus(),
    );

    await user.keyboard('{Tab}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveFocus();

    await user.keyboard('{Tab}');

    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();

    // Shift+Tab from Clear also goes back to the input, not to the end of
    // the page before the portaled picker.
    await user.click(input);
    await user.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus(),
    );
    await user.keyboard('{Shift>}{Tab}{/Shift}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  },
);

test.each(['OK', 'Now', 'Clear', 'typed', 'empty', 'outside', 'Tab from OK'])(
  'discards the draft if onChange throws on %s',
  async (action) => {
    const user = userEvent.setup();
    const failure = new Error('Not saved');
    const errors: unknown[] = [];
    const listen = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', listen);

    try {
      render(
        <>
          <TimePicker
            label="Start"
            value="11:30"
            use12Hour={false}
            onChange={() => {
              throw failure;
            }}
          />
          <p>Outside</p>
        </>,
      );
      const field = screen.getByRole('combobox');

      await user.clear(field);
      if (action !== 'empty') {
        await user.keyboard('12:00');
      }

      // For these the text is saved when the picker closes, not on the blur.
      if (action === 'outside' || action === 'Tab from OK') {
        await user.keyboard('{ArrowDown}');
        await flush();
      }

      expect(errors).toEqual([]);

      // Each of these calls onChange, which throws.
      if (action === 'typed' || action === 'empty') {
        await user.keyboard('{Enter}');
      } else if (action === 'outside') {
        await user.click(screen.getByText('Outside'));
      } else if (action === 'Tab from OK') {
        act(() => screen.getByRole('button', { name: 'OK' }).focus());
        await user.tab();
      } else {
        await user.click(screen.getByRole('button', { name: action }));
      }

      if (action !== 'outside') {
        expect(field).toHaveFocus();
      }

      expect(errors).toEqual([failure]);
      expect(field).toHaveValue('11:30');
      expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
      window.removeEventListener('error', listen);
    }
  },
);

test('does not open when the key handler disables the fieldset', async () => {
  const user = userEvent.setup();
  render(
    <fieldset>
      <TimePicker
        label="Start"
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.currentTarget.closest('fieldset')!.disabled = true;
          }
        }}
      />
    </fieldset>,
  );
  await user.click(screen.getByRole('combobox'));
  await user.keyboard('{Escape}{ArrowDown}');

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('does not treat Object.prototype property names as valid AM/PM periods', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<TimePicker label="Start" value="" onChange={onChange} />);
  const input = screen.getByRole('combobox', { name: 'Start' });

  await user.type(input, '9:00 constructor{Enter}');

  expect(onChange).not.toHaveBeenCalled();

  await user.clear(input);
  await user.type(input, '9:00 __proto__{Enter}');

  expect(onChange).not.toHaveBeenCalled();
});

// The browser blurs the field when the user goes to another tab or app, and
// focuses it again on the way back. It is the active element all the time.
test('<TimePicker /> does not open when the user comes back to the tab', async () => {
  const user = userEvent.setup();
  render(<TimePicker label="Time" defaultValue="09:30" onChange={() => {}} />);
  const input = screen.getByLabelText('Time');
  await user.click(input);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  fireEvent.blur(input);
  fireEvent.focus(input);

  expect(input).toHaveFocus();
  expect(input).toHaveAttribute('aria-expanded', 'false');

  // Focus that the user moves there opens it, as before.
  await user.tab();
  await user.tab({ shift: true });

  expect(input).toHaveAttribute('aria-expanded', 'true');
});

test('<TimePicker /> keeps the seconds when typed text is changed back', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<TimePicker label="Time" value="09:30:15" onChange={onChange} />);

  await user.type(screen.getByLabelText('Time'), 'x{Backspace}');
  await user.tab();

  expect(onChange).not.toHaveBeenCalled();
});
