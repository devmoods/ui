import { act, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';

import { Segment, SegmentedControl } from './SegmentedControl';
import { FilterBar, InAForm, Playground } from './SegmentedControl.stories';

const OPTIONS = [
  { value: 'all', label: 'All', count: 7 },
  { value: 'open', label: 'Open', count: 3 },
  { value: 'done', label: 'Done', count: 0 },
];

const radio = (name: string | RegExp) => screen.getByRole('radio', { name });
const checkedValue = () =>
  screen
    .queryAllByRole('radio')
    .filter((input) => (input as HTMLInputElement).checked)
    .map((input) => (input as HTMLInputElement).value);

test('is a radio group with the name it is given', () => {
  render(<SegmentedControl aria-label="Show" options={OPTIONS} value="all" />);

  expect(screen.getByRole('radiogroup', { name: 'Show' })).toBeInTheDocument();
  expect(screen.getAllByRole('radio')).toHaveLength(3);
});

// A space between the label and the count, or it is read as "Open3".
test('the count is part of the name of the option, also a count of 0', () => {
  render(<SegmentedControl aria-label="Show" options={OPTIONS} value="all" />);

  expect(radio('Open 3')).toBeInTheDocument();
  expect(radio('Done 0')).toBeInTheDocument();
});

test('an option without a count has no badge', () => {
  render(
    <SegmentedControl
      aria-label="Show"
      options={[{ value: 'a', label: 'A' }]}
      value="a"
    />,
  );

  expect(radio('A')).toBeInTheDocument();
  expect(radio('A').closest('label')!.children).toHaveLength(2);
});

test('an icon option takes its name from aria-label', () => {
  render(
    <SegmentedControl
      aria-label="View"
      options={[{ value: 'map', label: '🗺', 'aria-label': 'Map' }]}
      value="map"
    />,
  );

  expect(radio('Map')).toBeChecked();
});

test('a controlled control calls onChange and waits for the new value', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <SegmentedControl
      aria-label="Show"
      options={OPTIONS}
      value="all"
      onChange={onChange}
    />,
  );

  await user.click(screen.getByText('Open'));

  expect(onChange).toHaveBeenCalledWith(
    'open',
    expect.objectContaining({ target: radio('Open 3') }),
  );
  expect(checkedValue()).toEqual(['all']);
});

test('a controlled control shows the new value from its parent', async () => {
  const user = userEvent.setup();
  function Controlled() {
    const [value, setValue] = useState('all');
    return (
      <SegmentedControl
        aria-label="Show"
        options={OPTIONS}
        value={value}
        onChange={setValue}
      />
    );
  }
  render(<Controlled />);

  await user.click(screen.getByText('Done'));

  expect(checkedValue()).toEqual(['done']);
});

test('value null checks no option, and Tab goes to the first one', async () => {
  const user = userEvent.setup();
  render(<SegmentedControl aria-label="Show" options={OPTIONS} value={null} />);

  expect(checkedValue()).toEqual([]);
  await user.tab();
  expect(radio('All 7')).toHaveFocus();
});

test('a value that is no option checks no option', () => {
  render(
    <SegmentedControl aria-label="Show" options={OPTIONS} value="missing" />,
  );

  expect(checkedValue()).toEqual([]);
});

test('without value it keeps its own value from defaultValue', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <SegmentedControl
      aria-label="Show"
      options={OPTIONS}
      defaultValue="open"
      onChange={onChange}
    />,
  );
  expect(checkedValue()).toEqual(['open']);

  await user.click(screen.getByText('Done'));

  expect(checkedValue()).toEqual(['done']);
  expect(onChange).toHaveBeenCalledWith('done', expect.anything());
});

test('without value or defaultValue no option is checked until one is picked', async () => {
  const user = userEvent.setup();
  render(<SegmentedControl aria-label="Show" options={OPTIONS} />);
  expect(checkedValue()).toEqual([]);

  await user.click(screen.getByText('All'));

  expect(checkedValue()).toEqual(['all']);
});

test('an empty value is an option like the others', async () => {
  const user = userEvent.setup();
  render(
    <SegmentedControl
      aria-label="Status"
      options={[
        { value: '', label: 'All' },
        { value: 'new', label: 'New' },
      ]}
      defaultValue=""
    />,
  );
  expect(radio('All')).toBeChecked();

  await user.click(screen.getByText('New'));

  expect(radio('New')).toBeChecked();
});

