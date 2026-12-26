import { columnName } from './address';
import {
  cellText,
  commitSpreadsheetEngine,
  createSpreadsheetEngine,
  dependencyCount,
  updateSpreadsheetEngine,
  FormulaError,
  formatSpreadsheetValue,
  formulaFunctionNames,
  isFormula,
  shiftFormula,
  type SpreadsheetData,
  type SpreadsheetEngine,
  type SpreadsheetValue,
  typedCell,
} from './formula';

import { numberStyleFor } from '../numberStyle';

// The value of a formula in A1 of a sheet.
function evaluate(formula: string, data: SpreadsheetData = []) {
  const rows = data.map((row) => [...(row ?? [])]);
  rows[0] = [formula, ...(rows[0]?.slice(1) ?? [])];
  return createSpreadsheetEngine(rows).getValue(0, 0);
}

const code = (value: SpreadsheetValue) =>
  value instanceof FormulaError ? value.code : value;

describe('literal cells', () => {
  it('reads numbers, text and booleans like Excel', () => {
    const engine = createSpreadsheetEngine([
      ['12', ' -1.5 ', '1e3', '25%', 'TRUE', 'false', 'hello', "'0047", ''],
      [7, true, null, undefined, Number.NaN],
    ]);

    expect(engine.getValue(0, 0)).toBe(12);
    expect(engine.getValue(0, 1)).toBe(-1.5);
    expect(engine.getValue(0, 2)).toBe(1000);
    expect(engine.getValue(0, 3)).toBe(0.25);
    expect(engine.getValue(0, 4)).toBe(true);
    expect(engine.getValue(0, 5)).toBe(false);
    expect(engine.getValue(0, 6)).toBe('hello');
    expect(engine.getValue(0, 7)).toBe('0047');
    expect(engine.getValue(0, 8)).toBeNull();
    expect(engine.getValue(1, 0)).toBe(7);
    expect(engine.getValue(1, 1)).toBe(true);
    expect(engine.getValue(1, 2)).toBeNull();
    expect(engine.getValue(1, 3)).toBeNull();
    expect(code(engine.getValue(1, 4))).toBe('#NUM!');
    expect(code(createSpreadsheetEngine([['1e400']]).getValue(0, 0))).toBe(
      '#NUM!',
    );
    expect(engine.getValue(5, 5)).toBeNull();
  });

  it('reads a cell by its address', () => {
    const engine = createSpreadsheetEngine([
      [1, 2],
      [3, '=A2*2'],
    ]);

    expect(engine.getValue('B2')).toBe(6);
    expect(engine.getValue('$a$2')).toBe(3);
    expect(code(engine.getValue('nope'))).toBe('#REF!');
  });

  it('gives #REF! for cells outside the sheet, without mixing up cells', () => {
    const data: SpreadsheetData = [[], ['=10+2']];

    for (const order of [0, 1]) {
      const engine = createSpreadsheetEngine(data);
      if (order === 0) {
        expect(code(engine.getValue(0, 32_768))).toBe('#REF!');
      }

      expect(engine.getValue(1, 0)).toBe(12);
      expect(code(engine.getValue(0, 32_768))).toBe('#REF!');
    }
    const engine = createSpreadsheetEngine(data);

    expect(code(engine.getValue(-1, 0))).toBe('#REF!');
    expect(code(engine.getValue(0, 1.5))).toBe('#REF!');
    expect(code(engine.getValue(2 ** 40, 0))).toBe('#REF!');
  });

  it('treats a lone = as text', () => {
    expect(isFormula('=')).toBe(false);
    expect(createSpreadsheetEngine([['=']]).getValue(0, 0)).toBe('=');
  });
});

