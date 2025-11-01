import {
  type FieldProps,
  type NumberSchema,
  type ObjectSchema,
  type StringSchema,
  useFormValues,
} from '../../../forms';
import { Alert } from '../../../index.js';

export const schema: ObjectSchema[] = [
  {
    type: 'object',
    properties: {
      orderType: {
        type: 'string',
        enum: ['SELL', 'BUY'],
        $enumNames: ['Sell', 'Buy'],
        title: 'Order type',
      },
      amount: {
        type: 'number',
        title: 'Amount',
      },
      price: {
        type: 'number',
        title: 'Price',
      },
      _total: {
        type: 'number',
        $bitiforms: {
          widget: 'TotalCostsWidget',
        },
      },
    },
    required: ['orderType', 'amount', 'price'],
  },
];

function TotalCostsWidget({}: FieldProps<NumberSchema>) {
  const { orderType, amount, price } = useFormValues<
    ObjectSchema<{
      orderType: StringSchema;
      amount: NumberSchema;
      price: NumberSchema;
    }>
  >();

  if (amount == null || price == null) {
    return null;
  }

  return (
    <Alert intent="info" title="All good">
      Buy submitting the form, you will place an order to{' '}
      <strong>{orderType}</strong> stocks for a total of {amount * price}
    </Alert>
  );
}

export const widgets = { TotalCostsWidget };