test('Tab goes to the checked option, and the arrow keys pick another', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <>
      <SegmentedControl
        aria-label="Show"
        options={OPTIONS}
        defaultValue="open"
        onChange={onChange}
      />
      <button type="button">After</button>
    </>,
  );

  await user.tab();
  expect(radio('Open 3')).toHaveFocus();

  await user.keyboard('{ArrowRight}');
  expect(radio('Done 0')).toHaveFocus();
  expect(radio('Done 0')).toBeChecked();
  expect(onChange).toHaveBeenLastCalledWith('done', expect.anything());

  // One tab stop for the whole group.
  await user.tab();
  expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('a disabled control can not be changed', async () => {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  const onChange = vi.fn();
  render(
    <SegmentedControl
      aria-label="Show"
      options={OPTIONS}
      defaultValue="all"
      onChange={onChange}
      disabled
    />,
  );

  expect(screen.getByRole('radiogroup')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  for (const input of screen.getAllByRole('radio')) {
    expect(input).toBeDisabled();
  }
  await user.click(screen.getByText('Open'));

  expect(checkedValue()).toEqual(['all']);
  expect(onChange).not.toHaveBeenCalled();
});

test('an option can be disabled on its own, and the group can not turn that off', () => {
  render(
    <SegmentedControl aria-label="Show" value="all" disabled={false}>
      <Segment value="all">All</Segment>
      <Segment value="open" disabled>
        Open
      </Segment>
    </SegmentedControl>,
  );

  expect(screen.getByRole('radiogroup')).not.toHaveAttribute('aria-disabled');
  expect(radio('All')).toBeEnabled();
  expect(radio('Open')).toBeDisabled();
  expect(radio('Open').closest('label')).toHaveAttribute(
    'data-disabled',
    'true',
  );
});

test('a disabled option in the options can not be picked', async () => {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <SegmentedControl
      aria-label="Show"
      options={[
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B', disabled: true },
      ]}
      defaultValue="a"
    />,
  );

  await user.click(screen.getByText('B'));

  expect(radio('B')).toBeDisabled();
  expect(checkedValue()).toEqual(['a']);
});

test('options and children can be used together', () => {
  render(
    <SegmentedControl
      aria-label="Show"
      options={[{ value: 'a', label: 'A' }]}
      value="b"
    >
      <Segment value="b" count={2}>
        B
      </Segment>
    </SegmentedControl>,
  );

  expect(radio('A')).not.toBeChecked();
  expect(radio('B 2')).toBeChecked();
});

test('a Segment keeps its own class, style, ref and props', () => {
  const ref = createRef<HTMLInputElement>();
  const callbackRef = vi.fn();
  render(
    <SegmentedControl aria-label="Show" value="a">
      <Segment
        value="a"
        className="mine"
        style={{ marginTop: '7px' }}
        ref={ref}
        data-testid="segment"
      >
        A
      </Segment>
      <Segment value="b" ref={callbackRef}>
        B
      </Segment>
    </SegmentedControl>,
  );

  const label = radio('A').closest('label')!;
  expect(label).toHaveClass('mine');
  expect(label.classList.length).toBeGreaterThan(1);
  expect(label.style.marginTop).toBe('7px');
  expect(ref.current).toBe(radio('A'));
  expect(callbackRef).toHaveBeenCalledWith(radio('B'));
  expect(screen.getByTestId('segment')).toBe(radio('A'));
});

test("a Segment's onChange runs first and can keep the value", async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onSegmentChange = vi.fn((e: { preventDefault: () => void }) =>
    e.preventDefault(),
  );
  render(
    <SegmentedControl aria-label="Show" defaultValue="a" onChange={onChange}>
      <Segment value="a">A</Segment>
      <Segment value="b" onChange={onSegmentChange}>
        B
      </Segment>
    </SegmentedControl>,
  );

  await user.click(screen.getByText('B'));

  expect(onSegmentChange).toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();
  expect(checkedValue()).toEqual(['a']);
});

test('a Segment outside a SegmentedControl says what is wrong', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Segment value="a">A</Segment>)).toThrow(
    'Segment must be inside a SegmentedControl.',
  );
  consoleError.mockRestore();
});

test('the root keeps its own class, style and props', () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <SegmentedControl
      aria-label="Show"
      options={OPTIONS}
      value="all"
      ref={ref}
      className="mine"
      style={{ marginTop: '7px' }}
      id="filters"
    />,
  );

  const group = screen.getByRole('radiogroup');
  expect(ref.current).toBe(group);
  expect(group).toHaveClass('mine');
  expect(group.classList.length).toBeGreaterThan(1);
  expect(group.style.marginTop).toBe('7px');
  expect(group).toHaveAttribute('id', 'filters');
});

