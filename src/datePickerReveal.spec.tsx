import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { revealFocusInPopup } from './revealInPopup';
import { dayName } from './testDayName';

vi.mock('./revealInPopup', () => ({ revealFocusInPopup: vi.fn() }));

const value = new Date(2026, 9, 17);

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

const sleep = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 50)));

test.each([
  ['DatePicker', () => <DatePicker label="Date" value={value} />],
  [
    'DateRangePicker',
    () => <DateRangePicker label="Date" value={{ start: value, end: value }} />,
  ],
])(
  '<%s /> scrolls the popup to the focused day, but not after a press with a pointer',
  async (_, Picker) => {
    const user = userEvent.setup();
    render(<Picker />);
    const reveal = vi.mocked(revealFocusInPopup);

    // Placed after it opens.
    await user.click(screen.getByRole('combobox'));
    await waitFor(() => expect(reveal).toHaveBeenCalled());

    // Placed again, like after a resize, after a press on a day.
    const day = screen.getByRole('gridcell', {
      name: dayName('Tuesday, October 20, 2026'),
    });
    fireEvent.pointerDown(day, { pointerType: 'mouse' });
    reveal.mockClear();
    act(() => day.focus());
    fireEvent(window, new Event('resize'));
    await sleep();

    expect(reveal).not.toHaveBeenCalled();

    // A key in the calendar ends that.
    fireEvent.keyDown(day, { key: 'Shift' });
    fireEvent(window, new Event('resize'));
    await waitFor(() => expect(reveal).toHaveBeenCalled());
  },
);
