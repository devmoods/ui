import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Accordion, AccordionRow } from './Accordion';

test('<Accordion /> opens one row at a time', async () => {
  const user = userEvent.setup();
  render(
    <Accordion>
      <AccordionRow title="First">First content</AccordionRow>
      <AccordionRow title="Second">Second content</AccordionRow>
    </Accordion>,
  );

  expect(screen.queryByText('First content')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /First/ }));

  expect(screen.getByText('First content')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Second/ }));

  expect(screen.queryByText('First content')).not.toBeInTheDocument();
  expect(screen.getByText('Second content')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Second/ }));

  expect(screen.queryByText('Second content')).not.toBeInTheDocument();
});

test('<AccordionRow /> follows the WAI-ARIA accordion pattern', async () => {
  const user = userEvent.setup();
  render(
    <Accordion>
      <AccordionRow title="Shipping">Ships in two days</AccordionRow>
    </Accordion>,
  );

  const button = screen.getByRole('button', { name: 'Shipping' });

  expect(button).toHaveAttribute('aria-expanded', 'false');

  const panelId = button.getAttribute('aria-controls');

  expect(panelId).toBeTruthy();

  await user.click(button);

  expect(button).toHaveAttribute('aria-expanded', 'true');

  const region = screen.getByRole('region', { name: 'Shipping' });

  expect(region).toHaveAttribute('id', panelId);
  expect(region).toHaveTextContent('Ships in two days');
});

test('<Accordion initialIndex /> starts with that row open and keeps other children', () => {
  render(
    <Accordion initialIndex={1}>
      <AccordionRow title="First">First content</AccordionRow>
      <p>Not a row</p>
      <AccordionRow title="Second">Second content</AccordionRow>
    </Accordion>,
  );

  expect(screen.getByText('Not a row')).toBeInTheDocument();
  expect(screen.queryByText('First content')).not.toBeInTheDocument();
  expect(screen.getByText('Second content')).toBeInTheDocument();
});

test('<Accordion /> shows rows inside Fragments, and counts them for initialIndex', async () => {
  const user = userEvent.setup();
  const showMore = true;
  render(
    <Accordion initialIndex={2}>
      <AccordionRow title="First">First content</AccordionRow>
      {showMore && (
        <>
          <AccordionRow title="Second">Second content</AccordionRow>
          <AccordionRow title="Third">Third content</AccordionRow>
        </>
      )}
      {false}
      {null}
    </Accordion>,
  );

  expect(screen.getAllByRole('button')).toHaveLength(3);
  expect(screen.getByText('Third content')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Second' }));

  expect(screen.getByText('Second content')).toBeInTheDocument();
  expect(screen.queryByText('Third content')).not.toBeInTheDocument();
});

function ShippingRow() {
  return (
    <AccordionRow title="Shipping" value="shipping">
      Ships in two days
    </AccordionRow>
  );
}

function ReturnsRow() {
  return <AccordionRow title="Returns">Within 30 days</AccordionRow>;
}

test('<Accordion /> shows rows made by other components, one open at a time', async () => {
  const user = userEvent.setup();
  render(
    <Accordion defaultValue="shipping">
      <ShippingRow />
      <ReturnsRow />
      <AccordionRow title="Payment">Card or invoice</AccordionRow>
    </Accordion>,
  );

  expect(screen.getByText('Ships in two days')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Returns' }));

  expect(screen.queryByText('Ships in two days')).not.toBeInTheDocument();
  expect(screen.getByText('Within 30 days')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Payment' }));

  expect(screen.queryByText('Within 30 days')).not.toBeInTheDocument();
  expect(screen.getByText('Card or invoice')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Shipping' }));

  expect(screen.getByText('Ships in two days')).toBeInTheDocument();
  expect(screen.queryByText('Card or invoice')).not.toBeInTheDocument();
});

test('<Accordion initialIndex /> does not count rows inside other components', () => {
  render(
    <Accordion initialIndex={1}>
      <ReturnsRow />
      <AccordionRow title="First">First content</AccordionRow>
      <AccordionRow title="Second">Second content</AccordionRow>
    </Accordion>,
  );

  expect(screen.queryByText('Within 30 days')).not.toBeInTheDocument();
  expect(screen.getByText('Second content')).toBeInTheDocument();
});

test('<AccordionRow /> outside an Accordion throws', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});

  expect(() =>
    render(<AccordionRow title="Row">Content</AccordionRow>),
  ).toThrow('useAccordion must be used inside an Accordion');

  vi.restoreAllMocks();
});

test('<AccordionRow /> has only phrasing content in its button', () => {
  render(
    <Accordion>
      <AccordionRow title="Shipping">Ships in two days</AccordionRow>
    </Accordion>,
  );

  const button = screen.getByRole('button', { name: 'Shipping' });

  expect(button.querySelector('div')).toBeNull();
});

test('<AccordionRow /> puts its button in a heading', () => {
  render(
    <Accordion>
      <AccordionRow title="Shipping">Ships in 2 days</AccordionRow>
      <AccordionRow title="Returns" headingLevel={2}>
        30 days
      </AccordionRow>
    </Accordion>,
  );

  const shipping = screen.getByRole('heading', { level: 3, name: 'Shipping' });

  expect(
    within(shipping).getByRole('button', { name: 'Shipping' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { level: 2, name: 'Returns' }),
  ).toContainElement(screen.getByRole('button', { name: 'Returns' }));
});

test('<AccordionRow /> forwards className, style, ref and HTML props', () => {
  const ref = { current: null as HTMLDivElement | null };
  render(
    <Accordion>
      <AccordionRow
        ref={ref}
        title="Shipping"
        className="custom-row"
        style={{ marginTop: 12 }}
        data-testid="row"
      >
        Ships in 2 days
      </AccordionRow>
    </Accordion>,
  );

  const row = screen.getByTestId('row');

  expect(ref.current).toBe(row);
  expect(row).toHaveClass('custom-row');
  expect(row).toHaveStyle({ marginTop: '12px' });
});