test('size and fullWidth go to the root, also responsive', () => {
  const { rerender } = render(
    <SegmentedControl aria-label="Show" options={OPTIONS} value="all" />,
  );
  const group = screen.getByRole('radiogroup');
  expect(group).toHaveAttribute('data-size', 'm');
  expect(group.style.getPropertyValue('--SegmentedControl-display')).toBe(
    'inline-flex',
  );
  expect(group.style.getPropertyValue('--SegmentedControl-align')).toBe(
    'flex-start',
  );

  rerender(
    <SegmentedControl
      aria-label="Show"
      options={OPTIONS}
      value="all"
      size="s"
      fullWidth
    />,
  );
  expect(group).toHaveAttribute('data-size', 's');
  expect(group.style.getPropertyValue('--SegmentedControl-display')).toBe(
    'flex',
  );
  expect(group.style.getPropertyValue('--SegmentedControl-flex')).toBe('1 1 0');
  expect(group.style.getPropertyValue('--SegmentedControl-align')).toBe(
    'stretch',
  );
  expect(group.style.getPropertyValue('--SegmentedControl-width')).toBe('100%');

  rerender(
    <SegmentedControl
      aria-label="Show"
      options={OPTIONS}
      value="all"
      fullWidth={[true, false, false]}
    />,
  );
  // One value per screen size, from the breakpoint variables.
  expect(group.style.getPropertyValue('--SegmentedControl-display')).toMatch(
    /--dmk-bp-0/,
  );
});

test('two controls without a name are separate groups', async () => {
  const user = userEvent.setup();
  render(
    <>
      <div data-testid="first">
        <SegmentedControl aria-label="A" options={OPTIONS} defaultValue="all" />
      </div>
      <div data-testid="second">
        <SegmentedControl aria-label="B" options={OPTIONS} defaultValue="all" />
      </div>
    </>,
  );
  const first = within(screen.getByTestId('first'));
  const second = within(screen.getByTestId('second'));
  expect(first.getAllByRole('radio')[0].getAttribute('name')).not.toBe(
    second.getAllByRole('radio')[0].getAttribute('name'),
  );

  await user.click(second.getByText('Done'));

  expect(first.getByRole('radio', { name: 'All 7' })).toBeChecked();
  expect(second.getByRole('radio', { name: 'Done 0' })).toBeChecked();
});

describe('in a form', () => {
  const sent = () =>
    [...new FormData(screen.getByTestId<HTMLFormElement>('form'))].map(
      ([key, value]) => `${key}=${String(value)}`,
    );

  test('sends the value under its name', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form">
        <SegmentedControl
          aria-label="Show"
          name="show"
          options={OPTIONS}
          defaultValue="all"
        />
      </form>,
    );
    expect(sent()).toEqual(['show=all']);

    await user.click(screen.getByText('Open'));

    expect(sent()).toEqual(['show=open']);
  });

  test('a reset goes back to the latest defaultValue', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <form data-testid="form">
        <SegmentedControl
          aria-label="Show"
          name="show"
          options={OPTIONS}
          defaultValue="all"
        />
      </form>,
    );
    rerender(
      <form data-testid="form">
        <SegmentedControl
          aria-label="Show"
          name="show"
          options={OPTIONS}
          defaultValue="done"
        />
      </form>,
    );
    await user.click(screen.getByText('Open'));

    act(() => screen.getByTestId<HTMLFormElement>('form').reset());

    expect(sent()).toEqual(['show=done']);
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    expect(checkedValue()).toEqual(['done']);

    // The control holds the default too, so a new render keeps it.
    rerender(
      <form data-testid="form">
        <SegmentedControl
          aria-label="Show"
          name="show"
          options={OPTIONS.map((option) => ({ ...option, count: 1 }))}
          defaultValue="done"
        />
      </form>,
    );
    expect(checkedValue()).toEqual(['done']);
  });

  test("the group's onChange can stop a change, and the shown, checked and sent values agree", async () => {
    const user = userEvent.setup();
    let allow = false;
    const onChange = vi.fn((_value: string, e: { preventDefault(): void }) => {
      if (!allow) {
        e.preventDefault();
      }
    });
    render(
      <form data-testid="form">
        <SegmentedControl
          aria-label="Show"
          name="show"
          options={OPTIONS}
          defaultValue="all"
          onChange={onChange}
        />
      </form>,
    );
    const raised = () =>
      [...document.querySelectorAll('label[data-checked="true"]')].map(
        (label) => label.querySelector('input')!.value,
      );

    await user.click(screen.getByText('Open'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(checkedValue()).toEqual(['all']);
    expect(raised()).toEqual(['all']);
    expect(sent()).toEqual(['show=all']);

    allow = true;
    await user.click(screen.getByText('Open'));
    expect(checkedValue()).toEqual(['open']);
    expect(raised()).toEqual(['open']);
    expect(sent()).toEqual(['show=open']);
  });

  test('a stopped reset keeps the value', async () => {
    const user = userEvent.setup();
    render(
      <form data-testid="form" onReset={(e) => e.preventDefault()}>
        <SegmentedControl
          aria-label="Show"
          name="show"
          options={OPTIONS}
          defaultValue="all"
        />
      </form>,
    );
    await user.click(screen.getByText('Open'));

    act(() => screen.getByTestId<HTMLFormElement>('form').reset());
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

    expect(checkedValue()).toEqual(['open']);
  });
});