describe('formulas', () => {
  it.each([
    ['=1+2*3', 7],
    ['=(1+2)*3', 9],
    ['=2^3^2', 64],
    ['=-2^2', 4],
    ['=+5', 5],
    ['=10/4', 2.5],
    ['=5-2', 3],
    ['=TRUE+1', 2],
    ['=FALSE+1', 1],
    ['=0=Z99', true],
    ['=LEN()', 0],
    ['=50%', 0.5],
    ['=1.5e2', 150],
    ['="a"&"b"&1', 'ab1'],
    ['="say ""hi"""', 'say "hi"'],
    ['=1=1', true],
    ['=1<>1', false],
    ['=2>1', true],
    ['=2<1', false],
    ['=2>=2', true],
    ['=3<=2', false],
    ['="abc"="ABC"', true],
    ['="b">"a"', true],
    ['=1<"a"', true],
    ['="a"<TRUE', true],
    ['=TRUE', true],
    ['= 1 +  1 ', 2],
  ])('%s is %s', (formula, expected) => {
    expect(evaluate(formula)).toBe(expected);
  });

  it('reads other cells and ranges', () => {
    const data: SpreadsheetData = [
      [null, 1, 2, 3],
      [null, '4', 'text', true],
    ];

    expect(evaluate('=B1+C1*D1', data)).toBe(7);
    expect(evaluate('=B2*2', data)).toBe(8);
    expect(evaluate('=SUM(B1:D2)', data)).toBe(10);
    expect(evaluate('=SUM(D2:B1)', data)).toBe(10);
    expect(evaluate('=$B$1+B$1+$B1', data)).toBe(3);
    // A single cell range is its value.
    expect(evaluate('=B1:B1+1', data)).toBe(2);
  });

  it('shows 0 for a formula that reads an empty cell', () => {
    expect(evaluate('=Z99')).toBe(0);
    expect(evaluate('=Z99+1')).toBe(1);
    expect(evaluate('=Z99&"x"')).toBe('x');
    expect(evaluate('=Z99=0')).toBe(true);
    expect(evaluate('=Z99=""')).toBe(true);
    expect(evaluate('=Z99=FALSE')).toBe(true);
  });

  it('reads a long chain of formulas without a stack overflow', () => {
    const data: SpreadsheetData = [[1]];

    for (let row = 1; row < 50_000; row++) {
      (data as unknown[][]).push([`=A${row}+1`]);
    }

    expect(createSpreadsheetEngine(data).getValue(49_999, 0)).toBe(50_000);
  });

  it('does not share a shape with text that only looks like a reference', () => {
    // The same text in two rows: each reads the cells it names.
    const formulas = [
      '=1.E2+A1',
      '="A1"&A1',
      '="say ""A1"""&B1',
      '=SUM(A1:B2)*$C$1',
      '=E1E2',
      '=LOG10(A1)',
      '=X_A1',
    ];
    const engine = createSpreadsheetEngine([
      [1, 2, 3],
      [4, 5, 6],
      formulas,
      formulas,
    ]);
    const expected = [
      '101',
      'A11',
      'say "A1"2',
      '36',
      '#NAME?',
      '#NAME?',
      '#NAME?',
    ];

    expect(formulas.map((_, col) => engine.getText(2, col))).toEqual(expected);
    expect(formulas.map((_, col) => engine.getText(3, col))).toEqual(expected);
  });

  it('gives formulas with the same shape their own cells', () => {
    const engine = createSpreadsheetEngine([
      [1, '=A1*2', '=$A$1+A1', '=A$1+$A1', '="A1"&A1'],
      [2, '=A2*2', '=$A$1+A2', '=A$1+$A2', '="A1"&A2'],
      [3, '=A3*2', '=$A$1+A3', '=A$1+$A3', '="A1"&A3'],
    ]);

    expect([0, 1, 2].map((row) => engine.getValue(row, 1))).toEqual([2, 4, 6]);
    expect([0, 1, 2].map((row) => engine.getValue(row, 2))).toEqual([2, 3, 4]);
    expect([0, 1, 2].map((row) => engine.getValue(row, 3))).toEqual([2, 3, 4]);
    expect(engine.getValue(2, 4)).toBe('A13');
  });

  it('reads formulas with a NUL character in them', () => {
    const engine = createSpreadsheetEngine([
      [1, '="\0"&A1'],
      [2, '="\0"&A2'],
      [3, '=B1'],
      // Looks like the shape of =B1 in the row above.
      [4, '=\0c1r-1\0'],
      [5, '=\0'],
    ]);

    expect(engine.getValue(0, 1)).toBe('\u00001');
    expect(engine.getValue(1, 1)).toBe('\u00002');
    expect(engine.getValue(2, 1)).toBe('\u00001');
    expect(code(engine.getValue(3, 1))).toBe('#ERROR!');
    expect(code(engine.getValue(4, 1))).toBe('#ERROR!');
  });

  it('computes each cell once', () => {
    const data = [[1, '=A1+1', '=B1+B1', '=C1+B1']];
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(0, 3)).toBe(6);
    expect(engine.getValue(0, 2)).toBe(4);
    expect(engine.getText(0, 3)).toBe('6');
  });

  it.each([
    ['=1/0', '#DIV/0!'],
    ['="a"+1', '#VALUE!'],
    ['=""+1', '#VALUE!'],
    ['=NOPE(1)', '#NAME?'],
    ['=nope', '#NAME?'],
    ['=10^400', '#NUM!'],
    ['=1e400', '#NUM!'],
    ['=+"1e400"', '#NUM!'],
    ['=1/"1e400"', '#NUM!'],
    ['=POWER(10, 400)', '#NUM!'],
    ['=SUM(1e308, 1e308)', '#NUM!'],
    ['=SQRT(-1)', '#NUM!'],
    ['=1+', '#ERROR!'],
    ['=(1', '#ERROR!'],
    ['=1)', '#ERROR!'],
    ['="open', '#ERROR!'],
    ['=1 ? 2', '#ERROR!'],
    ['=A1:', '#ERROR!'],
    ['=SUM(1,)', '#ERROR!'],
    ['=#REF!+1', '#REF!'],
    ['=B1:C1', '#VALUE!'],
    ['=SUM(#N/A)', '#N/A'],
    ['=IF(1/0, 1, 2)', '#DIV/0!'],
  ])('%s is %s', (formula, expected) => {
    expect(code(evaluate(formula))).toBe(expected);
  });

  it('passes errors on to the cells that read them', () => {
    const engine = createSpreadsheetEngine([
      ['=1/0', '=A1+1', '=SUM(A1:B1)', '=A1&"x"', '=A1>1', '=1>A1', '=NOT(A1)'],
    ]);

    for (let col = 0; col < 7; col++) {
      expect(code(engine.getValue(0, col))).toBe('#DIV/0!');
    }
  });

  it('finds cycles', () => {
    const engine = createSpreadsheetEngine([
      ['=B1', '=A1', '=C1+1', '=SUM(A1:B1)', '=IF(TRUE, 1, E1)'],
    ]);

    expect(code(engine.getValue(0, 0))).toBe('#CYCLE!');
    expect(code(engine.getValue(0, 1))).toBe('#CYCLE!');
    expect(code(engine.getValue(0, 2))).toBe('#CYCLE!');
    expect(code(engine.getValue(0, 3))).toBe('#CYCLE!');
    // A formula that can read itself is a cycle, also when that branch
    // is not taken, like in Excel.
    expect(code(engine.getValue(0, 4))).toBe('#CYCLE!');
  });

  it('gives the same cycle errors whichever cell is read first', () => {
    const data: SpreadsheetData = [['=IFERROR(B1, 0)', '=A1+1', '=A1']];
    const first = createSpreadsheetEngine(data);
    const second = createSpreadsheetEngine(data);

    expect(code(first.getValue(0, 0))).toBe('#CYCLE!');
    expect(code(first.getValue(0, 1))).toBe('#CYCLE!');
    expect(code(second.getValue(0, 1))).toBe('#CYCLE!');
    expect(code(second.getValue(0, 0))).toBe('#CYCLE!');
    // A cell that reads the cycle is not in it, but gets its error.
    expect(code(createSpreadsheetEngine(data).getValue(0, 2))).toBe('#CYCLE!');
  });

  it('does not count cells that wait on the stack as part of a cycle', () => {
    // A1 reads B1 and C1, and C1 reads A1. B1 waits on the stack between
    // them, but is not in the cycle.
    const engine = createSpreadsheetEngine([['=B1+C1', '=1', '=A1']]);

    expect(code(engine.getValue(0, 0))).toBe('#CYCLE!');
    expect(engine.getValue(0, 1)).toBe(1);
  });

  it('turns a formula that is too long to compute into #NUM!', () => {
    const long = `=${'1+'.repeat(20_000)}1`;

    expect(code(evaluate(long))).toBe('#NUM!');
    expect(evaluate(`=IFERROR(${long.slice(1)}, 0)`)).toBe(0);
  });

  it('skips text in a reference, like a range', () => {
    const data: SpreadsheetData = [[null, 'Item', 5, true]];

    expect(evaluate('=SUM(B1, C1)', data)).toBe(5);
    expect(evaluate('=SUM(D1, C1)', data)).toBe(5);
    expect(evaluate('=COUNT(B1, C1, Z1)', data)).toBe(1);
    expect(evaluate('=COUNTA(B1, Z1)', data)).toBe(1);
    expect(evaluate('=COUNTA(IF(TRUE, Z1), 1)', data)).toBe(1);
    expect(evaluate('=LEN(B1)', data)).toBe(4);
    expect(evaluate('=SUMIF(C1, ">1")', data)).toBe(5);
  });

  it('reads only the data for SUMIF and COUNTIF on a huge range', () => {
    const data: SpreadsheetData = [
      [null, 'x', 1],
      [null, 'y', 2],
    ];
    const start = performance.now();

    for (let i = 0; i < 50; i++) {
      expect(evaluate('=COUNTIF(B1:B1000000, "x")', data)).toBe(1);
      expect(evaluate('=SUMIF(B1:B1000000, "y", C1:C1000000)', data)).toBe(2);
    }

    expect(performance.now() - start).toBeLessThan(500);
    // Criteria that match empty cells count the cells after the data.
    expect(evaluate('=COUNTIF(B1:C5, "")', data)).toBe(6);
    expect(evaluate('=COUNTIF(B1:C5, "<>x")', data)).toBe(9);
  });

  it('gives the same cycle errors for every first read of overlapping cycles', () => {
    const data: SpreadsheetData = [['=B1+C1', '=IF(FALSE, C1, 7)', '=A1']];

    for (const first of [0, 1, 2]) {
      const engine = createSpreadsheetEngine(data);
      engine.getValue(0, first);

      expect([0, 1, 2].map((col) => code(engine.getValue(0, col)))).toEqual([
        '#CYCLE!',
        '#CYCLE!',
        '#CYCLE!',
      ]);
    }
  });

  it('sums the whole SUMIF area, whichever cell is read first', () => {
    const data: SpreadsheetData = [
      [1, 7, '=SUMIF(A1:A2, 1, B1)', '=AVERAGEIF(A1:A2, 1, B1)'],
      [1, '=2+3'],
    ];

    expect(createSpreadsheetEngine(data).getValue(0, 2)).toBe(12);

    const warm = createSpreadsheetEngine(data);
    warm.getValue(1, 1);

    expect(warm.getValue(0, 2)).toBe(12);
    expect(createSpreadsheetEngine(data).getValue(0, 3)).toBe(6);
  });

  it('passes on an error used as the criteria', () => {
    // The formula goes in A1, so the data starts in row 2.
    const data: SpreadsheetData = [[], [1, '=#REF!'], [2]];

    expect(code(evaluate('=SUMIF(A2:A3, B2)', data))).toBe('#REF!');
    expect(code(evaluate('=COUNTIF(A2:A3, B2)', data))).toBe('#REF!');
    expect(code(evaluate('=AVERAGEIF(A2:A3, B2)', data))).toBe('#REF!');
    expect(code(evaluate('=COUNTIF(Z2:Z3, B2)', data))).toBe('#REF!');
    expect(evaluate('=IFERROR(SUMIF(A2:A3, B2), 42)', data)).toBe(42);
  });

  it('reads only the summed cells of a SUMIF range that is too big', () => {
    // B2:B3 is cut to B2, the size of A2. B3 holds the formula itself.
    const engine = createSpreadsheetEngine([
      [],
      [1, 7],
      [null, '=SUMIF(A2, 1, B2:B3)'],
    ]);

    expect(engine.getValue(2, 1)).toBe(7);
  });

  it('passes on an error in a summed cell that matches', () => {
    // The formula goes in A1, so the data starts in row 2.
    const matching: SpreadsheetData = [[], [1, 7], [1, '=1/0']];

    expect(code(evaluate('=SUMIF(A2:A3, 1, B2:B3)', matching))).toBe('#DIV/0!');
    expect(code(evaluate('=AVERAGEIF(A2:A3, 1, B2:B3)', matching))).toBe(
      '#DIV/0!',
    );

    const excluded: SpreadsheetData = [[], [1, 7], [2, '=1/0']];

    expect(evaluate('=SUMIF(A2:A3, 1, B2:B3)', excluded)).toBe(7);
  });

  it('reads only the data for SUMIF with criteria that match empty cells', () => {
    const data: SpreadsheetData = [
      [null, 'x', 1],
      [null, null, 2],
    ];
    const start = performance.now();

    for (let i = 0; i < 50; i++) {
      expect(evaluate('=SUMIF(B1:B1000000, "", C1:C1000000)', data)).toBe(2);
      expect(evaluate('=SUMIF(B1:B1000000, "<>x", C1)', data)).toBe(2);
    }

    expect(performance.now() - start).toBeLessThan(500);
  });

  it('looks only at the rows with data in VLOOKUP', () => {
    // Counts the rows the engine reads.
    let reads = 0;
    const rows: SpreadsheetData = [['=VLOOKUP("x", B1:C1000000, 2)', 'a', 1]];
    const data = new Proxy(rows, {
      get(target, property, receiver) {
        if (typeof property === 'string' && /^\d+$/.test(property)) {
          reads++;
        }
        return Reflect.get(target, property, receiver);
      },
    });

    expect(code(createSpreadsheetEngine(data).getValue(0, 0))).toBe('#N/A');
    expect(reads).toBeLessThan(20);
  });

  it('finds MIN and MAX of 150 000 numbers', () => {
    const data: SpreadsheetData = Array.from({ length: 150_000 }, (_, i) => [
      null,
      i,
    ]);

    expect(evaluate('=MIN(B1:B150000)', data)).toBe(0);
    expect(evaluate('=MAX(B1:B150000)', data)).toBe(149_999);
    expect(evaluate('=MAX(-3, -1, -2)', data)).toBe(-1);
  });

  it('reads data with missing rows', () => {
    // eslint-disable-next-line no-sparse-arrays
    const data: SpreadsheetData = [['=SUM(A2:A4)'], , ['=A2+1'], [4]];

    expect(evaluate('=SUM(A2:A4)', data)).toBe(5);
    expect(createSpreadsheetEngine(data).getValue(2, 0)).toBe(1);
    expect(evaluate('=COUNTIF(A2:A4, ">0")', data)).toBe(2);
  });

  it('computes a cell once when two formulas read it', () => {
    const engine = createSpreadsheetEngine([['=B1+C1', '=1', '=B1*2']]);

    expect(engine.getValue(0, 0)).toBe(3);
  });

  it('turns a formula that is too deep into #ERROR!', () => {
    const deep = `=${'('.repeat(20_000)}1${')'.repeat(20_000)}`;

    expect(code(evaluate(deep))).toBe('#ERROR!');
  });

  it('forgets old parsed formulas when it has many', () => {
    const data: SpreadsheetData = Array.from({ length: 20_050 }, (_, i) => [
      `=${i}+1`,
    ]);
    const engine = createSpreadsheetEngine(data);

    for (let row = 0; row < data.length; row++) {
      expect(engine.getValue(row, 0)).toBe(row + 1);
    }
  });
});

