import { resolveWidget } from '../resolveWidget';
import { type Schema } from '../types';

const TextInputWidget = () => <></>;
const DateWidget = () => <></>;
const RadioGroupWidget = () => <></>;
const CheckboxWidget = () => <></>;
const CheckboxGroupWidget = () => <></>;
const NumberWidget = () => <></>;
const ArrayWidget = () => <></>;
const ObjectWidget = () => <></>;
const HiddenWidget = () => <></>;

const config = {
  widgets: {
    TextInputWidget,
    DateWidget,
    RadioGroupWidget,
    CheckboxWidget,
    CheckboxGroupWidget,
    NumberWidget,
    ArrayWidget,
    ObjectWidget,
    HiddenWidget,
  },
};

function resolveName(schema: Schema) {
  return resolveWidget(schema, config.widgets || {}).name;
}

test('resolveWidget: string', () => {
  expect(resolveName({ type: 'string' })).toEqual('TextInputWidget');
});

test('resolveWidget: string', () => {
  expect(resolveName({ type: 'string', format: 'date' })).toEqual('DateWidget');
});

test('resolveWidget: string enum', () => {
  expect(resolveName({ type: 'string', enum: ['a', 'b'] })).toEqual(
    'RadioGroupWidget',
  );
});

test('resolveWidget: string enum', () => {
  expect(
    resolveName({ type: 'string', oneOf: [{ const: 'a' }, { const: 'b' }] }),
  ).toEqual('RadioGroupWidget');
});

test('resolveWidget: boolean', () => {
  expect(resolveName({ type: 'boolean' })).toEqual('CheckboxWidget');
});

test('resolveWidget: number', () => {
  expect(resolveName({ type: 'number' })).toEqual('NumberWidget');
});

test('resolveWidget: integer', () => {
  expect(resolveName({ type: 'integer' })).toEqual('NumberWidget');
});

test('resolveWidget: array of strings', () => {
  expect(resolveName({ type: 'array', items: { type: 'string' } })).toEqual(
    'CheckboxGroupWidget',
  );
});

test('resolveWidget: array of objects', () => {
  expect(resolveName({ type: 'array', items: { type: 'object' } })).toEqual(
    'ArrayWidget',
  );
});

test('resolveWidget: object', () => {
  expect(resolveName({ type: 'object' })).toEqual('ObjectWidget');
});

test('resolveWidget: null', () => {
  expect(resolveName({ type: 'null' })).toEqual(undefined);
});

test('resolveWidget: custom pre-defined widget', () => {
  expect(
    resolveName({
      type: 'string',
      $bitiforms: {
        widget: 'HiddenWidget',
      },
    }),
  ).toEqual('HiddenWidget');
});

test('resolveWidget: custom non-existant widget', () => {
  expect(() => {
    resolveName({
      type: 'string',
      $bitiforms: {
        widget: 'SomeRandomWidget',
      },
    });
  }).toThrow('Unknown widget');
});

test('resolveWidget: undefined widget', () => {
  expect(() => {
    resolveWidget({ type: 'string' }, {});
  }).toThrow('Resolved widget is undefined for schema');
});
