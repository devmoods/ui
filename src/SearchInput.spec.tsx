import { render, screen } from '@testing-library/react';

import { SearchInput } from './SearchInput';

test('custom startAdornment replaces the default search icon', () => {
  render(
    <SearchInput
      startAdornment={<span data-testid="custom-adornment">Custom</span>}
    />,
  );

  const customAdornment = screen.getByTestId('custom-adornment');

  expect(customAdornment).toBeInTheDocument();
  expect(customAdornment.parentElement?.querySelector('svg')).toBeNull();
});
