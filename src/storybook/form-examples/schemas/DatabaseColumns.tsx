import { type ObjectSchema } from '../../../forms';

const table = {
  columnNames: ['id', 'name', 'description'],
  relatedColumnNames: ['user__name'],
};

export const schema: ObjectSchema = {
  type: 'object',
  properties: {
    displayName: {
      type: 'string',
      title: 'Display name',
    },
    foreignTableDisplayColumn: {
      type: 'string',
      title: 'Foreign table display column',
      enum: table.columnNames,
      $bitiforms: { widget: 'SelectWidget' },
    },
    columns: {
      type: 'object',
      properties: Object.fromEntries(
        table.columnNames.concat(table.relatedColumnNames).map((column) => [
          column,
          {
            type: 'object',
            title: column,
            properties: {
              displayName: {
                type: 'string',
                title: 'Display name',
                default: column,
              },
              visible: { type: 'boolean', title: 'Visible' },
            },
          },
        ]),
      ),
    },
  },
};

export const widgets = {};
