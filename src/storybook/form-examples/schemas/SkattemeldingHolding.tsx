import { type ObjectSchema } from '@devmoods/forms';

export const schema: ObjectSchema[] = [
  {
    type: 'object',
    properties: {
      year: {
        type: 'string',
        enum: ['2023', '2022', '2021'],
        default: '2023',
        title: 'Regnskapsår',
        $bitiforms: { widget: 'SelectWidget' },
      },
      accountingSoftware: {
        type: 'number',
        title: 'Regnskapsprogram',
        description: 'Hvor mye har du betalt for regnskapsprogram?',
        minimum: 1,
      },
      bankFees: {
        type: 'number',
        title: 'Bankgebyr',
        minimum: 1,
        description: 'Hvor mye har du betalt i gebyr til banken?',
      },
      otherExpenses: {
        type: 'number',
        title: 'Andre utgifter',
        description: 'Domenenavn, e-post etc',
      },
      stocks: {
        type: 'array',
        title: 'Aksjer',
        description: 'Kjøp og salg av aksjer i år',
        items: {
          type: 'object',
          properties: {
            identifier: { type: 'string', title: 'Selskapsidentifikator' },
            orderType: {
              type: 'string',
              title: 'Hva har skjedd?',
              enum: ['BUY', 'SELL', 'HOLD'],
              $enumNames: ['Kjøp', 'Salg', 'Ingen endring'],
            },
            initialValue: {
              type: 'number',
              title: 'Inngangsverdi ved starten av året',
            },
          },
          allOf: [
            {
              if: {
                properties: {
                  orderType: { const: 'BUY' },
                },
              },
              then: {
                properties: { value: { type: 'number', title: 'Kjøpssum' } },
              },
            },
            {
              if: {
                properties: {
                  orderType: { const: 'SELL' },
                },
              },
              then: {
                properties: { value: { type: 'number', title: 'Salgssum' } },
              },
            },
          ],
        },
      },
      debtToOwners: {
        type: 'number',
        title: 'Gjeld til eiere',
        description:
          'Mange skaffer likviditet til holdingselskapet ved å ta opp lån hos seg selv',
      },
    },
    required: ['year', 'accountingSoftware', 'bankFees'],
  },
];

export const widgets = {};

export const texts = {
  'arrayfield.add': 'Legg til',
  'arrayfield.remove': 'Fjern',
};
