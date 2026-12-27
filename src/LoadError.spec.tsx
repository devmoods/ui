import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';

import { LoadError, type LoadErrorProps } from './LoadError';
import { WithUseQuery } from './LoadError.stories';
import { LocaleProvider } from './LocaleProvider';
import { useQuery } from './useQuery';

test('<LoadError /> says what failed, and tries again', async () => {
  const user = userEvent.setup();
  const onRetry = vi.fn();
  render(
    <LoadError
      title="Could not load the orders"
      description="Check your connection."
      actions={<a href="/">Go home</a>}
      onRetry={onRetry}
      className="mine"
      size="s"
      titleAs="h4"
    >
      Error 503
    </LoadError>,
  );
  const message = screen.getByRole('alert');

  expect(message).toHaveClass('mine');
  expect(message).toHaveAttribute('data-size', 's');
  expect(message).toHaveTextContent('Check your connection.');
  expect(message).toHaveTextContent('Error 503');
  expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent(
    'Could not load the orders',
  );
  expect(screen.getByRole('link', { name: 'Go home' })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Try again' }));

  // Without the event, so a function with an optional argument is safe.
  expect(onRetry.mock.calls).toEqual([[]]);
});

test('<LoadError /> has no button without onRetry', () => {
  render(<LoadError title="You can not see these orders" />);

  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('<LoadError /> has an icon, which can be left out', () => {
  const { container, rerender } = render(<LoadError />);

  expect(container.querySelector('svg')).toBeInTheDocument();

  rerender(<LoadError icon={null} />);

  expect(container.querySelector('svg')).not.toBeInTheDocument();
});

test.each([
  ['en-US', 'Could not load the content', 'Try again'],
  ['nb-NO', 'Kunne ikke laste innholdet', 'Prøv igjen'],
  ['nn-NO', 'Kunne ikkje laste innhaldet', 'Prøv igjen'],
])('<LoadError /> has general words in %s', (locale, title, button) => {
  render(
    <LocaleProvider locale={locale}>
      <LoadError title={false} onRetry={() => {}} />
    </LocaleProvider>,
  );

  expect(screen.getByRole('heading')).toHaveTextContent(title);
  expect(screen.getByRole('button', { name: button })).toBeInTheDocument();
});

test('<LoadError /> tells screen readers each time a new try fails', () => {
  const props: LoadErrorProps = { title: 'Failed', onRetry: () => {} };
  const { rerender } = render(<LoadError {...props} />);
  const message = screen.getByRole('alert');

  expect(message).not.toHaveTextContent('It failed again');

  for (let tries = 0; tries < 2; tries++) {
    rerender(<LoadError {...props} isPending />);

    expect(message).not.toHaveTextContent('It failed again');

    rerender(<LoadError {...props} />);

    expect(message).toHaveTextContent('It failed again');
  }
});

test('<LoadError /> keeps focus on a link in the title when a new try fails', async () => {
  const user = userEvent.setup();
  const props: LoadErrorProps = {
    title: <a href="/orders">The orders</a>,
    onRetry: () => {},
  };
  const { rerender } = render(<LoadError {...props} />);
  const link = screen.getByRole('link');

  await user.click(screen.getByRole('button'));
  rerender(<LoadError {...props} isPending />);
  await user.tab({ shift: true });

  expect(link).toHaveFocus();

  rerender(<LoadError {...props} />);

  expect(link).toHaveFocus();
});

test('<LoadError /> keeps its button and focus while useQuery tries again', async () => {
  const user = userEvent.setup();
  const answers: {
    resolve: (data: string) => void;
    reject: (error: Error) => void;
  }[] = [];

  function Orders() {
    const orders = useQuery(
      () =>
        new Promise<string>((resolve, reject) => {
          answers.push({ resolve, reject });
        }),
      [],
    );

    if (orders.lastError) {
      return <LoadError onRetry={orders.refetch} isPending={orders.loading} />;
    }
    return <p>{orders.data ?? 'Loading'}</p>;
  }

  render(<Orders />);
  await act(async () => answers[0].reject(new Error('Down')));
  const button = screen.getByRole('button', { name: 'Try again' });

  await user.tab();
  await user.keyboard('{Enter}');

  expect(answers).toHaveLength(2);
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute('aria-disabled', 'true');

  // A second press does not start another request.
  await user.keyboard('{Enter}');

  expect(answers).toHaveLength(2);

  await act(async () => answers[1].reject(new Error('Down')));

  expect(button).toHaveFocus();
  expect(button).not.toHaveAttribute('aria-disabled');

  await user.keyboard('{Enter}');
  await act(async () => answers[2].resolve('Two orders'));

  expect(screen.getByText('Two orders')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('the story with useQuery fails two times on each visit, also in Strict Mode', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const answer = () => act(() => vi.advanceTimersByTimeAsync(1200));

  for (const visit of ['first', 'second']) {
    const { unmount } = render(<WithUseQuery />, { wrapper: StrictMode });
    await answer();
    const button = screen.getByRole('button', { name: 'Try again' });

    await user.click(button);
    await answer();

    expect(button, visit).toBeInTheDocument();
    expect(button, visit).not.toHaveAttribute('aria-disabled');

    await user.click(button);
    await answer();

    expect(button, visit).not.toBeInTheDocument();
    expect(screen.getByText('Magnus Lie'), visit).toBeInTheDocument();

    unmount();
  }
});