describe('numbers in other languages', () => {
  const value = (cell: string, locale?: string) =>
    createSpreadsheetEngine([[cell]], { locale }).getValue(0, 0);

  it.each<[string, string | undefined, SpreadsheetValue]>([
    // Norwegian: a comma, and spaces between thousands.
    ['1,5', 'nb', 1.5],
    ['-0,25', 'nb', -0.25],
    ['1 234,5', 'nb', 1234.5],
    ['1\u00a0234\u00a0567', 'nb', 1234567],
    ['1\u202f234', 'nb', 1234],
    ['25 %', 'nb', 0.25],
    ['1,5e3', 'nb', 1500],
    // A dot from an API still works, since Norwegian has no dot groups.
    ['1.5', 'nb', 1.5],
    ['1.500', 'nb', 1.5],
    ['1,2,3', 'nb', '1,2,3'],
    ['12 34', 'nb', '12 34'],
    // German puts a dot between thousands.
    ['1.500', 'de', 1500],
    ['1.234,5', 'de', 1234.5],
    ['1.5', 'de', '1.5'],
    // Tags from other systems use `_`.
    ['1,5', 'de_DE', 1.5],
    ['1.234,5', 'de_DE', 1234.5],
    // English: commas between thousands.
    ['1,234.5', 'en', 1234.5],
    ['1,234', undefined, 1234],
    ['1,5', 'en', '1,5'],
    ['1,5', undefined, '1,5'],
    // A tag that is not valid is the same as no locale.
    ['1.5', 'not a tag!', 1.5],
    ['1,5', 'not a tag!', '1,5'],
    ['1,234', 'not a tag!', 1234],
  ])('reads %j in %s as %j', (cell, locale, expected) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(value(cell, locale)).toBe(expected);

    warn.mockRestore();
  });

  it('shows numbers with the decimal mark of the language', () => {
    const engine = createSpreadsheetEngine(
      [['1,5', '=A1*3', '=A1/4', '=1.5+1', 2.5, 'text']],
      { locale: 'nb' },
    );

    expect(engine.getText(0, 0)).toBe('1,5');
    expect(engine.getText(0, 1)).toBe('4,5');
    expect(engine.getText(0, 2)).toBe('0,375');
    // Formulas use a dot.
    expect(engine.getValue(0, 3)).toBe(2.5);
    expect(engine.getText(0, 4)).toBe('2,5');
    expect(engine.getText(0, 5)).toBe('text');
    // An engine without a language next to it is not changed.
    expect(createSpreadsheetEngine([[1.5]]).getText(0, 0)).toBe('1.5');
  });

  it('reads text in formulas, and criteria, in the language', () => {
    const engine = createSpreadsheetEngine(
      [['1,5', '2,5', '=SUM(A1:B1)', '=SUMIF(A1:B1, ">1,5")', '="1,5"*2']],
      { locale: 'nb' },
    );

    expect(engine.getValue(0, 2)).toBe(4);
    expect(engine.getValue(0, 3)).toBe(2.5);
    expect(engine.getValue(0, 4)).toBe(3);
  });

  it('reads numbers without groups in a language with no group mark', () => {
    const formatToParts = vi
      .spyOn(Intl.NumberFormat.prototype, 'formatToParts')
      .mockReturnValue([
        { type: 'integer', value: '12345' },
        { type: 'decimal', value: ',' },
        { type: 'fraction', value: '6' },
      ]);

    // A tag no other test uses, so the style is not cached yet.
    expect(value('1,5', 'nn-SJ')).toBe(1.5);
    expect(value('1 234', 'nn-SJ')).toBe('1 234');

    formatToParts.mockRestore();
  });

  it('keeps the language when updated', () => {
    const engine = createSpreadsheetEngine([['1,5']], { locale: 'nb' });

    expect(updateSpreadsheetEngine(engine, [['2,5']]).getValue(0, 0)).toBe(2.5);
  });

  it('gives the text to edit with the decimal mark of the language', () => {
    expect(cellText(1.5, numberStyleFor('nb'))).toBe('1,5');
    expect(cellText(1.5, numberStyleFor('en'))).toBe('1.5');
    expect(cellText('1,5', numberStyleFor('en'))).toBe('1,5');
    expect(formatSpreadsheetValue(0.5, numberStyleFor('nb'))).toBe('0,5');
  });

  it('saves typed numbers as numbers, and codes as text', () => {
    const nb = numberStyleFor('nb');
    const en = numberStyleFor('en');

    expect(typedCell('1,5', nb)).toBe(1.5);
    expect(typedCell(' 1 234,5 ', nb)).toBe(1234.5);
    expect(typedCell('-0,5', nb)).toBe(-0.5);
    expect(typedCell('0', nb)).toBe(0);
    expect(typedCell('1.5', nb)).toBe(1.5);
    expect(typedCell('1,234', en)).toBe(1234);
    expect(typedCell('1e3', en)).toBe(1000);
    expect(typedCell('1,5', en)).toBe('1,5');

    for (const text of [
      '0150',
      '-01',
      '+4790000000',
      '+5',
      '25%',
      '1234567890123456',
      '=A1',
      "'12",
      'abc',
      '',
      '1e999',
    ]) {
      expect(typedCell(text, nb)).toBe(text);
    }
  });
});

