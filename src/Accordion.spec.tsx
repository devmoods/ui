import { render, screen } from '@testing-library/react';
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
  expect(screen.getByLabelText('Close')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Second/ }));
  expect(screen.queryByText('First content')).not.toBeInTheDocument();
  expect(screen.getByText('Second content')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /Second/ }));
  expect(screen.queryByText('Second content')).not.toBeInTheDocument();
});

test('<Accordion initialIndex /> starts with that row open and skips other children', () => {
  render(
    <Accordion initialIndex={1}>
      <AccordionRow title="First">First content</AccordionRow>
      {(<p>Not a row</p>) as any}
      <AccordionRow title="Second">Second content</AccordionRow>
    </Accordion>,
  );

  expect(screen.queryByText('Not a row')).not.toBeInTheDocument();
  expect(screen.getByText('Second content')).toBeInTheDocument();
});

test('<AccordionRow /> outside an Accordion throws', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() =>
    render(<AccordionRow title="Row">Content</AccordionRow>),
  ).toThrow('useAccordion must be used inside an Accordion');
  vi.restoreAllMocks();
});
