import { render } from '@testing-library/react';

import { ProgressBar } from './ProgressBar';

test('<ProgressBar /> fills the bar to the value', () => {
  const { container } = render(<ProgressBar value={0.25} />);

  expect((container.firstChild!.firstChild as HTMLElement).style.width).toBe(
    '25%',
  );
});
