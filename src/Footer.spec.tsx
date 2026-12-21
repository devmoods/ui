import { render, screen } from '@testing-library/react';

import { Footer, FooterColumn } from './Footer';

test('<Footer /> shows the brand, columns of links and the bottom line', () => {
  render(
    <Footer
      brand="Delemarked"
      description="A marketplace."
      bottom="© 2026"
      className="custom"
    >
      <FooterColumn title="Help">
        <a href="/contact">Contact</a>
        <a href="/faq">Questions</a>
      </FooterColumn>
    </Footer>,
  );

  const footer = screen.getByRole('contentinfo');

  expect(footer).toHaveClass('custom');
  expect(screen.getByText('Delemarked')).toBeInTheDocument();
  expect(screen.getByText('A marketplace.')).toBeInTheDocument();
  expect(screen.getByText('© 2026')).toBeInTheDocument();

  const nav = screen.getByRole('navigation', { name: 'Help' });

  expect(nav.querySelectorAll('li')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Contact' })).toBeInTheDocument();
});

test('<Footer /> leaves out the parts that are not given', () => {
  const { container } = render(<Footer as="div" brand="Brand" />);
  const footer = container.firstChild as HTMLElement;

  expect(footer.tagName).toBe('DIV');
  expect(footer.children).toHaveLength(1);
  expect(footer.firstElementChild!.children).toHaveLength(1);

  const { container: empty } = render(<Footer />);

  expect((empty.firstChild as HTMLElement).children).toHaveLength(0);
});

test('<Footer /> with only a bottom line has no empty block above it', () => {
  render(<Footer bottom="© 2026" />);

  const footer = screen.getByRole('contentinfo');

  expect(footer.children).toHaveLength(1);
  expect(footer.firstElementChild).toHaveTextContent('© 2026');
});

test('<FooterColumn /> forwards className, style, ref and HTML props', () => {
  const ref = { current: null as HTMLElement | null };
  render(
    <Footer>
      <FooterColumn
        ref={ref}
        title="Help"
        className="custom-col"
        style={{ marginTop: 8 }}
        data-testid="col"
      >
        <a href="/faq">FAQ</a>
      </FooterColumn>
    </Footer>,
  );

  const col = screen.getByTestId('col');

  expect(ref.current).toBe(col);
  expect(col).toHaveClass('custom-col');
  expect(col).toHaveStyle({ marginTop: '8px' });
  expect(screen.getByRole('navigation', { name: 'Help' })).toBe(col);
});

test('<FooterColumn /> lets callers override its accessible name', () => {
  render(
    <Footer>
      <FooterColumn title="Help" aria-label="Customer support">
        <a href="/faq">FAQ</a>
      </FooterColumn>
      <span id="ext-label">Support links</span>
      <FooterColumn title="Help" aria-labelledby="ext-label">
        <a href="/contact">Contact</a>
      </FooterColumn>
    </Footer>,
  );

  expect(
    screen.getByRole('navigation', { name: 'Customer support' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('navigation', { name: 'Support links' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('navigation', { name: 'Help' })).toBeNull();
});
