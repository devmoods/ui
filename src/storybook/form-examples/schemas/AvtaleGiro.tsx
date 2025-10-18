import { type ObjectSchema } from '@devmoods/forms';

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
      initialAmount: {
        type: 'number',
        title: 'Engangsbeløp',
      },
      sourceAccount: {
        type: 'string',
        title: 'Fra konto',
      },
      effectiveImmediately: {
        type: 'boolean',
        title: 'Effective immediately?',
        $bitiforms: {
          widget: 'RadioGroupWidget',
        },
      },
      transferDay: {
        type: 'number',
        title: 'Trekkdato',
        minimum: 1,
        maximum: 28,
        $bitiforms: {
          widget: 'SelectWidget',
        },
      },
    },
    required: ['orderType', 'amount', 'price'],
  },
];

export const widgets = {};
