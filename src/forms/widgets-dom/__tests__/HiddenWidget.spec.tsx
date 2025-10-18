import { render } from '@testing-library/react';

import { HiddenWidget, type HiddenWidgetProps } from '../HiddenWidget';

const defaultProps: HiddenWidgetProps = {
  id: 'info',
  name: 'info',
  path: 'info',
  onChange: () => {},
  schema: { type: 'string' },
  value: '',
  errors: [],
  texts: {},
};

test('<HiddenWidget /> should render null', async () => {
  const { container } = render(<HiddenWidget {...defaultProps} />);

  expect(container.firstChild).toEqual(null);
});
