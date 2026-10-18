import { render, screen } from '@testing-library/react';

import { Hero } from './Hero';

test('<Hero /> shows the title as h1, with text, actions and media', () => {
  const { container } = render(
    <Hero
      eyebrow="New"
      title="Sell your things"
      description="In minutes."
      actions={<a href="/start">Start</a>}
      media={<img src="x.png" alt="The app" />}
      className="custom"
    />,
  );
  const hero = container.firstChild as HTMLElement;

  expect(hero.tagName).toBe('SECTION');
  expect(hero).toHaveClass('custom');
  expect(hero).toHaveAttribute('data-media', 'true');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Sell your things',
  );
  expect(screen.getByText('New')).toBeInTheDocument();
  expect(screen.getByText('In minutes.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Start' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'The app' })).toBeInTheDocument();
});

test('<Hero centered tinted /> centers the text when there is no media', () => {
  const { container, rerender } = render(
    <Hero as="header" titleAs="h2" title="Hi" centered tinted />,
  );
  const hero = container.firstChild as HTMLElement;

  expect(hero.tagName).toBe('HEADER');
  expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  expect(hero).toHaveAttribute('data-centered', 'true');
  expect(hero).toHaveAttribute('data-tinted', 'true');
  expect(hero).not.toHaveAttribute('data-media');

  rerender(<Hero title="Hi" centered media={<img alt="" />} />);
  expect(container.firstChild).not.toHaveAttribute('data-centered');
  expect(container.firstChild).not.toHaveAttribute('data-tinted');
});
