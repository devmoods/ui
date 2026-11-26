import { render, screen } from '@testing-library/react';

import { FormConfigProvider } from '../../index.js';
import { SubmissionErrors } from '../SubmissionErrors';

test('<SubmissionErrors />', async () => {
  render(<SubmissionErrors errors={{ name: 'name is required' }} />);

  await screen.findByText('name is required');
});

test('the title of <SubmissionErrors />', () => {
  const { rerender } = render(<SubmissionErrors errors={{}} />);
  expect(screen.getByText('Failed to submit')).toBeInTheDocument();

  const texts = { 'submissionErrors.title': 'Skjemaet ble ikke sendt' };
  rerender(
    <FormConfigProvider texts={texts}>
      <SubmissionErrors errors={{}} />
    </FormConfigProvider>,
  );
  expect(screen.getByText('Skjemaet ble ikke sendt')).toBeInTheDocument();

  rerender(
    <FormConfigProvider texts={texts}>
      <SubmissionErrors errors={{}} title="Prøv igjen" />
    </FormConfigProvider>,
  );
  expect(screen.getByText('Prøv igjen')).toBeInTheDocument();
});
