import { tileCells, writeCells } from './data';
import { type SpreadsheetData } from './formula';

const at = (row: number, col: number) => ({ row, col });

test('writing a cell fills gaps but keeps explicit empty values in its row', () => {
  const data: SpreadsheetData = [[null, undefined, 2]];

  const next = writeCells(data, [{ row: 0, col: 4, value: 3 }]);

  expect(next).toStrictEqual([[null, undefined, 2, '', 3]]);
  expect(data).toStrictEqual([[null, undefined, 2]]);
});

describe('tileCells', () => {
  // One 200 field row, then 199 rows with one field.
  const ragged = [
    Array.from({ length: 200 }, (_, i) => `w${i}`),
    ...Array.from({ length: 199 }, (_, i) => [`s${i}`]),
  ];
  const target = { start: at(0, 0), end: at(199, 199) };

  it('writes only the fields there are over an empty sheet', () => {
    const writes = [
      ...tileCells(ragged, {
        alignAt: at(0, 0),
        target,
        sourceAt: null,
        width: 200,
        data: [],
      }),
    ];

    expect(writes).toHaveLength(399);
  });

  it('clears cells that have something, under a short row', () => {
    const data: SpreadsheetData = [[], ['x', 'old', '', 'old too']];
    const writes = [
      ...tileCells([['a', 'b', 'c', 'd'], ['e']], {
        alignAt: at(0, 0),
        target: { start: at(0, 0), end: at(1, 3) },
        sourceAt: null,
        data,
      }),
    ];

    // Four in the first row. In the second: e, and the two cells to clear.
    expect(writes).toHaveLength(7);
    expect(writeCells(data, writes)).toEqual([
      ['a', 'b', 'c', 'd'],
      ['e', '', '', ''],
    ]);
  });

  it('repeats copies side by side, and moves formulas', () => {
    const writes = [
      ...tileCells([['=A1', 'x']], {
        alignAt: at(0, 0),
        target: { start: at(1, 0), end: at(1, 3) },
        sourceAt: at(0, 0),
        data: [],
      }),
    ];

    expect(writes.map((write) => write.value)).toEqual([
      '=A2',
      'x',
      '=C2',
      'x',
    ]);
  });
});
