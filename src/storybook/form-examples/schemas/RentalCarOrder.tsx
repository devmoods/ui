import { type ObjectSchema } from '@devmoods/forms';

export const schema: ObjectSchema = {
  type: 'object',
  allOf: [
    {
      type: 'object',
      properties: {
        carType: {
          type: 'string',
          title: 'What kind of car?',
          // Can also use enum: ['CABRIOLET', 'SEDAN', 'COUPE']
          // with $enumNames.
          oneOf: [
            {
              const: 'CABRIOLET',
              title: 'Cabrio',
            },
            {
              const: 'SEDAN',
              title: 'Sedan',
            },
            {
              const: 'COUPE',
              title: 'Coupe',
            },
          ],
        },
        rentalDateFrom: {
          type: 'string',
          title: 'When do you need it?',
          format: 'date',
        },
        driversLicense: {
          type: 'boolean',
          title: "I have a driver's license",
          enum: [true],
          $bitiforms: {
            errorMessages: {
              'errors.checkbox.required': "You need a driver's license",
            },
          },
        },
        numberOfPeople: {
          type: 'number',
          title: 'Number of people',
          description: 'An estimate is enough',
          minimum: 2,
        },
      },
      required: ['carType', 'rentalDateFrom', 'driversLicense'],
    },
  ],
};

export const widgets = {};
