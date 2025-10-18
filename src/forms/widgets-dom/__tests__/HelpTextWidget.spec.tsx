import { render, screen } from '@testing-library/react';

import { HelpTextWidget, type HelpTextWidgetProps } from '../HelpTextWidget';

const defaultProps: HelpTextWidgetProps = {
  id: 'info',
  name: 'info',
  path: 'info',
  onChange: () => {},
  schema: {
    type: 'string',
    title: 'TIPS',
    description: 'Did you know that...',
  },
  value: '',
  errors: [],
  texts: {},
};

test('<HelpTextWidget /> should render', async () => {
  render(<HelpTextWidget {...defaultProps} />);

  await screen.findByText('Did you know that...');
});

test('<HelpTextWidget /> should not render without content', async () => {
  const { container } = render(
    <HelpTextWidget {...defaultProps} schema={{ type: 'string' }} />,
  );

  expect(container.firstChild).toEqual(null);
});

test('<HelpTextWidget /> should read const after description', async () => {
  render(
    <HelpTextWidget
      {...defaultProps}
      schema={{ type: 'string', const: 'some message' }}
    />,
  );

  await screen.findByText('some message');
});

test('<HelpTextWidget /> should render title only', async () => {
  render(
    <HelpTextWidget
      {...defaultProps}
      schema={{ type: 'string', title: 'tips' }}
    />,
  );

  await screen.findByText('tips');
});
