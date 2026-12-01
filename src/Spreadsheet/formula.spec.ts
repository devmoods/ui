import {
  cellText,
  createSpreadsheetEngine,
  FormulaError,
  formatSpreadsheetValue,
  formulaFunctionNames,
  isFormula,
  shiftFormula,
  type SpreadsheetData,
  type SpreadsheetValue,
} from './formula';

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
    ]);
    expect(engine.getValue(0, 1)).toBe('\u00001');
    expect(engine.getValue(1, 1)).toBe('\u00002');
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
    // The branch that reads itself is never taken.
    expect(engine.getValue(0, 4)).toBe(1);
  });

  it('turns a formula that is too long to compute into #NUM!', () => {
    const long = `=${'1+'.repeat(20_000)}1`;
    expect(code(evaluate(long))).toBe('#NUM!');
    expect(evaluate(`=IFERROR(${long.slice(1)}, 0)`)).toBe(0);
  });

  it('reads data with missing rows', () => {
    // eslint-disable-next-line no-sparse-arrays
    const data: SpreadsheetData = [['=SUM(A2:A4)'], , ['=A2+1'], [4]];
    expect(evaluate('=SUM(A2:A4)', data)).toBe(5);
    expect(createSpreadsheetEngine(data).getValue(2, 0)).toBe(1);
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

describe('functions', () => {
  const data: SpreadsheetData = [
    [null, 1, 2, 3, 'x'],
    [null, 4, '', true, 'y'],
    [null, 'apple', 10, null, null],
    [null, 'pear', 20, null, null],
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
    ['=MID("hello", 2, 3)', 'ell'],
    ['=SUMIF(B1:D2, ">1")', 9],
    ['=SUMIF(B3:B4, "pear", C3:C4)', 20],
    ['=SUMIF(B1:D2, 4)', 4],
    ['=SUMIF(B1:E2, "<>1")', 9],
    ['=AND(E1:E2)', true],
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
