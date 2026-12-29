import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Rating, useRatingState } from './Rating';
import { Playground } from './Rating.stories';

function Controlled({ name, testId }: { name?: string; testId: string }) {
  const state = useRatingState(0);
  return (
    <div data-testid={testId}>
      <Rating name={name} {...state} />
      <output>{state.value}</output>
    </div>
  );
}

const stars = (testId: string) =>
  screen.getByTestId(testId).querySelectorAll('label');

test.each([0, NaN, Infinity])(
  'a max of %s sends zero without an invisible tab stop',
  async (max) => {
    const user = userEvent.setup();
    const form = (limit: number) => (
      <form>
        <button type="button">Before</button>
        <Rating name="stars" max={limit} />
        <button type="button">After</button>
      </form>
    );
    const { rerender } = render(form(max));
    const before = screen.getByText<HTMLButtonElement>('Before');

    await user.tab();

    expect(before).toHaveFocus();

    await user.tab();

    expect(screen.getByText('After')).toHaveFocus();
    expect(new FormData(before.form!).get('stars')).toBe('0');

    rerender(form(3));
    await user.tab({ shift: true });

    expect(screen.getByRole('radio', { name: 'No rating' })).toHaveFocus();
  },
);

test.each([
  ['without a name', undefined],
  ['with the same name', 'rating'],
])('two ratings %s work on their own', async (_, name) => {
  render(
    <>
      <Controlled name={name} testId="first" />
      <Controlled name={name} testId="second" />
    </>,
  );

  await userEvent.click(stars('second')[3]);

  expect(screen.getAllByRole('status')[0]).toHaveTextContent('0');
  expect(screen.getAllByRole('status')[1]).toHaveTextContent('3');
});

test('<Rating /> calls onChange with the name and value', async () => {
  const onChange = vi.fn();
  render(<Rating name="stars" value={0} onChange={onChange} />);

  await userEvent.click(screen.getAllByRole('radio')[4]);

  expect(onChange).toHaveBeenCalledWith({
    target: { name: 'stars', value: 4 },
  });
});

test('<Rating showLabel /> shows the label for the value', () => {
  render(
    <Rating
      value={2}
      labels={['Bad', 'Okay', 'Good']}
      showLabel
      onChange={() => {}}
    />,
  );

  expect(screen.getByText('Okay')).toBeInTheDocument();
});

test.each([
  [3.5, '4 stars', 'Great'],
  [3.4, '3 stars', 'Good'],
  [9, '5 stars', 'Best'],
  [-2, 'No rating', undefined],
  [NaN, 'No rating', undefined],
])('<Rating value={%s} /> checks %s', (value, checked, label) => {
  render(
    <Rating
      value={value}
      labels={['Bad', 'Okay', 'Good', 'Great', 'Best']}
      showLabel
      onChange={() => {}}
    />,
  );

  const radios = screen.getAllByRole<HTMLInputElement>('radio');

  expect(radios.filter((radio) => radio.checked)).toEqual([
    screen.getByRole('radio', { name: new RegExp(`^${checked}`) }),
  ]);

  if (label) {
    expect(screen.getByText(label)).toBeInTheDocument();
  } else {
    expect(screen.queryByText(/Bad|Okay|Good|Great|Best/)).toBeNull();
  }
});

test.each([
  [3.5, 4, '3 stars', 3],
  [NaN, 2, 'No rating', 0],
  [Infinity, 2, 'No rating', 0],
  [-1, 2, 'No rating', 0],
])(
  '<Rating max={%s} value={%s} /> checks %s and sends it',
  (max, value, checked, sent) => {
    render(
      <form data-testid="form">
        <Rating name="stars" max={max} value={value} onChange={() => {}} />
      </form>,
    );
    const radios = screen.getAllByRole<HTMLInputElement>('radio');

    expect(radios).toHaveLength(sent + 1);
    expect(radios.filter((radio) => radio.checked)).toEqual([
      screen.getByRole('radio', { name: checked }),
    ]);

    const form = screen.getByTestId<HTMLFormElement>('form');

    expect(new FormData(form).get('stars')).toBe(`${sent}`);
  },
);