test('with Segment children, onChange gets a string, as a child can have any value', () => {
  type Status = 'open' | 'done';
  const onStatus = (status: Status) => status;
  const onText = (text: string) => text;
  const children = (
    <SegmentedControl<Status> aria-label="Show" onChange={onText}>
      <Segment value="closed">Closed</Segment>
    </SegmentedControl>
  );
  const typed = (
    // @ts-expect-error A Segment child can give a value that is no Status.
    <SegmentedControl<Status> aria-label="Show" onChange={onStatus}>
      <Segment value="closed">Closed</Segment>
    </SegmentedControl>
  );
  const mixed = (
    <SegmentedControl<Status>
      aria-label="Show"
      options={[{ value: 'open', label: 'Open' }]}
      // @ts-expect-error Options and children together also give a string.
      onChange={onStatus}
    >
      <Segment value="closed">Closed</Segment>
    </SegmentedControl>
  );
  // Without a type argument, the options give the type.
  const inferred = (
    <SegmentedControl
      aria-label="Show"
      options={[
        { value: 'open', label: 'Open' },
        { value: 'done', label: 'Done' },
      ]}
      onChange={(status) => onStatus(status)}
    />
  );
  expect([children, typed, mixed, inferred]).toHaveLength(4);
});

test('the value is typed from the options', () => {
  type Status = 'open' | 'done';
  const onChange = (status: Status) => status;
  render(
    <SegmentedControl<Status>
      aria-label="Show"
      value="open"
      onChange={onChange}
      options={[
        { value: 'open', label: 'Open' },
        { value: 'done', label: 'Done' },
      ]}
    />,
  );
  // @ts-expect-error A value that is no Status.
  const wrong = <SegmentedControl<Status> value="closed" />;
  expect(wrong).toBeTruthy();
});

describe('stories', () => {
  test('Playground changes the control', async () => {
    const user = userEvent.setup();
    render(<Playground />);
    const group = screen.getByRole('radiogroup', { name: 'Period' });

    await user.click(within(group).getByText('Month'));
    expect(
      within(group).getByRole('radio', { name: 'Month 73' }),
    ).toBeChecked();

    await user.click(screen.getByText('Small'));
    expect(group).toHaveAttribute('data-size', 's');
    await user.click(screen.getByRole('switch', { name: 'Full width' }));
    expect(group.style.getPropertyValue('--SegmentedControl-display')).toBe(
      'flex',
    );
    await user.click(screen.getByRole('switch', { name: 'Year disabled' }));
    expect(
      within(group).getByRole('radio', { name: 'Year 912' }),
    ).toBeDisabled();
    await user.click(screen.getByRole('switch', { name: 'Counts' }));
    expect(within(group).getByRole('radio', { name: 'Year' })).toBeDisabled();
    await user.click(screen.getByRole('switch', { name: 'Disabled' }));
    expect(within(group).getByRole('radio', { name: 'Day' })).toBeDisabled();
    const code = document.querySelector('pre')!.textContent;
    expect(code).toMatch(/size="s"/);
    expect(code).toMatch(/disabled: true/);
  });

  test('FilterBar filters the list and counts what the search finds', async () => {
    const user = userEvent.setup();
    render(<FilterBar />);

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByText('Done'));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    await user.click(screen.getByText('All'));
    expect(screen.getAllByRole('listitem')).toHaveLength(7);

    await user.type(screen.getByRole('searchbox'), 'bill');
    expect(radio('All 1')).toBeChecked();
    expect(radio('Open 0')).toBeInTheDocument();

    await user.click(screen.getByText('Open'));
    expect(screen.getByText('No tasks here.')).toBeInTheDocument();
  });

  test('InAForm sends the view and resets it', async () => {
    const user = userEvent.setup();
    render(<InAForm />);

    await user.click(radio('Map'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Sent: view=map')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    expect(radio('List')).toBeChecked();
  });
});
