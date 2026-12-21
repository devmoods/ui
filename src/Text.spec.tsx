import { render, screen } from '@testing-library/react';
import { compile } from 'sass';

import { Text, TEXT_VARIANTS, TEXT_WEIGHTS } from './Text';

test('<Text /> is a paragraph that looks like its parent', () => {
  render(<Text>Hello</Text>);
  const text = screen.getByText('Hello');

  expect(text.tagName).toBe('P');
  expect(text.className).toBe('');
});

test('<Text as variant weight /> sets the element and the look', () => {
  render(
    <Text as="h2" variant="title2" weight={500}>
      Orders
    </Text>,
  );
  const heading = screen.getByRole('heading', { level: 2, name: 'Orders' });

  expect(heading.className).toBe('dmk-text-title2 dmk-text-500');
});

test('<Text muted danger /> sets the color', () => {
  const { rerender } = render(<Text muted>Hello</Text>);
  const text = screen.getByText('Hello');

  expect(text.className).toBe('dmk-text-muted');

  rerender(<Text danger>Hello</Text>);

  expect(text.className).toBe('dmk-text-danger');

  rerender(
    <Text muted danger>
      Hello
    </Text>,
  );

  expect(text.className).toBe('dmk-text-danger');
});

test('<Text /> keeps className, style, ref and HTML props', () => {
  const ref = { current: null as HTMLAnchorElement | null };
  render(
    <Text
      as="a"
      ref={ref}
      href="/orders"
      variant="footnote"
      className="custom"
      style={{ textAlign: 'center' }}
    >
      Orders
    </Text>,
  );
  const link = screen.getByRole('link', { name: 'Orders' });

  expect(ref.current).toBe(link);
  expect(link).toHaveAttribute('href', '/orders');
  expect(link.className).toBe('dmk-text-footnote custom');
  expect(link.style.textAlign).toBe('center');
});

test('every variant, weight and color has a class in text.scss', () => {
  const { css } = compile('src/text.scss');

  for (const name of [...TEXT_VARIANTS, ...TEXT_WEIGHTS, 'muted', 'danger']) {
    expect(css).toMatch(new RegExp(`\\.dmk-text-${name}\\b(?!-)`));
  }

  // The color that themes.spec.ts checks the contrast of.
  expect(css).toMatch(
    /\.dmk-text-danger {\s+color: var\(--colors-danger-text\)/,
  );
});

// Only for the types, never rendered.
export function WrongNames() {
  return (
    <>
      {/* @ts-expect-error there is no body2 */}
      <Text variant="body2" />
      {/* @ts-expect-error there is no body2 */}
      <Text as="span" variant="body2" />
      {/* @ts-expect-error there is no 450 */}
      <Text weight={450} />
      {/* @ts-expect-error a paragraph has no href */}
      <Text href="/" />
    </>
  );
}
