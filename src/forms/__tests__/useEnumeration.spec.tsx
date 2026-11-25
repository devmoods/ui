import { render } from '@testing-library/react';

import { FormConfigProvider } from '../context';
import { type Schema } from '../types';
import { getEnumValueAndLabel, useEnumeration } from '../useEnumeration';

function TestComponent({
  schema,
  notify,
}: {
  schema: Schema;
  notify: (...args: any[]) => any;
}) {
  const { values, toSchemaValue } = useEnumeration(schema);
  return (
    <>{notify(values.map((value) => [...value, toSchemaValue(value[0])]))}</>
  );
}

test('useEnumeration strings with $enumNames', () => {
  const notify = vi.fn();
  render(
    <TestComponent
      schema={{
        type: 'string',
        enum: ['a', 'b', 'c'],
        $enumNames: ['A', 'B', 'C'],
      }}
      notify={notify}
    />,
  );

  expect(notify).toHaveBeenCalledWith([
    ['a', 'A', 'a'],
    ['b', 'B', 'b'],
    ['c', 'C', 'c'],
  ]);
});

test('useEnumeration strings', () => {
  const notify = vi.fn();
  render(
    <TestComponent
      schema={{ type: 'string', enum: ['a', 'b', 'c'] }}
      notify={notify}
    />,
  );

  expect(notify).toHaveBeenCalledWith([
    ['a', 'a', 'a'],
    ['b', 'b', 'b'],
    ['c', 'c', 'c'],
  ]);
});

test('useEnumeration string oneOf const', () => {
  const notify = vi.fn();
  render(
    <TestComponent
      schema={{
        type: 'string',
        oneOf: [
          { const: 'a', title: 'A' },
          { const: 'b' },
          { enum: ['c'] },
          { minLength: 1 },
        ],
      }}
      notify={notify}
    />,
  );

  expect(notify).toHaveBeenCalledWith([
    ['a', 'A', 'a'],
    ['b', 'b', 'b'],
    ['c', 'c', 'c'],
    ['', '', ''],
  ]);
});

test('useEnumeration string anyOf const', () => {
  const notify = vi.fn();
  render(
    <TestComponent
      schema={{
        type: 'string',
        anyOf: [
          { const: 'a', title: 'A' },
          { const: 'b' },
          { enum: ['c'] },
          { minLength: 1 },
        ],
      }}
      notify={notify}
    />,
  );

  expect(notify).toHaveBeenCalledWith([
    ['a', 'A', 'a'],
    ['b', 'b', 'b'],
    ['c', 'c', 'c'],
    ['', '', ''],
  ]);
});

test('useEnumeration boolean', () => {
  const notify = vi.fn();
  render(<TestComponent schema={{ type: 'boolean' }} notify={notify} />);

  expect(notify).toHaveBeenCalledWith([
    ['yes', 'Yes', true],
    ['no', 'No', false],
  ]);
});

test('useEnumeration boolean', () => {
  function TestHook() {
    const { values, fromSchemaValue, toSchemaValue } = useEnumeration({
      type: 'boolean',
    });

    return (
      <>
        {JSON.stringify({
          from: [
            fromSchemaValue(null),
            fromSchemaValue(true),
            fromSchemaValue(false),
          ],
          toSchemaValue: [
            toSchemaValue(null),
            toSchemaValue('yes'),
            toSchemaValue('no'),
          ],
          values,
        })}
      </>
    );
  }

  const { container } = render(<TestHook />);

  expect(container.innerHTML).toMatchInlineSnapshot(
    `"{"from":[null,"yes","no"],"toSchemaValue":[null,true,false],"values":[["yes","Yes"],["no","No"]]}"`,
  );
});

test('useEnumeration boolean with other texts', () => {
  const notify = vi.fn();
  render(
    <FormConfigProvider texts={{ 'boolean.yes': 'Ja', 'boolean.no': 'Nei' }}>
      <TestComponent schema={{ type: 'boolean' }} notify={notify} />
    </FormConfigProvider>,
  );

  expect(notify).toHaveBeenCalledWith([
    ['yes', 'Ja', true],
    ['no', 'Nei', false],
  ]);
});

test('useEnumeration number', () => {
  const notify = vi.fn();
  render(
    <TestComponent
      schema={{ type: 'number', minimum: 4, maximum: 8 }}
      notify={notify}
    />,
  );

  expect(notify).toHaveBeenCalledWith([
    ['4', '4', 4],
    ['5', '5', 5],
    ['6', '6', 6],
    ['7', '7', 7],
    ['8', '8', 8],
  ]);
});

test('useEnumeration number 2', () => {
  function TestHook() {
    const { values, fromSchemaValue, toSchemaValue } = useEnumeration({
      type: 'number',
    });

    return (
      <>
        {JSON.stringify({
          from: [fromSchemaValue(0), fromSchemaValue(null), fromSchemaValue(1)],
          toSchemaValue: [
            toSchemaValue(null),
            toSchemaValue(0),
            toSchemaValue('1'),
          ],
          values,
        })}
      </>
    );
  }

  const { container } = render(<TestHook />);

  expect(container.innerHTML).toMatchInlineSnapshot(
    `"{"from":["0","","1"],"toSchemaValue":[null,0,1],"values":[["0","0"],["1","1"],["2","2"],["3","3"],["4","4"],["5","5"],["6","6"],["7","7"],["8","8"],["9","9"],["10","10"],["11","11"],["12","12"],["13","13"],["14","14"],["15","15"],["16","16"],["17","17"],["18","18"],["19","19"],["20","20"]]}"`,
  );
});

test('useEnumeration number no min max', () => {
  const notify = vi.fn();
  render(<TestComponent schema={{ type: 'number' }} notify={notify} />);

  expect(notify).toHaveBeenCalledWith(
    Array.from({ length: 21 })
      .fill(0)
      .map((_, i) => [`${i}`, `${i}`, i] as const),
  );
});

test('useEnumeration: invalid schema', () => {
  // eslint-disable-next-line no-console
  console.error = vi.fn();
  const notify = vi.fn();
  expect(() => {
    render(<TestComponent schema={{ type: 'object' }} notify={notify} />);
  }).toThrow();
});

test('getEnumValueAndLabel', () => {
  expect(getEnumValueAndLabel({ type: 'string' })).toEqual([]);
  expect(getEnumValueAndLabel({ type: 'string', enum: ['a'] })).toEqual([
    ['a', 'a'],
  ]);
  expect(
    getEnumValueAndLabel({ type: 'string', enum: ['a'], $enumNames: ['A'] }),
  ).toEqual([['a', 'A']]);
});
