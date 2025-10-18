import { render, screen } from '@testing-library/react';

import { SubmissionErrors } from '../SubmissionErrors';

test('<SubmissionErrors />', async () => {
  render(<SubmissionErrors errors={{ name: 'name is required' }} />);

  await screen.findByText('name is required');
});