describe('updateSpreadsheetEngine', () => {
  // Like the component: make the engine, then commit it.
  const commitNext = (engine: SpreadsheetEngine, data: SpreadsheetData) => {
    const made = updateSpreadsheetEngine(engine, data);
    commitSpreadsheetEngine(made);
    return made;
  };

  function sales(): SpreadsheetData {
    const rows: SpreadsheetData[number][] = [];

    for (let row = 0; row < 50_000; row++) {
      rows.push([1, row === 0 ? '=A1' : `=B${row}+A${row + 1}`, 'note']);
    }
    return rows;
  }

  const set = (
    data: SpreadsheetData,
    row: number,
    col: number,
    value: string,
  ) =>
    data.map((cells, i) => {
      if (i !== row) {
        return cells;
      }
      const copy = [...(cells ?? [])];
      copy[col] = value;
      return copy;
    });

  it('keeps values that an edit can not touch', () => {
    const data = sales();
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(49_999, 1)).toBe(50_000);

    // A cell no formula reads: the chain is kept.
    const edited = set(data, 10, 2, 'other note');
    const next = updateSpreadsheetEngine(engine, edited);
    const start = performance.now();

    expect(next.getValue(49_999, 1)).toBe(50_000);
    expect(performance.now() - start).toBeLessThan(5);
    expect(next.getValue(10, 2)).toBe('other note');
    // The old engine still shows the old data.
    expect(engine.getValue(10, 2)).toBe('note');

    // An input of the chain: the total follows.
    const changed = updateSpreadsheetEngine(next, set(edited, 10, 0, '11'));

    expect(changed.getValue(49_999, 1)).toBe(50_010);
    expect(changed.getValue(9, 1)).toBe(10);
  });

  it('updates formulas that read a changed range or a changed formula', () => {
    const data: SpreadsheetData = [
      [1, '=SUM(A1:A3)'],
      // B2 and C2 read each other.
      [2, '=C2', '=B2'],
      [3, '=B2'],
    ];
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(0, 1)).toBe(6);
    expect(code(engine.getValue(2, 1))).toBe('#CYCLE!');

    const next = updateSpreadsheetEngine(
      engine,
      set(set(data, 2, 0, '10'), 1, 2, '1'),
    );

    expect(next.getValue(0, 1)).toBe(13);
    expect(next.getValue(1, 1)).toBe(1);
    expect(next.getValue(2, 1)).toBe(1);
  });

  it('gives each engine values from its own data', () => {
    const data: SpreadsheetData = [[1, '=A1*2', '=A1*3']];
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(0, 1)).toBe(2);

    const next = updateSpreadsheetEngine(engine, set(data, 0, 0, '5'));

    // The old engine computes C1 from the old data, but keeps no value
    // that the new engine could read.
    expect(engine.getValue(0, 2)).toBe(3);
    expect(engine.getValue(0, 2)).toBe(3);
    expect(next.getValue(0, 2)).toBe(15);
    expect(next.getValue(0, 1)).toBe(10);
  });

  it('keeps values right over many edits', () => {
    let data: SpreadsheetData = [[0, '=A1+1', 'x']];
    let engine = createSpreadsheetEngine(data);

    for (let i = 1; i <= 40; i++) {
      data = set(data, 0, i % 2 === 0 ? 0 : 2, String(i));
      engine = updateSpreadsheetEngine(engine, data);

      expect(engine.getValue(0, 1)).toBe(Number(data[0]![0]) + 1);
      expect(engine.getText(0, 2)).toBe(String(data[0]![2]));
    }
  });

  it('keeps edits cheap across merges of the chain', () => {
    let data = sales();
    let engine = createSpreadsheetEngine(data);

    expect(engine.getValue(49_999, 1)).toBe(50_000);

    // Counts the values written to maps, instead of the time, so a busy
    // machine does not fail the test. Copying the cache in a merge would
    // write about 50 000.
    const writes = vi.spyOn(Map.prototype, 'set');
    // Also when an expect below fails, so later tests use the real Map.
    onTestFinished(() => writes.mockRestore());
    let most = 0;

    // Two merges, at the 16th and 32nd edit.
    for (let i = 0; i < 40; i++) {
      data = set(data, i, 2, `note ${i}`);
      writes.mockClear();
      engine = commitNext(engine, data);

      expect(engine.getValue(49_999, 1)).toBe(50_000);

      most = Math.max(most, writes.mock.calls.length);
    }
    // The count works: a value not in the cache is written.
    writes.mockClear();
    engine.getValue(60_000, 0);
    const counted = writes.mock.calls.length;

    expect(counted).toBeGreaterThan(0);
    expect(most).toBeLessThan(1000);
  });

  it('can make two engines from one, and the old one keeps working', () => {
    const data: SpreadsheetData = [[1, '=A1*2', '=A1*3']];
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(0, 1)).toBe(2);

    // Like a render that React throws away, and then the one it keeps.
    const thrownAway = updateSpreadsheetEngine(engine, set(data, 0, 0, '2'));

    expect(thrownAway.getValue(0, 1)).toBe(4);

    const kept = commitNext(engine, set(data, 0, 0, '3'));

    expect(kept.getValue(0, 1)).toBe(6);
    // The old engine still computes and keeps values for its own data.
    expect(engine.getValue(0, 2)).toBe(3);
    expect(kept.getValue(0, 2)).toBe(9);
  });

  it('does not read values an old engine stored after a new one was made', () => {
    let data: SpreadsheetData = [[0, '=A1*2']];
    let engine = createSpreadsheetEngine(data);

    // Over 16 edits, so the chain is merged too.
    for (let i = 1; i <= 40; i++) {
      data = set(data, 0, 0, String(i));
      const made = updateSpreadsheetEngine(engine, data);

      // The old engine computes B1 for its data after the new one is made.
      expect(engine.getValue(0, 1)).toBe((i - 1) * 2);

      commitSpreadsheetEngine(made);
      commitSpreadsheetEngine(made);
      engine = made;

      expect(engine.getValue(0, 1)).toBe(i * 2);
    }
  });

  it('forgets what replaced formulas read', () => {
    const ranges: SpreadsheetData = Array.from({ length: 1000 }, (_, row) => [
      1,
      `=SUM(A1:A${row + 2})`,
    ]);
    let engine = createSpreadsheetEngine([[1, '=A1']]);
    engine.getValue(0, 1);
    engine = commitNext(engine, ranges);
    for (let row = 0; row < 1000; row++) {
      engine.getValue(row, 1);
    }

    expect(dependencyCount(engine)).toBe(1000);

    // Another file with no formulas.
    engine = commitNext(engine, [[5]]);

    expect(engine.getValue(0, 0)).toBe(5);
    expect(dependencyCount(engine)).toBe(0);

    // A formula that changes leaves only its new links.
    let data: SpreadsheetData = [[1, 2, '=A1']];
    engine = commitNext(engine, data);
    engine.getValue(0, 2);
    for (let i = 0; i < 10; i++) {
      data = set(data, 0, 2, i % 2 ? '=A1' : '=SUM(A1:B1)');
      engine = commitNext(engine, data);
      engine.getValue(0, 2);
    }

    expect(dependencyCount(engine)).toBe(1);
  });

  // A timeout longer than the 5 s default, so a slow machine fails on the
  // time check in the test, with a clear message, not on the timeout.
  it('commits fast when many formulas read the cell that changed', () => {
    // =B1*$A$1 filled down 100 000 rows.
    const rows = 100_000;
    const data: SpreadsheetData = Array.from({ length: rows }, (_, row) => [
      row === 0 ? 2 : null,
      row,
      `=B${row + 1}*$A$1`,
    ]);
    const engine = createSpreadsheetEngine(data);

    for (let row = 0; row < rows; row++) {
      engine.getValue(row, 2);
    }

    // Each formula reads its B cell and A1.
    expect(dependencyCount(engine)).toBe(2 * rows);

    const start = performance.now();
    const made = commitNext(engine, set(data, 0, 0, '3'));

    // About 0.3 s. The old code took 50 s. A loose limit, so a busy CI
    // machine does not fail it.
    expect(performance.now() - start).toBeLessThan(5000);
    // All of them are out of date, so their links are gone until computed.
    expect(dependencyCount(made)).toBe(0);
    expect(made.getValue(rows - 1, 2)).toBe((rows - 1) * 3);
    expect(dependencyCount(made)).toBe(2);
  }, 20_000);

  it('keeps the links of other formulas that read the same cell', () => {
    const data: SpreadsheetData = [[1, '=A1', '=A1*2']];
    const engine = createSpreadsheetEngine(data);
    engine.getValue(0, 1);
    engine.getValue(0, 2);

    expect(dependencyCount(engine)).toBe(2);

    const made = commitNext(engine, set(data, 0, 2, '5'));

    expect(dependencyCount(made)).toBe(1);
    // B1 still follows A1.
    expect(
      commitNext(made, set(set(data, 0, 2, '5'), 0, 0, '7')).getValue(0, 1),
    ).toBe(7);
  });

  it('starts over when too much changed', () => {
    const data: SpreadsheetData = Array.from({ length: 60_000 }, () => [1]);
    const engine = createSpreadsheetEngine(data);
    engine.getValue(0, 0);
    const other = data.map(() => [2]);

    expect(updateSpreadsheetEngine(engine, other).getValue(0, 0)).toBe(2);
  });

  it('updates many formulas that each read a range up to their own row', () => {
    const rows = 3000;
    const data: SpreadsheetData = Array.from({ length: rows }, (_, row) => [
      1,
      `=SUM(A$1:A${row + 1})`,
    ]);
    const engine = createSpreadsheetEngine(data);

    for (let row = 0; row < rows; row++) {
      expect(engine.getValue(row, 1)).toBe(row + 1);
    }

    const next = updateSpreadsheetEngine(engine, set(data, 0, 0, '2'));

    expect(next.getValue(rows - 1, 1)).toBe(rows + 1);
    expect(next.getValue(0, 1)).toBe(2);
  });

  it('keeps the rest when a change goes through many formulas with ranges', () => {
    // A sum per row, a running total of the sums, and a running total of
    // another column that the edit does not touch.
    const rows = 3000;
    const data: SpreadsheetData = Array.from({ length: rows }, (_, i) => {
      const row = i + 1;
      return [
        1,
        2,
        `=SUM(A${row}:B${row})`,
        i === 0 ? '=C1' : `=D${i}+C${row}`,
        1,
        i === 0 ? '=E1' : `=F${i}+E${row}`,
      ];
    });
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(rows - 1, 3)).toBe(3 * rows);
    expect(engine.getValue(rows - 1, 5)).toBe(rows);

    const next = commitNext(engine, set(data, 0, 0, '11'));

    // Counts the values written to maps, not the time. Computing the column
    // again would write more than one per row.
    const writes = vi.spyOn(Map.prototype, 'set');
    onTestFinished(() => writes.mockRestore());

    const untouched = next.getValue(rows - 1, 5);
    const written = writes.mock.calls.length;
    writes.mockRestore();

    expect(untouched).toBe(rows);
    expect(written).toBe(0);
    expect(next.getValue(rows - 1, 3)).toBe(3 * rows + 10);
  });

  it('gives the same values as a new engine after edits of any sheet', () => {
    // The same numbers in each run, so a failure can be repeated.
    let seed = 1;
    const random = (below: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % below;
    };

    const rows = 40;
    const cols = 6;
    // Reads cells above, or to the left in its own row, so most formulas
    // are not in a cycle.
    const randomCell = (row: number, col: number) => {
      const top = random(row + 1);
      const bottom = top + random(row - top + 1);
      const left = random(cols);
      const right = left + random(cols - left);
      const name = (r: number, c: number) => `${'ABCDEF'[c]}${r + 1}`;
      switch (random(5)) {
        case 0:
          return `=SUM(${name(top, left)}:${name(bottom, right)})`;
        case 1:
          return `=SUM(${name(0, left)}:${name(row, left)})`;
        case 2:
          return `=${name(top, left)}+1`;
        case 3:
          return col === 0
            ? 1
            : `=COUNT(${name(row, 0)}:${name(row, col - 1)})`;
        default:
          return random(100);
      }
    };

    for (let sheet = 0; sheet < 20; sheet++) {
      let data: SpreadsheetData = Array.from({ length: rows }, (_, row) =>
        Array.from({ length: cols }, (_cell, col) => randomCell(row, col)),
      );
      let engine = createSpreadsheetEngine(data);
      const values = (from: SpreadsheetEngine) =>
        data.map((cells, row) =>
          cells!.map((_, col) => String(from.getValue(row, col))),
        );

      // An engine only knows what a formula reads once it is computed, so
      // compute all of them before the first edit.
      values(engine);

      for (let edit = 0; edit < 20; edit++) {
        const row = random(rows);
        const col = random(cols);
        data = set(data, row, col, String(randomCell(row, col)));
        engine = commitNext(engine, data);

        expect(values(engine)).toEqual(values(createSpreadsheetEngine(data)));
      }
    }
  });

  it.each([
    // Room for an index, but not for the last cell after it.
    { rows: 75_756 },
    // No room for an index.
    { rows: 80_000 },
  ])('keeps the rest after a small paste next to $rows ranges', ({ rows }) => {
    const data: SpreadsheetData = Array.from({ length: rows }, (_, i) => [
      1,
      2,
      `=SUM(A${i + 1}:B${i + 1})`,
      'note',
      i === 0 ? `=SUM(C1:C${rows})` : null,
    ]);
    const engine = createSpreadsheetEngine(data);

    expect(engine.getValue(0, 4)).toBe(3 * rows);
    expect(dependencyCount(engine)).toBe(rows + 1);

    const pasted = data.map((cells, row) =>
      row < 17 ? [...cells!.slice(0, 3), `other ${row}`, cells![4]] : cells,
    );
    const next = updateSpreadsheetEngine(engine, pasted);

    expect(dependencyCount(next)).toBe(rows + 1);
    expect(next.getValue(0, 4)).toBe(3 * rows);
    expect(next.getValue(16, 3)).toBe('other 16');
  });

  // An update looks at most at 5 million ranges. The second case takes
  // exactly that when it looks at all of them for each cell.
  it.each([
    { rows: 65_000, ranges: 42 },
    { rows: 100_000, ranges: 49 },
    { rows: 65_000, ranges: 75 },
  ])(
    'keeps the rest when a chain of $rows runs past $ranges ranges',
    ({ rows, ranges }) => {
      // Two chains, from the last row up to the first, and sums of other
      // columns over the same rows.
      const sums = Array.from({ length: ranges }, (_, i) => {
        const name = columnName(i + 2);
        return `=SUM(${name}2:${name}${rows})`;
      });
      const data: SpreadsheetData = Array.from({ length: rows }, (_, i) => {
        if (i === rows - 1) {
          return [1, 1];
        }
        const chains = [`=A${i + 2}+1`, `=B${i + 2}+1`];
        return i === 0 ? [...chains, ...sums] : chains;
      });
      const engine = createSpreadsheetEngine(data);

      for (let col = 0; col < ranges + 2; col++) {
        engine.getValue(0, col);
      }
      const links = 2 * (rows - 1) + ranges;

      expect(dependencyCount(engine)).toBe(links);

      const next = updateSpreadsheetEngine(engine, set(data, rows - 1, 0, '5'));

      expect(dependencyCount(next)).toBe(links);
      expect(next.getValue(0, 0)).toBe(rows + 4);
      expect(next.getValue(0, 1)).toBe(rows);
    },
  );

  it('starts over when finding what to keep is too much work', () => {
    // A long chain in column A, next to 2 500 ranges that all have other
    // columns.
    const rows = 2500;
    const data: SpreadsheetData = Array.from({ length: rows }, (_, row) => [
      row === 0 ? 1 : `=A${row}+1`,
      `=COUNT(D$1:${columnName(row + 4)}$${rows})`,
    ]);
    const engine = createSpreadsheetEngine(data);

    for (let row = 0; row < rows; row++) {
      expect(engine.getValue(row, 0)).toBe(row + 1);
      expect(engine.getValue(row, 1)).toBe(0);
    }

    const next = updateSpreadsheetEngine(engine, set(data, 0, 0, '2'));

    // It has no links from the engine before it.
    expect(dependencyCount(next)).toBe(0);
    expect(next.getValue(rows - 1, 0)).toBe(rows + 1);
    expect(next.getValue(0, 1)).toBe(0);
  });
});

