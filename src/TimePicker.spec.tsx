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
import { onTestFinished } from 'vitest';

import { LocaleProvider } from './LocaleProvider';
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

const option = (
  name: 'hours' | 'minutes' | 'seconds' | 'period',
  text: string,
) => within(column(name)).getByRole('option', { name: text });

const clockButton = () => screen.getByRole('button', { name: 'Choose time' });

describe('<TimePicker /> display', () => {
  test('formats 24h, seconds, 12h, empty, and invalid values, and follows parent value updates', () => {
    const { unmount: unmount24 } = render(
      <TimePicker label="Time" value="09:05" />,
    );
    expect(screen.getByLabelText('Time')).toHaveValue('09:05');
    unmount24();

    const { unmount: unmountSec } = render(
      <TimePicker label="Time" value="09:05:07" showSeconds />,
    );
    expect(screen.getByLabelText('Time')).toHaveValue('09:05:07');
    unmountSec();

    for (const [value, expected] of [
      ['00:15', '12:15 AM'],
      ['12:00', '12:00 PM'],
      ['18:30', '6:30 PM'],
    ] as const) {
      const { unmount } = render(
        <TimePicker label="Time" value={value} use12Hour />,
      );
      expect(screen.getByLabelText('Time'), value).toHaveValue(expected);
      unmount();
    }

    for (const [label, value] of [
      ['empty', ''],
      ['without minutes', '9'],
      ['not a number', 'aa:bb'],
      ['out of range', '25:00'],
      ['bad seconds', '10:00:99'],
    ] as const) {
      const { unmount } = render(<TimePicker label="Time" value={value} />);
      expect(screen.getByLabelText('Time'), label).toHaveValue('');
      unmount();
    }

    const { rerender } = render(<TimePicker label="Time" value="09:00" />);
    rerender(<TimePicker label="Time" value="14:45" />);
    expect(screen.getByLabelText('Time')).toHaveValue('14:45');
    rerender(<TimePicker label="Time" value="08:00" />);
    expect(screen.getByLabelText('Time')).toHaveValue('08:00');
    rerender(<TimePicker label="Time" value={null} />);
    expect(screen.getByLabelText('Time')).toHaveValue('');
  });

  test('applies className and style to the outer element and ignores defaultValue', () => {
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
});

describe('<TimePicker /> typing', () => {
  test('parses valid 24h, 12h, dot, and whitespace-padded times on blur, and preserves seconds', async () => {
    const user = userEvent.setup();
    const cases = [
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
    ] as const;

    for (const [typed, expected] of cases) {
      const onChange = vi.fn();
      const { unmount } = render(
        <TimePicker label="Time" onChange={onChange} />,
      );
      await user.type(screen.getByLabelText('Time'), typed);
      await user.tab();
      expect(onChange, typed).toHaveBeenCalledWith(expected);
      unmount();
    }

    const onSecChange = vi.fn();
    render(<TimePicker label="Time" onChange={onSecChange} showSeconds />);
    await user.type(screen.getByLabelText('Time'), '10:20:30{Enter}');
    expect(onSecChange).toHaveBeenCalledWith('10:20:30');
  });

  test('updates the picker columns after typing in 12-hour format', async () => {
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

  test('discards invalid strings and out-of-range times on blur, and ignores blur without typing', async () => {
    const user = userEvent.setup();
    const invalidCases = [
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
    ] as const;

    for (const [label, typed] of invalidCases) {
      const onChange = vi.fn();
      const { unmount } = render(
        <TimePicker label="Time" value="08:00" onChange={onChange} />,
      );
      const input = screen.getByLabelText('Time');
      await user.clear(input);
      await user.type(input, typed);
      expect(input, label).toHaveValue(typed);
      await user.tab();
      expect(onChange, label).not.toHaveBeenCalled();
      expect(input, label).toHaveValue('08:00');
      unmount();
    }

    // Outside min/max.
    const onBoundsChange = vi.fn();
    const { unmount: unmountBounds } = render(
      <TimePicker
        label="Time"
        value="10:00"
        min="09:00"
        max="17:00"
        onChange={onBoundsChange}
      />,
    );
    const boundsInput = screen.getByLabelText('Time');
    await user.clear(boundsInput);
    await user.type(boundsInput, '18:00');
    await user.tab();
    expect(onBoundsChange).not.toHaveBeenCalled();
    expect(boundsInput).toHaveValue('10:00');
    unmountBounds();

    // Blur without typing does nothing.
    const onBlurChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onBlurChange} />);
    await user.click(screen.getByLabelText('Time'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.tab();
    expect(onBlurChange).not.toHaveBeenCalled();
  });

  test('clears the value when emptied via blur, Enter, or Clear button', async () => {
    const user = userEvent.setup();

    for (const [label, typed] of [
      ['emptied', ''],
      ['only spaces', '   '],
    ] as const) {
      const onChange = vi.fn();
      const { unmount } = render(
        <TimePicker label="Time" value="10:00" onChange={onChange} />,
      );
      const input = screen.getByLabelText('Time');
      await user.clear(input);
      if (typed) {
        await user.type(input, typed);
      }
      await user.tab();
      expect(onChange, label).toHaveBeenCalledTimes(1);
      expect(onChange, label).toHaveBeenCalledWith(null);
      unmount();
    }

    // Clears with Enter in an emptied field, without emitting again on blur.
    const onEnterClear = vi.fn();
    const { unmount: unmountEnter } = render(
      <Controlled onChange={onEnterClear} />,
    );
    const enterInput = screen.getByLabelText('Time');
    await user.clear(enterInput);
    await user.keyboard('{Enter}');
    expect(onEnterClear).toHaveBeenCalledTimes(1);
    expect(onEnterClear).toHaveBeenCalledWith(null);
    expect(enterInput).toHaveValue('');
    await user.tab();
    expect(onEnterClear).toHaveBeenCalledTimes(1);
    expect(enterInput).toHaveValue('');
    await user.type(enterInput, '11:15{Enter}');
    expect(enterInput).toHaveValue('11:15');
    unmountEnter();

    // Clears once when emptied and Clear button is clicked.
    const onButtonClear = vi.fn();
    render(<Controlled onChange={onButtonClear} />);
    const btnInput = screen.getByLabelText('Time');
    await user.clear(btnInput);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onButtonClear).toHaveBeenCalledTimes(1);
    expect(onButtonClear).toHaveBeenCalledWith(null);
    expect(btnInput).toHaveValue('');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('Escape discards typed text, closes the picker, and lets a click reopen it', async () => {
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

    await user.click(input);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('rounds typed minutes and seconds to the nearest step within min/max, or keeps typed time if no step fits', async () => {
    const user = userEvent.setup();

    for (const [label, typed, saved] of [
      ['rounds down', '10:07', '10:00'],
      ['rounds up', '10:08', '10:15'],
      ['rounds up into next hour', '10:53', '11:00'],
      ['keeps time on step', '10:30', '10:30'],
    ] as const) {
      const onChange = vi.fn();
      const { unmount } = render(
        <Controlled initialValue="09:00" onChange={onChange} step={900} />,
      );
      const input = screen.getByLabelText('Time');
      await user.click(input);
      await user.keyboard(`{Control>}a{/Control}${typed}{Enter}`);
      expect(onChange, label).toHaveBeenLastCalledWith(saved);
      expect(input, label).toHaveValue(saved);
      await user.keyboard('{Escape}{ArrowDown}');
      expect(option('minutes', saved.slice(3)), label).toHaveAttribute(
        'aria-selected',
        'true',
      );
      unmount();
    }

    // Nearest step inside min/max.
    const onBoundsChange = vi.fn();
    const { unmount: unmountBounds } = render(
      <Controlled
        initialValue="10:00"
        onChange={onBoundsChange}
        step={900}
        min="09:10"
        max="17:00"
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('{Control>}a{/Control}09:11{Enter}');
    expect(onBoundsChange).toHaveBeenLastCalledWith('09:15');
    unmountBounds();

    // Rounds typed seconds to step.
    const onSecChange = vi.fn();
    const { unmount: unmountSec } = render(
      <Controlled
        initialValue="10:00:00"
        onChange={onSecChange}
        step={15}
        showSeconds
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('{Control>}a{/Control}10:20:20{Enter}');
    expect(onSecChange).toHaveBeenLastCalledWith('10:20:15');
    unmountSec();

    // Keeps typed time when no step fits inside min/max.
    const onNoStepChange = vi.fn();
    render(
      <Controlled
        initialValue={null}
        onChange={onNoStepChange}
        step={900}
        min="10:05"
        max="10:10"
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('10:07{Enter}');
    expect(onNoStepChange).toHaveBeenLastCalledWith('10:07');
  });
});

describe('<TimePicker /> in other languages', () => {
  test('formats times per locale, handles use12Hour, missing dayPeriod fallback, and seconds before period', () => {
    for (const [locale, expected] of [
      ['en-US', '2:30 PM'],
      ['ko-KR', '오후 2:30'],
      ['zh-TW', '下午2:30'],
      ['ar-EG', '2:30 م'],
      ['hi-IN', '2:30 pm'],
      ['es-MX', '2:30 p.m.'],
      ['nb-NO', '14:30'],
    ] as const) {
      const { unmount } = render(
        <LocaleProvider locale={locale}>
          <TimePicker label="Time" value="14:30" />
        </LocaleProvider>,
      );
      expect(screen.getByLabelText('Time'), locale).toHaveValue(expected);
      unmount();
    }

    const { unmount: unmountNb } = render(
      <TimePicker label="Time" value="09:05" locale="nb" use12Hour />,
    );
    expect(screen.getByLabelText('Time')).toHaveValue('9:05 a.m.');
    unmountNb();

    // Falls back to AM/PM when the locale has no dayPeriod names.
    const spy = vi
      .spyOn(Intl.DateTimeFormat.prototype, 'formatToParts')
      .mockReturnValue([
        { type: 'hour', value: '2' },
        { type: 'literal', value: ':' },
        { type: 'minute', value: '30' },
      ]);
    try {
      const { unmount: unmountFallback } = render(
        <TimePicker label="Time" value="14:30" locale="en-ZZ" use12Hour />,
      );
      expect(screen.getByLabelText('Time')).toHaveValue('2:30 PM');
      unmountFallback();
    } finally {
      spy.mockRestore();
    }

    // Puts seconds before the period.
    const { rerender } = render(
      <TimePicker label="Time" value="14:30:15" locale="ko-KR" showSeconds />,
    );
    expect(screen.getByLabelText('Time')).toHaveValue('오후 2:30:15');
    rerender(
      <TimePicker label="Time" value="14:30:15" locale="en-US" showSeconds />,
    );
    expect(screen.getByLabelText('Time')).toHaveValue('2:30:15 PM');
  });

  test('shows localized period names in the column and parses localized typed times', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { unmount } = render(
      <Controlled locale="ko-KR" onChange={onChange} />,
    );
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
    unmount();

    const typedCases = [
      ['ko-KR', '오전 9:15', '09:15'],
      ['ko-KR', '오후9:15', '21:15'],
      ['ko-KR', '9:15 PM', '21:15'],
      ['zh-TW', '下午2:30', '14:30'],
      ['ar-EG', '2:30 م', '14:30'],
      ['ar-EG', '2:30 \u200fص', '02:30'],
      ['es-MX', '2:30 p. m.', '14:30'],
      ['es-MX', '2:30 PM', '14:30'],
      ['es-MX', '14:30', '14:30'],
    ] as const;

    for (const [locale, typed, expected] of typedCases) {
      const onTypedChange = vi.fn();
      const { unmount: unmountCase } = render(
        <TimePicker label="Time" onChange={onTypedChange} locale={locale} />,
      );
      await user.type(screen.getByLabelText('Time'), typed);
      await user.tab();
      expect(onTypedChange, `${locale}: ${typed}`).toHaveBeenCalledWith(
        expected,
      );
      unmountCase();
    }
  });
});

describe('<TimePicker /> Now', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 17, 22, 7, 42));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('commits current time, clamps to min/max, handles invalid steps, rounds seconds, and disables when no step fits', async () => {
    const user = userEvent.setup();

    for (const [label, props, expected] of [
      ['inside limits', {}, '22:07'],
      ['after max', { max: '17:00' }, '17:00'],
      ['before min', { min: '23:00' }, '23:00'],
      [
        'before min with seconds',
        { showSeconds: true, min: '23:00:30' },
        '23:00:30',
      ],
      [
        'after max with seconds',
        { showSeconds: true, max: '17:00:15' },
        '17:00:15',
      ],
      ['step 0', { showSeconds: true, step: 0 }, '22:07:42'],
      ['negative step', { showSeconds: true, step: -5 }, '22:07:42'],
      ['NaN step', { showSeconds: true, step: NaN }, '22:07:42'],
      ['rounds seconds to step', { showSeconds: true, step: 15 }, '22:07:30'],
    ] as const) {
      const onChange = vi.fn();
      const { unmount } = render(
        <TimePicker label="Time" onChange={onChange} {...props} />,
      );
      await user.click(screen.getByLabelText('Time'));
      await user.click(screen.getByRole('button', { name: 'Now' }));
      expect(onChange, label).toHaveBeenCalledWith(expected);
      unmount();
    }

    // Disabled when no step fits in [min, max].
    const onDisabledChange = vi.fn();
    render(
      <TimePicker
        label="Time"
        value={null}
        step={900}
        min="10:05"
        max="10:10"
        onChange={onDisabledChange}
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    const nowButton = screen.getByRole('button', { name: 'Now' });
    expect(nowButton).toBeDisabled();
    await user.click(nowButton);
    expect(onDisabledChange).not.toHaveBeenCalled();
  });

  test('selects the right hour and period in 12-hour format', async () => {
    const user = userEvent.setup();
    for (const [now, period, hour] of [
      [new Date(2026, 9, 17, 22, 7, 42), 'PM', '10'],
      [new Date(2026, 9, 17, 0, 7, 42), 'AM', '12'],
    ] as const) {
      vi.setSystemTime(now);
      const { unmount } = render(
        <Controlled initialValue={null} use12Hour showSeconds />,
      );
      await user.click(screen.getByLabelText('Time'));
      await user.click(screen.getByRole('button', { name: 'Now' }));
      await user.click(screen.getByLabelText('Time'));
      expect(option('period', period), period).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(option('hours', hour), period).toHaveAttribute(
        'aria-selected',
        'true',
      );
      unmount();
    }
  });
});

describe('<TimePicker /> opening and closing', () => {
  test('keeps focus in input, exposes combobox ARIA and unique column ids, and calls user handlers', async () => {
    const user = userEvent.setup();

    // Unique column ids across pickers.
    const { unmount: unmountIds } = render(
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
    unmountIds();

    // Combobox ARIA, focus stays in input, onFocus/onClick/onBlur called.
    const onFocus = vi.fn();
    const onClick = vi.fn();
    const onBlur = vi.fn();
    const onChange = vi.fn();
    render(
      <>
        <TimePicker
          label="Time"
          onFocus={onFocus}
          onClick={onClick}
          onBlur={onBlur}
          onChange={onChange}
        />
        <button type="button">Other</button>
      </>,
    );
    const input = screen.getByLabelText('Time');
    expect(input).toHaveAttribute('role', 'combobox');
    expect(input).toHaveAttribute('aria-haspopup', 'dialog');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');

    await user.click(input);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(screen.getByRole('dialog', { name: 'Time picker' })).toBeVisible();
    expect(input).toHaveFocus();
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute(
      'aria-controls',
      screen.getByRole('dialog').id,
    );

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).not.toHaveAttribute('aria-controls');

    await user.type(input, '14:30');
    await user.click(screen.getByRole('button', { name: 'Other' }));
    expect(onChange).toHaveBeenCalledWith('14:30');
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onBlur.mock.calls[0][0].target).toBe(input);
  });

  test('opens via Enter or clock button, closes on outside click or Tab, and re-opens after Escape', async () => {
    const user = userEvent.setup();

    // Enter opens and focuses hours; clock button toggles.
    const { unmount: unmountOpen } = render(
      <TimePicker label="Time" value="10:00" />,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    await flush();
    expect(option('hours', '10')).toHaveFocus();
    await user.click(clockButton());
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(clockButton());
    await flush();
    expect(option('hours', '10')).toHaveFocus();
    unmountOpen();

    // Outside click closes, inside click and other keys do not.
    const { unmount: unmountClick } = render(
      <>
        <TimePicker label="Time" />
        <p>Outside</p>
      </>,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('a');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(option('hours', '05'));
    await user.click(screen.getByLabelText('Time'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByText('Outside'));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmountClick();

    // Tab to next field closes; re-opens on Shift+Tab after Escape.
    const { unmount: unmountTab } = render(
      <>
        <Controlled />
        <input aria-label="Note" />
      </>,
    );
    const input = screen.getByLabelText('Time');
    await user.click(input);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.tab();
    expect(screen.getByLabelText('Note')).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(input);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
    await user.click(screen.getByLabelText('Note'));
    await user.tab({ shift: true });
    expect(input).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    unmountTab();

    // Tab goes past picker when it is the last field.
    const { unmount: unmountLast } = render(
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
    unmountLast();

    // Closes when focus moves to a field that stops focus propagation.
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

  test('respects preventDefault on onClick, onKeyDown, and onKeyDownCapture, and does not submit a form on Enter (#195)', async () => {
    const user = userEvent.setup();

    // onClick preventDefault prevents reopening on click after Escape.
    const { unmount: unmountClick } = render(
      <TimePicker label="Time" onClick={(event) => event.preventDefault()} />,
    );
    const clickInput = screen.getByLabelText('Time');
    await user.click(clickInput);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(clickInput);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmountClick();

    // Enter in a form opens the picker or saves the time without submitting (#195).
    const onSubmit = vi.fn((event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    const onFormChange = vi.fn();
    const { unmount: unmountForm } = render(
      <form onSubmit={onSubmit}>
        <Controlled onChange={onFormChange} />
        <button type="submit">Send</button>
      </form>,
    );
    const formInput = screen.getByLabelText('Time');
    await user.click(formInput);
    await user.keyboard('{Escape}{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.clear(formInput);
    await user.type(formInput, '11:15{Enter}');
    expect(onFormChange).toHaveBeenLastCalledWith('11:15');
    expect(onSubmit).not.toHaveBeenCalled();
    unmountForm();

    // onKeyDown preventDefault stops Escape, ArrowDown, and Enter (#195).
    let armed = false;
    const { unmount: unmountKey } = render(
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
    unmountKey();

    // onKeyDownCapture on a parent stops ArrowDown and Enter (including saving typed text).
    const onCaptureChange = vi.fn();
    render(
      <div
        onKeyDownCapture={(event) => {
          if (event.key === 'Enter' || event.key === 'ArrowDown') {
            event.preventDefault();
          }
        }}
      >
        <Controlled onChange={onCaptureChange} />
      </div>,
    );
    const capInput = screen.getByLabelText('Time');
    await user.click(capInput);
    await user.keyboard('{Escape}{ArrowDown}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.clear(capInput);
    await user.type(capInput, '11:15{Enter}');
    expect(onCaptureChange).not.toHaveBeenCalled();
  });

  test('closes and discards unsaved state when turning disabled or readOnly (#194)', async () => {
    const user = userEvent.setup();

    // Turning disabled closes, and re-enabling lets it open again.
    const { rerender: rerenderDis, unmount: unmountDis } = render(
      <TimePicker label="Time" value="10:00" />,
    );
    await user.click(clockButton());
    await flush();
    expect(option('hours', '10')).toHaveFocus();
    rerenderDis(<TimePicker label="Time" value="10:00" disabled />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(clockButton()).toBeDisabled();
    rerenderDis(<TimePicker label="Time" value="10:00" />);
    await user.tab();
    expect(screen.getByLabelText('Time')).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    unmountDis();

    // Turning readOnly closes and stays closed (#194).
    const onRoChange = vi.fn();
    const { rerender: rerenderRo, unmount: unmountRo } = render(
      <TimePicker label="Time" value="10:00" onChange={onRoChange} />,
    );
    await user.click(clockButton());
    await flush();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    rerenderRo(
      <TimePicker label="Time" value="10:00" onChange={onRoChange} readOnly />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(clockButton()).toBeDisabled();
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onRoChange).not.toHaveBeenCalled();
    unmountRo();

    // Switching to readOnly discards unsaved typed text so blur does not emit onChange.
    const onPendingChange = vi.fn();
    const { rerender: rerenderPending } = render(
      <TimePicker label="Time" value="10:00" onChange={onPendingChange} />,
    );
    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.clear(input);
    await user.type(input, '11:30');
    rerenderPending(
      <TimePicker
        label="Time"
        value="10:00"
        readOnly
        onChange={onPendingChange}
      />,
    );
    await user.tab();
    expect(onPendingChange).not.toHaveBeenCalled();
  });
});

describe('<TimePicker /> picking with the mouse', () => {
  test('picks hour, minute, and second with steps, commits on OK, clears on Clear, and works without onChange', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { unmount: unmountSec } = render(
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
    unmountSec();

    // Minutes in steps (900s = 15m).
    const { unmount: unmountSteps } = render(
      <TimePicker label="Time" step={900} />,
    );
    await user.click(screen.getByLabelText('Time'));
    expect(
      within(column('minutes'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['00', '15', '30', '45']);
    unmountSteps();

    // Clear sets value to null.
    const onClear = vi.fn();
    const { unmount: unmountClear } = render(
      <TimePicker label="Time" value="10:00" onChange={onClear} />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClear).toHaveBeenCalledWith(null);
    expect(screen.queryByRole('dialog')).toBeNull();
    unmountClear();

    // Works without onChange.
    render(<TimePicker label="Time" value="10:00" />);
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'OK' }));
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'Now' }));
    await user.type(screen.getByLabelText('Time'), '11:00');
    await user.click(document.body);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('avoids duplicate onChange on typing + OK and avoids stale flag after clicking options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { unmount } = render(
      <TimePicker label="Time" value="10:00" onChange={onChange} />,
    );
    const input = screen.getByLabelText('Time');
    await user.click(input);
    await user.clear(input);
    await user.type(input, '11:30');
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    unmount();

    const onTabChange = vi.fn();
    render(<TimePicker label="Time" value="10:00" onChange={onTabChange} />);
    const tabInput = screen.getByLabelText('Time');
    await user.click(tabInput);
    await user.click(option('hours', '12'));
    await user.click(option('minutes', '15'));
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onTabChange).toHaveBeenLastCalledWith('12:15');

    onTabChange.mockClear();
    await user.clear(tabInput);
    await user.type(tabInput, '14:30');
    await user.tab();
    expect(onTabChange).toHaveBeenCalledWith('14:30');
  });

  test('handles 12-hour picking, locale 12-hour, parent PM updates, and empty 12 AM default', async () => {
    const user = userEvent.setup();

    // Picks AM/PM and 12/3 hours.
    const onChange = vi.fn();
    const { unmount: unmount12 } = render(
      <Controlled initialValue="10:00" onChange={onChange} use12Hour />,
    );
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
    unmount12();

    // Starts at PM value.
    const onPm = vi.fn();
    const { unmount: unmountPm } = render(
      <TimePicker label="Time" value="14:30" onChange={onPm} use12Hour />,
    );
    await user.click(screen.getByLabelText('Time'));
    expect(option('hours', '2')).toHaveAttribute('aria-selected', 'true');
    expect(option('period', 'PM')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onPm).toHaveBeenLastCalledWith('14:30');
    unmountPm();

    // Uses 12 hours from locale with PM value.
    const onLocale = vi.fn();
    const { unmount: unmountLocale } = render(
      <TimePicker
        label="Time"
        value="18:00"
        onChange={onLocale}
        locale="en-US"
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.click(option('minutes', '15'));
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onLocale).toHaveBeenLastCalledWith('18:15');
    unmountLocale();

    // Follows PM value from parent rerender.
    const onParent = vi.fn();
    const { rerender, unmount: unmountParent } = render(
      <TimePicker label="Time" value="09:00" onChange={onParent} use12Hour />,
    );
    rerender(
      <TimePicker label="Time" value="23:45" onChange={onParent} use12Hour />,
    );
    await user.click(screen.getByLabelText('Time'));
    expect(option('hours', '11')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onParent).toHaveBeenLastCalledWith('23:45');
    unmountParent();

    // Starts at 12 AM without a value.
    const onEmpty = vi.fn();
    render(<TimePicker label="Time" onChange={onEmpty} use12Hour />);
    await user.click(screen.getByLabelText('Time'));
    expect(option('hours', '12')).toHaveAttribute('aria-selected', 'true');
    expect(option('period', 'AM')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onEmpty).toHaveBeenLastCalledWith('00:00');
  });

  test('preserves or updates value when toggling use12Hour', async () => {
    const user = userEvent.setup();
    for (const [value, from, to, hourOption] of [
      ['17:10', false, true, '5'],
      ['17:10', true, false, '17'],
      ['08:10', false, true, '8'],
    ] as const) {
      const onChange = vi.fn();
      const { rerender, unmount } = render(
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
      expect(
        option('hours', hourOption),
        `${value} ${from}->${to}`,
      ).toHaveAttribute('aria-selected', 'true');
      await user.click(screen.getByRole('button', { name: 'OK' }));
      expect(onChange, `${value} ${from}->${to}`).toHaveBeenLastCalledWith(
        value,
      );
      unmount();
    }

    // Changing value and use12Hour simultaneously uses the new value.
    const onSimultaneous = vi.fn();
    const { rerender } = render(
      <TimePicker label="Time" value="17:10" onChange={onSimultaneous} />,
    );
    rerender(
      <TimePicker
        label="Time"
        value="20:00"
        onChange={onSimultaneous}
        use12Hour
      />,
    );
    await user.click(screen.getByLabelText('Time'));
    expect(option('hours', '8')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onSimultaneous).toHaveBeenLastCalledWith('20:00');
  });

  test('disables options outside min/max (hours, minutes, seconds, period) and blocks OK when range is invalid', async () => {
    const user = userEvent.setup();

    const { unmount: unmount12 } = render(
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
    unmount12();

    // Seconds min/max.
    const onSec = vi.fn();
    const { unmount: unmountSec } = render(
      <TimePicker
        label="Time"
        min="09:00:30"
        max="17:00:15"
        showSeconds
        onChange={onSec}
      />,
    );
    await user.click(screen.getByLabelText('Time'));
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
    expect(onSec).toHaveBeenCalledWith('17:00:15');
    unmountSec();

    // Disables period with no allowed time.
    const { unmount: unmountPeriod } = render(
      <TimePicker label="Time" min="13:00" use12Hour />,
    );
    await user.click(screen.getByLabelText('Time'));
    expect(option('period', 'AM')).toBeDisabled();
    unmountPeriod();

    // OK does nothing when min > max.
    const onInvalid = vi.fn();
    render(
      <TimePicker label="Time" min="12:00" max="11:00" onChange={onInvalid} />,
    );
    await user.click(screen.getByLabelText('Time'));
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(onInvalid).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('<TimePicker /> keyboard in the columns', () => {
  let user: ReturnType<typeof userEvent.setup>;
  beforeEach(() => {
    user = userEvent.setup();
  });

  async function openWithKeyboard(element: React.ReactElement) {
    const result = render(element);
    await user.tab();
    await user.keyboard('{ArrowDown}');
    await flush();
    return result;
  }

  const key = async (keys: string) => {
    await user.keyboard(keys);
    await flush();
  };

  test('navigates inside columns with arrows, Home, and End, skipping disabled options', async () => {
    const { unmount: unmountStay } = render(<Controlled />);
    await user.click(screen.getByLabelText('Time'));
    await user.keyboard('{ArrowDown}');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(column('hours')).toContainElement(
      document.activeElement as HTMLElement,
    );
    await user.keyboard('{ArrowRight}');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(column('minutes')).toContainElement(
      document.activeElement as HTMLElement,
    );
    expect(document.activeElement).toHaveTextContent('30');
    await user.keyboard('{ArrowDown}');
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(column('minutes')).toContainElement(
      document.activeElement as HTMLElement,
    );
    expect(document.activeElement).toHaveTextContent('31');
    unmountStay();

    const { unmount: unmountNav } = await openWithKeyboard(
      <TimePicker label="Time" value="10:00" />,
    );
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
    unmountNav();

    // Skips disabled options.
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

  test('moves across columns and footer buttons with Tab, Shift+Tab, and left/right arrows', async () => {
    const { unmount: unmountCols } = await openWithKeyboard(
      <TimePicker label="Time" value="10:20:30" showSeconds use12Hour />,
    );
    const input = screen.getByLabelText('Time');
    expect(option('hours', '10')).toHaveFocus();
    await key('{ArrowLeft}');
    expect(option('hours', '10')).toHaveFocus();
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
    await key('{Tab}');
    expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus();
    await key('{Shift>}{Tab}{/Shift}');
    expect(option('period', 'PM')).toHaveFocus();
    await key('{Shift>}{Tab}{/Shift}');
    expect(option('seconds', '30')).toHaveFocus();
    unmountCols();

    // Shift+Tab in hours goes to input; Shift+Tab from OK goes to Now; Tab from OK closes and discards.
    const onChange = vi.fn();
    render(
      <>
        <TimePicker label="Time" value="10:00" onChange={onChange} />
        <input aria-label="Note" />
      </>,
    );
    const timeInput = screen.getByLabelText('Time');
    await user.click(clockButton());
    await flush();
    expect(option('hours', '10')).toHaveFocus();
    await user.tab({ shift: true });
    expect(timeInput).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    act(() => screen.getByRole('button', { name: 'OK' }).focus());
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Now' })).toHaveFocus();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(option('hours', '11'));
    act(() => screen.getByRole('button', { name: 'OK' }).focus());
    await user.tab();
    expect(timeInput).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();

    // Unsaved hour is discarded on reopen, and next Tab moves to Note.
    await user.keyboard('{ArrowDown}');
    await flush();
    expect(option('hours', '10')).toHaveFocus();
    expect(option('hours', '10')).toHaveAttribute('aria-selected', 'true');
    expect(option('minutes', '00')).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{Escape}');
    await user.tab();
    expect(screen.getByLabelText('Note')).toHaveFocus();
  });

  test('handles non-step values, all-disabled columns, and rapid close before focus timer', async () => {
    // Non-step value: opens fine, ArrowRight focuses first minute, Shift+Tab from Clear stops in minutes.
    const { unmount: unmountNonStep } = await openWithKeyboard(
      <TimePicker label="Time" value="09:07" step={300} />,
    );
    expect(option('hours', '09')).toHaveFocus();
    expect(
      within(column('minutes')).queryByRole('option', { selected: true }),
    ).toBeNull();
    await key('{ArrowRight}');
    expect(option('minutes', '00')).toHaveFocus();
    act(() => screen.getByRole('button', { name: 'Clear' }).focus());
    await key('{Shift>}{Tab}{/Shift}');
    expect(option('minutes', '00')).toHaveFocus();
    unmountNonStep();

    // Home/End/ArrowDown do nothing when every option is disabled.
    const { unmount: unmountDisabled } = await openWithKeyboard(
      <TimePicker label="Time" min="12:00" max="11:00" />,
    );
    const first = option('hours', '00');
    expect(first).toBeDisabled();
    fireEvent.keyDown(first, { key: 'Home' });
    fireEvent.keyDown(first, { key: 'End' });
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    await flush();
    expect(option('hours', '00')).toHaveAttribute('aria-selected', 'true');
    unmountDisabled();

    // Closing before focus timer fires leaves picker closed and input focused.
    user = userEvent.setup({ delay: null });
    await openWithKeyboard(<TimePicker label="Time" value="10:00" />);
    await user.keyboard('{ArrowDown}{Escape}');
    await flush();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Time')).toHaveFocus();
  });

  test('commits with Enter/Space, cancels with Escape, and restores focus from columns and buttons', async () => {
    // Escape in columns closes and restores focus.
    const { unmount: unmountEsc } = await openWithKeyboard(
      <TimePicker label="Time" value="10:00" />,
    );
    expect(option('hours', '10')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText('Time')).toHaveFocus();
    unmountEsc();

    // Enter and Space in columns commit and restore focus without reopening.
    for (const k of ['{Enter}', ' '] as const) {
      const onChange = vi.fn();
      const { unmount } = await openWithKeyboard(
        <Controlled onChange={onChange} />,
      );
      const input = screen.getByLabelText('Time');
      expect(option('hours', '09'), k).toHaveFocus();
      await key(`{ArrowDown}${k}`);
      expect(onChange, k).toHaveBeenCalledWith('10:30');
      expect(screen.queryByRole('dialog'), k).toBeNull();
      expect(input, k).toHaveFocus();
      expect(input, k).toHaveValue('10:30');
      await flush();
      expect(screen.queryByRole('dialog'), k).toBeNull();
      unmount();
    }

    // OK, Now, and Clear with keyboard commit and restore focus.
    for (const [name, expected] of [
      ['OK', '09:30'],
      ['Now', expect.stringMatching(/^\d\d:\d\d$/)],
      ['Clear', null],
    ] as const) {
      const onChange = vi.fn();
      const { unmount } = await openWithKeyboard(
        <Controlled onChange={onChange} />,
      );
      const input = screen.getByLabelText('Time');
      act(() => screen.getByRole('button', { name }).focus());
      await user.keyboard('{Enter}');
      expect(onChange, name).toHaveBeenCalledWith(expected);
      expect(screen.queryByRole('dialog'), name).toBeNull();
      expect(input, name).toHaveFocus();
      await flush();
      expect(screen.queryByRole('dialog'), name).toBeNull();
      unmount();
    }
  });

  test('starts at nearest allowed time and clamps minute or time when changing hour or period', async () => {
    for (const [label, props, hour, time] of [
      ['afternoon min in 12h', { min: '13:00', use12Hour: true }, '1', '13:00'],
      ['min with step', { min: '09:15', step: 900 }, '09', '09:15'],
      ['value above max', { value: '22:00', max: '17:30' }, '17', '17:30'],
    ] as const) {
      const onChange = vi.fn();
      const { unmount } = await openWithKeyboard(
        <TimePicker label="Time" {...props} onChange={onChange} />,
      );
      expect(option('hours', hour), label).toHaveFocus();
      await key('{Enter}');
      expect(onChange, label).toHaveBeenCalledWith(time);
      unmount();
    }

    // New hour clamps minute inside min.
    const onHourChange = vi.fn();
    const { unmount: unmountHour } = await openWithKeyboard(
      <TimePicker
        label="Time"
        value="10:15"
        min="09:30"
        onChange={onHourChange}
      />,
    );
    await key('{ArrowUp}');
    expect(option('hours', '09')).toHaveFocus();
    expect(option('minutes', '30')).toHaveAttribute('aria-selected', 'true');
    await key('{Enter}');
    expect(onHourChange).toHaveBeenCalledWith('09:30');
    unmountHour();

    // New period clamps time inside max.
    const onPeriodChange = vi.fn();
    await openWithKeyboard(
      <TimePicker
        label="Time"
        value="10:15"
        max="17:00"
        use12Hour
        onChange={onPeriodChange}
      />,
    );
    await key('{ArrowRight}{ArrowRight}{ArrowDown}');
    expect(option('period', 'PM')).toHaveFocus();
    await key('{Enter}');
    expect(onPeriodChange).toHaveBeenCalledWith('17:00');
  });

  test('restores focus on mouse and screen-reader OK, but not on touch or pen', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    const input = screen.getByLabelText('Time');

    // Mouse OK restores focus.
    await user.click(clockButton());
    await flush();
    await user.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();

    // Touch OK does not focus input (avoids opening virtual keyboard).
    await user.click(clockButton());
    await flush();
    await user.pointer({
      keys: '[TouchA]',
      target: screen.getByRole('button', { name: 'OK' }),
    });
    expect(onChange).toHaveBeenCalledWith('09:30');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).not.toHaveFocus();

    // Screen reader click (no pointer/key events) after an earlier touch still restores focus.
    await user.click(clockButton());
    await flush();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    });
    expect(input).toHaveFocus();

    // Pen OK does not focus input.
    await user.click(clockButton());
    await flush();
    const ok = screen.getByRole('button', { name: 'OK' });
    fireEvent.pointerDown(ok, { pointerType: 'pen' });
    act(() => {
      fireEvent.click(ok);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).not.toHaveFocus();

    // A key after a touch gives focus back to input again.
    await user.click(clockButton());
    await flush();
    await user.pointer({ keys: '[TouchA]', target: option('hours', '10') });
    act(() => option('hours', '10').focus());
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(input).toHaveFocus();
  });
});

describe('<TimePicker /> position', () => {
  const rect = (r: Partial<DOMRect>) =>
    ({
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      width: 0,
      height: 0,
      ...r,
    }) as DOMRect;

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('opens above or below the input depending on available viewport space', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<TimePicker label="Time" />);
    await user.click(screen.getByLabelText('Time'));
    expect(screen.getByRole('dialog').style.top).toBe('4px');
    unmount();

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: HTMLElement) {
        return this.getAttribute('role') === 'dialog'
          ? rect({ width: 300, height: 300 })
          : rect({ top: 700, bottom: 740, left: 900 });
      },
    );
    render(<TimePicker label="Time" />);
    await user.click(screen.getByLabelText('Time'));
    const dialog = screen.getByRole('dialog');
    // jsdom window is 1024 x 768.
    expect(dialog.style.top).toBe('396px');
    expect(dialog.style.left).toBe('720px');
  });

  test('does not render again when the page scrolls', async () => {
    const user = userEvent.setup();
    const onRender = vi.fn();
    render(
      <Profiler id="picker" onRender={onRender}>
        <TimePicker label="Time" showSeconds />
      </Profiler>,
    );
    await user.click(screen.getByLabelText('Time'));
    onRender.mockClear();

    for (let i = 0; i < 20; i++) {
      fireEvent.scroll(window);
    }
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

    expect(onRender).not.toHaveBeenCalled();
  });
});

describe('<TimePicker /> in a Modal', () => {
  const picker = () => screen.queryByRole('dialog', { name: 'Time picker' });

  test('Escape in the input or columns closes only the picker, then a second Escape closes the Modal', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    const { unmount } = render(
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
    unmount();

    // Same when focus is in the columns.
    const onColDismiss = vi.fn();
    render(
      <Modal title="Booking" onDismiss={onColDismiss}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );
    const colInput = await screen.findByLabelText('Time');
    await user.click(clockButton());
    await flush();
    expect(option('hours', '10')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(picker()).toBeNull();
    expect(onColDismiss).not.toHaveBeenCalled();
    expect(colInput).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onColDismiss).toHaveBeenCalledTimes(1);
  });

  test('Escape with focus on the page or in another field reaches the Modal and leaves focus there', async () => {
    const user = userEvent.setup();

    // Focus blurred to page: Escape closes Modal.
    const onBlurDismiss = vi.fn();
    const { unmount: unmountBlur } = render(
      <Modal title="Booking" onDismiss={onBlurDismiss}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );
    const input = await screen.findByLabelText('Time');
    await user.click(input);
    act(() => input.blur());
    expect(picker()).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(picker()).toBeNull();
    expect(onBlurDismiss).toHaveBeenCalledTimes(1);
    unmountBlur();

    // Focus moved to another field inside Modal.
    const onOtherDismiss = vi.fn();
    const { unmount: unmountOther } = render(
      <Modal title="Booking" onDismiss={onOtherDismiss}>
        <TimePicker label="Time" value="10:00" />
        <input aria-label="Note" />
      </Modal>,
    );
    await user.click(await screen.findByLabelText('Time'));
    expect(picker()).toBeInTheDocument();
    act(() => screen.getByLabelText('Note').focus());
    expect(picker()).toBeNull();
    await user.keyboard('{Escape}');
    expect(onOtherDismiss).toHaveBeenCalledTimes(1);
    expect(picker()).toBeNull();
    unmountOther();

    // Outside a Modal, Escape in another field leaves focus there.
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
});

describe('<TimePicker /> in a portal', () => {
  const picker = () => screen.getByRole('dialog', { name: 'Time picker' });

  test('portals outside Panel and inherits ThemeScope colors on the box without its z-index', async () => {
    const user = userEvent.setup();
    const { unmount: unmountPanel } = render(
      <Panel data-testid="panel">
        <TimePicker label="Time" />
      </Panel>,
    );
    await user.click(screen.getByLabelText('Time'));
    expect(screen.getByTestId('panel')).not.toContainElement(picker());
    unmountPanel();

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

  test('portals into Modal (not inert) and native <dialog> (Escape from columns closes one layer at a time)', async () => {
    const user = userEvent.setup();

    const { unmount: unmountModal } = render(
      <Modal title="Booking" onDismiss={() => {}}>
        <TimePicker label="Time" value="10:00" />
      </Modal>,
    );
    await user.click(await screen.findByLabelText('Time'));
    const modal = screen.getByRole('dialog', { name: 'Booking' });
    expect(picker().closest('[inert]')).toBeNull();
    expect(modal.parentElement).toContainElement(picker());
    unmountModal();

    render(
      <dialog open data-testid="native" lang="nb">
        <TimePicker label="Time" value="10:00" />
      </dialog>,
    );
    const native = watchDialogEscape(screen.getByTestId('native'));
    const input = screen.getByLabelText('Time');
    await user.click(clockButton());
    await flush();
    expect(screen.getByTestId('native')).toContainElement(picker());
    expect(picker()).toHaveAttribute('lang', 'nb');
    expect(option('hours', '10')).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Time picker' })).toBeNull();
    expect(input).toHaveFocus();
    expect(native.closed).toEqual([false]);

    await user.keyboard('{Escape}');
    expect(native.closed).toEqual([false, true]);
  });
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
