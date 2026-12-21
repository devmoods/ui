// @vitest-environment node
import { renderToString } from 'react-dom/server';

import { Picker } from './Picker';

const options = [
  { value: 'no', label: 'Norway' },
  { value: 'se', label: 'Sweden' },
];

test('renders the field and the value for forms on the server', () => {
  expect(typeof window).toBe('undefined');

  const html = renderToString(
    <Picker
      label="Country"
      name="country"
      options={options}
      defaultValue="se"
      hint="Where you live"
    />,
  );

  expect(html).toContain('>Country<');
  expect(html).toContain('>Sweden<');
  expect(html).toContain('name="country"');
  expect(html).toMatch(/<option value="se" selected="">Sweden<\/option>/);
  // The list is closed, so no options are rendered for it.
  expect(html).not.toContain('role="option"');
});

test('renders the placeholder with multiple on the server', () => {
  const html = renderToString(
    <Picker aria-label="Countries" options={options} multiple />,
  );

  expect(html).toContain('>Choose<');
});