describe('functions', () => {
  const data: SpreadsheetData = [
    [null, 1, 2, 3, 'x', '=1/0'],
    [null, 4, '', true, 'y'],
    [null, 'apple', 10, null, null],
    [null, 'pear', 20, null, null, null],
  ];

  it.each([
    ['=SUM(B1:D2, 10, "5")', 25],
    ['=AVERAGE(B1:D1)', 2],
    ['=MIN(B1:D2)', 1],
    ['=MAX(B1:D2, 9)', 9],
    ['=MIN(E1:E2)', 0],
    ['=MAX(E1:E2)', 0],
    ['=COUNT(B1:E2, 1, "a")', 5],
    ['=COUNTA(B1:E2, "a", Z9)', 8],
    ['=PRODUCT(B1:D1, 2)', 12],
    ['=MEDIAN(B1:D2)', 2.5],
    ['=MEDIAN(1, 3, 2)', 2],
    ['=ROUND(2.345, 2)', 2.35],
    ['=ROUND(1.005, 2)', 1.01],
    ['=ROUND(-2.5, 0)', -3],
    ['=ROUND(1234, -2)', 1200],
    ['=ROUNDUP(1.21, 1)', 1.3],
    ['=ROUNDDOWN(1.29, 1)', 1.2],
    ['=INT(-1.5)', -2],
    ['=ABS(-3)', 3],
    ['=SQRT(16)', 4],
    ['=POWER(2, 10)', 1024],
    ['=MOD(7, 3)', 1],
    ['=MOD(-7, 3)', 2],
    ['=ROUND(PI(), 4)', 3.1416],
    ['=IF(B1>0, "yes", "no")', 'yes'],
    ['=IF(B1>5, "yes", "no")', 'no'],
    ['=IF(B1>5, "yes")', false],
    ['=IF("true", 1, 2)', 1],
    ['=IF(Z9, 1, 2)', 2],
    ['=IFERROR(1/0, "oops")', 'oops'],
    ['=IFERROR(5, "oops")', 5],
    ['=IFERROR(POWER(10, 400), 0)', 0],
    ['=IFERROR(+"1e400", 42)', 42],
    ['=IFERROR(F1, 42)', 42],
    ['=IFERROR(F1:F1, 42)', 42],
    ['=IFERROR(B1, 42)', 1],
    ['=AND(TRUE, B1, B1:D1)', true],
    ['=AND(TRUE, 0)', false],
    ['=OR(FALSE, 0)', false],
    ['=OR(FALSE, B1:D1)', true],
    ['=NOT(FALSE)', true],
    ['=CONCAT("a", B1:C1, TRUE)', 'a12TRUE'],
    ['=CONCATENATE("a", "b")', 'ab'],
    ['=LEN("hello")', 5],
    ['=UPPER("abc")', 'ABC'],
    ['=LOWER("ABC")', 'abc'],
    ['=TRIM("  a   b  ")', 'a b'],
    ['=LEFT("hello")', 'h'],
    ['=LEFT("hello", 2)', 'he'],
    ['=RIGHT("hello", 3)', 'llo'],
    ['=RIGHT("hello")', 'o'],
    ['=RIGHT("hello", 0)', ''],
    ['=LEFT("hello", 0)', ''],
    ['=LEFT("hello", 2.9)', 'he'],
    ['=MID("hello", 2, 3)', 'ell'],
    ['=SUMIF(B1:D2, ">1")', 9],
    ['=SUMIF(B3:B4, "pear", C3:C4)', 20],
    ['=SUMIF(B1:D2, 4)', 4],
    ['=SUMIF(B1:E2, "<>1")', 9],
    ['=COUNTA("")', 1],
    ['=AVERAGEIF(B1:D1, ">=2")', 2.5],
    ['=COUNTIF(B1:E2, ">=2")', 3],
    ['=COUNTIF(B1:E2, "<>x")', 7],
    ['=COUNTIF(B1:D2, "")', 1],
    ['=COUNTIF(B1:D2, "=")', 1],
    ['=COUNTIF(B1:D2, "<>")', 5],
    ['=COUNTIF(B1:B2, "<2")', 1],
    ['=COUNTIF(B1:B2, ">4")', 0],
    ['=COUNTIF(B1:B2, "<=1")', 1],
    ['=VLOOKUP("PEAR", B3:C4, 2)', 20],
    ['=VLOOKUP("PEAR", B3:C4, 2.9)', 20],
    ['=sum(1; 2)', 3],
  ])('%s is %s', (formula, expected) => {
    expect(evaluate(formula, data)).toBe(expected);
  });

  it.each([
    ['=AVERAGE(E1:E2)', '#DIV/0!'],
    ['=MEDIAN(E1:E2)', '#NUM!'],
    ['=MOD(1, 0)', '#DIV/0!'],
    ['=IF(1)', '#VALUE!'],
    ['=IF(1, 2, 3, 4)', '#VALUE!'],
    ['=IF("maybe", 1, 2)', '#VALUE!'],
    ['=IFERROR(1)', '#VALUE!'],
    ['=SUM(B1:D1, 1/0)', '#DIV/0!'],
    ['=COUNTIF(1, 1)', '#VALUE!'],
    ['=MID("hello", 0, 1)', '#VALUE!'],
    ['=MID("hello", 1, -1)', '#VALUE!'],
    ['=LEFT("hello", -1)', '#VALUE!'],
    ['=RIGHT("hello", -1)', '#VALUE!'],
    ['=AND(E1:E2)', '#VALUE!'],
    ['=OR(Z1:Z9)', '#VALUE!'],
    ['=VLOOKUP("kiwi", B3:C4, 2)', '#N/A'],
    ['=VLOOKUP("pear", B3:C4, 3)', '#REF!'],
    ['=NOT(B1:C1)', '#VALUE!'],
    ['=SUMIF(B1:D2)', '#VALUE!'],
    ['=ROUND(1.5)', '#VALUE!'],
  ])('%s is %s', (formula, expected) => {
    expect(code(evaluate(formula, data))).toBe(expected);
  });

  it('skips errors in SUMIF and VLOOKUP ranges, and passes them on in COUNT', () => {
    const errorData: SpreadsheetData = [
      [null, '=1/0', 'a', 5],
      [null, 'b', 2, 7],
    ];

    expect(evaluate('=SUMIF(B1:B2, "b", D1:D2)', errorData)).toBe(7);
    expect(evaluate('=VLOOKUP("b", B1:D2, 3)', errorData)).toBe(7);
    expect(code(evaluate('=VLOOKUP(B1, Z1:Z2, 1)', errorData))).toBe('#DIV/0!');
    expect(code(evaluate('=CONCAT(B1:B2)', errorData))).toBe('#DIV/0!');
    expect(code(evaluate('=AND(B1:B2)', errorData))).toBe('#DIV/0!');
  });

  it('lists the functions', () => {
    expect(formulaFunctionNames).toContain('SUM');
    expect(formulaFunctionNames).toContain('IF');
    expect(formulaFunctionNames).toEqual([...formulaFunctionNames].sort());
  });
});

