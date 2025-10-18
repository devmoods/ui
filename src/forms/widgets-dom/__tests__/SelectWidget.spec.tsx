import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { SelectWidget, type SelectWidgetProps } from '../SelectWidget';

const defaultProps: SelectWidgetProps = {
  onChange: () => {},
  errors: [],
  value: '',
  id: 'year',
  name: 'year',
  path: 'year',
  schema: {
    type: 'string',
    enum: ['2017', '2018', '2019'],
    description: 'this is required by law',
    title: 'Year',
  },
  texts: {},
};

test('<SelectWidget />', async () => {
  const onChange = vi.fn();
  render(<SelectWidget {...defaultProps} onChange={onChange} />);

  const user = userEvent.setup();

  await user.selectOptions(screen.getByLabelText('Year'), ['2017']);

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'year',
      value: '2017',
    },
  });
});