test('<Rating /> names each star for screen readers', () => {
  render(
    <Rating value={0} labels={['Bad', 'Okay']} max={3} onChange={() => {}} />,
  );

  expect(
    screen
      .getAllByRole('radio')
      .map((radio) => radio.getAttribute('aria-label')),
  ).toEqual(['No rating', '1 star, Bad', '2 stars, Okay', '3 stars']);
  expect(
    screen.getByRole('radio', { name: '2 stars, Okay' }),
  ).toBeInTheDocument();
});

test('<Rating /> without value keeps its own state', async () => {
  const onChange = vi.fn();
  render(<Rating name="stars" defaultValue={1} onChange={onChange} />);
  const radios = screen.getAllByRole('radio');

  expect(radios[1]).toBeChecked();

  await userEvent.click(radios[3]);

  expect(radios[3]).toBeChecked();
  expect(onChange).toHaveBeenCalledWith({
    target: { name: 'stars', value: 3 },
  });
});

test('a canceled star keeps the current rating until the form resets', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <form aria-label="Review">
      <Rating
        name="stars"
        defaultValue={2}
        onChange={onChange}
        onClickCapture={(event) => {
          if ((event.target as HTMLInputElement).value === '1') {
            event.preventDefault();
          }
        }}
      />
      <button type="reset">Reset</button>
    </form>,
  );
  const form = screen.getByRole<HTMLFormElement>('form');
  const radios = screen.getAllByRole<HTMLInputElement>('radio');

  await user.click(radios[3].labels![0]);
  await user.click(radios[1].labels![0]);

  expect(onChange).toHaveBeenCalledOnce();
  expect(radios[3]).toBeChecked();
  expect(new FormData(form).get('stars')).toBe('3');

  await user.click(screen.getByText('Reset'));

  expect(radios[2]).toBeChecked();
  expect(new FormData(form).get('stars')).toBe('2');
});

test('Rating Playground keeps a picked star when there are fewer stars', async () => {
  const user = userEvent.setup();
  render(<Playground />);
  const checked = () =>
    within(screen.getByRole('group', { name: 'How was your stay?' }))
      .getAllByRole<HTMLInputElement>('radio')
      .filter((radio) => radio.checked)
      .map((radio) => radio.value);

  expect(checked()).toEqual(['4']);

  await user.click(screen.getByRole('radio', { name: '3' }));

  expect(checked()).toEqual(['3']);
});

test('<Rating /> goes back to defaultValue on a form reset', async () => {
  const user = userEvent.setup();
  render(
    <form>
      <Rating
        name="stars"
        defaultValue={2}
        labels={['Bad', 'Poor', 'Okay', 'Good', 'Great']}
        showLabel
      />
      <button type="reset">Reset</button>
    </form>,
  );

  await user.click(screen.getByRole('radio', { name: '4 stars, Good' }));

  expect(screen.getByText('Good')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Reset' }));

  // The label follows the stars back.
  expect(await screen.findByText('Poor')).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '2 stars, Poor' })).toBeChecked();
  expect(screen.queryByText('Good')).toBeNull();
});

test('<Rating /> takes a name for its group and HTML props', () => {
  const ref = createRef<HTMLDivElement>();
  render(
    <>
      <span id="stay">How was your stay?</span>
      <Rating
        aria-labelledby="stay"
        ref={ref}
        className="custom"
        style={{ marginTop: 8 }}
        data-testid="rating"
        disabled
      />
    </>,
  );

  const group = screen.getByRole('group', { name: 'How was your stay?' });

  expect(group).toBe(ref.current);
  expect(group).toBe(screen.getByTestId('rating'));
  expect(group).toHaveClass('custom');
  expect(group).toHaveStyle({ marginTop: '8px' });
  expect(group).toHaveAttribute('aria-disabled', 'true');
  expect(within(group).getAllByRole('radio')[1]).toBeDisabled();
});

test('<Rating /> is named with aria-label', () => {
  render(<Rating aria-label="Stars" />);

  expect(screen.getByRole('group', { name: 'Stars' })).not.toHaveAttribute(
    'aria-disabled',
  );
});

test('decorative stars do not repeat the radio names', () => {
  render(<Rating aria-label="Quality" />);
  for (const star of screen.getAllByText('★')) {
    expect(star.closest('[aria-hidden=true]')).not.toBeNull();
  }
  for (const radio of screen.getAllByRole('radio')) {
    expect(radio).toHaveAccessibleName();
  }
});
