import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef } from 'react';
import { onTestFinished } from 'vitest';

import { FieldSet, HelperText, Label, Legend, TextErrorMessage } from './Form';
import { Survey } from './Forms.stories';
import { Input } from './Input';

test('form primitives keep className, mark errors, and render error alerts', () => {
  const primitives = [
    ['FieldSet', FieldSet],
    ['HelperText', HelperText],
    ['Label', Label],
    ['Legend', Legend],
  ] as const;

  for (const [name, Component] of primitives) {
    const { rerender, unmount } = render(
      <Component className="custom" data-testid="el">
        Text
      </Component>,
    );
    const el = screen.getByTestId('el');
    const plainClass = el.className;

    expect(el, name).toHaveClass('custom');
    expect(el, name).toHaveTextContent('Text');

    rerender(
      <Component className="custom" data-testid="el" error>
        Text
      </Component>,
    );
    expect(screen.getByTestId('el').className, name).not.toBe(plainClass);
    unmount();
  }

  render(
    <TextErrorMessage role="alert" className="custom">
      Required
    </TextErrorMessage>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Required');
  expect(screen.getByRole('alert')).toHaveClass('custom');
});

test('<FieldSet />, <Legend />, and <Label /> provide semantic naming, ref forwarding, and edge-case content', () => {
  const ariaNamed = render(<FieldSet aria-label="Address" />);
  expect(screen.getByRole('group', { name: 'Address' })).toBeInTheDocument();
  ariaNamed.unmount();

  const legendNamed = render(
    <FieldSet>
      <Legend>Shipping address</Legend>
      <Input label="Street" />
    </FieldSet>,
  );
  expect(
    screen.getByRole('group', { name: 'Shipping address' }),
  ).toBeInTheDocument();
  legendNamed.unmount();

  const ref = createRef<HTMLLegendElement>();
  const refLegend = render(
    <FieldSet>
      <Legend ref={ref}>
        <span>Shipping</span> <span>(optional)</span>
      </Legend>
    </FieldSet>,
  );
  expect(ref.current).toBeInstanceOf(HTMLLegendElement);
  expect(
    screen.getByRole('group', { name: 'Shipping (optional)' }),
  ).toBeInTheDocument();
  refLegend.unmount();

  // Empty children and dangerouslySetInnerHTML.
  const edge = render(
    <FieldSet>
      <Legend data-testid="legend" />
    </FieldSet>,
  );
  expect(screen.getByTestId('legend')).toBeInstanceOf(HTMLLegendElement);
  expect(screen.getByTestId('legend')).toBeEmptyDOMElement();

  edge.rerender(
    <FieldSet>
      <Legend
        data-testid="legend"
        dangerouslySetInnerHTML={{ __html: '<strong>Billing</strong>' }}
      />
    </FieldSet>,
  );
  expect(screen.getByRole('group', { name: 'Billing' })).toBeInTheDocument();
  edge.unmount();

  render(
    <>
      <Label htmlFor="name">Name</Label>
      <input id="name" />
    </>,
  );
  expect(screen.getByLabelText('Name')).toBeInTheDocument();
});

test('Survey story names its groups and submits every checked technology', async () => {
  const user = userEvent.setup();
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  // Restored also when an assertion fails.
  onTestFinished(() => log.mockRestore());
  render(<Survey />);

  expect(
    screen.getByRole('radiogroup', { name: 'What do you prefer?' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('group', { name: 'What do you prefer?' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('group', { name: 'Do you know any of these?' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('group', { name: 'Rate this experience' }),
  ).toBeInTheDocument();

  await user.click(screen.getByRole('checkbox', { name: 'Python' }));
  await user.click(screen.getByRole('checkbox', { name: 'Rust' }));
  fireEvent.submit(screen.getByRole('button', { name: 'Send application' }));

  expect(log).toHaveBeenCalledWith(
    expect.objectContaining({ tech: ['python', 'rust'] }),
  );
});