describe('formatSpreadsheetValue', () => {
  it.each<[SpreadsheetValue, string]>([
    [null, ''],
    [12, '12'],
    [0.1 + 0.2, '0.3'],
    [1 / 3, '0.333333333333333'],
    [1e21, '1e+21'],
    [true, 'TRUE'],
    [false, 'FALSE'],
    ['text', 'text'],
    [new FormulaError('#N/A'), '#N/A'],
  ])('%s shows as %j', (value, text) => {
    expect(formatSpreadsheetValue(value)).toBe(text);
  });

  it('gives an error its code as text', () => {
    expect(String(new FormulaError('#REF!'))).toBe('#REF!');
  });
});

describe('cellText', () => {
  it('is the text to edit', () => {
    expect(cellText(null)).toBe('');
    expect(cellText(undefined)).toBe('');
    expect(cellText(true)).toBe('TRUE');
    expect(cellText(false)).toBe('FALSE');
    expect(cellText(1.5)).toBe('1.5');
    expect(cellText('=A1')).toBe('=A1');
  });
});

describe('shiftFormula', () => {
  it.each([
    ['=A1+1', 1, 0, '=A2+1'],
    ['=A1+1', 0, 2, '=C1+1'],
    ['=$A$1+A$1+$A1', 2, 2, '=$A$1+C$1+$A3'],
    ['=SUM(a1:B2)', 1, 1, '=SUM(B2:C3)'],
    ['=SUM(A1 : B2)', 1, 0, '=SUM(A2 : B3)'],
    ['=A1', -1, 0, '=#REF!'],
    ['=SUM(A1:B2)+A2', -1, 0, '=SUM(#REF!)+A1'],
    ['=SUM(A2:B2)', 0, -1, '=SUM(#REF!)'],
    ['=ZZZ1', 0, 1, '=#REF!'],
    ['=A9999999', 1, 0, '=#REF!'],
    ['="A1"&A1', 1, 0, '="A1"&A2'],
    ['=LOG10(A1)', 1, 0, '=LOG10(A2)'],
  ])('%s moved %i down and %i right is %s', (formula, rows, cols, expected) => {
    expect(shiftFormula(formula, rows, cols)).toBe(expected);
  });

  it('keeps cells that are not formulas, or can not be read', () => {
    expect(shiftFormula('A1', 1, 0)).toBe('A1');
    expect(shiftFormula(5, 1, 0)).toBe(5);
    expect(shiftFormula('=A1', 0, 0)).toBe('=A1');
    expect(shiftFormula('="open', 1, 0)).toBe('="open');
  });
});

describe('ROUND with extreme digits', () => {
  it('handles digits that overflow or underflow 10**digits', () => {
    const engine = createSpreadsheetEngine([
      ['=ROUND(1.5, 400)', '=ROUNDUP(1.5, 400)', '=ROUNDDOWN(1.5, 400)'],
      ['=ROUND(1.5, -400)', '=ROUNDDOWN(1.5, -400)', '=ROUND(1e200, 200)'],
    ]);

    expect(engine.getValue(0, 0)).toBe(1.5);
    expect(engine.getValue(0, 1)).toBe(1.5);
    expect(engine.getValue(0, 2)).toBe(1.5);
    expect(engine.getValue(1, 0)).toBe(0);
    expect(engine.getValue(1, 1)).toBe(0);
    expect(engine.getValue(1, 2)).toBe(1e200);
  });
});
