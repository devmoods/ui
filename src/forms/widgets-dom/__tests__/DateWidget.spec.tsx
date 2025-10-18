import { render, screen } from '@testing-library/react';

import { DateWidget, type DateWidgetProps } from '../DateWidget';

const defaultProps: DateWidgetProps = {
  onChange: () => {},
  errors: [],
  value: '',
  id: 'date',
  name: 'date',
  path: 'date',
  schema: {
    type: 'string',
    format: 'date',
    title: 'Date Label',
  },
  texts: {},
};

test('<DateWidget /> should render', async () => {
  render(<DateWidget {...defaultProps} />);

  await screen.findByLabelText('Date Label');
});
