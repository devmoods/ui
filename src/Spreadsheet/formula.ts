import { columnIndex, columnName, parseCellAddress } from './address';

/** What a cell holds. A string that starts with `=` is a formula. */
export type SpreadsheetCell = string | number | boolean | null | undefined;

/** The cells, row by row. Rows and cells that are left out are empty. */
export type SpreadsheetData = ReadonlyArray<
  ReadonlyArray<SpreadsheetCell> | undefined
>;

export type FormulaErrorCode =
  | '#DIV/0!'
  | '#VALUE!'
  | '#REF!'
  | '#NAME?'
  | '#NUM!'
  | '#N/A'
  | '#CYCLE!'
  | '#ERROR!';

/** The result of a formula that went wrong, like `=1/0`. */
export class FormulaError {
  readonly code: FormulaErrorCode;
  constructor(code: FormulaErrorCode) {
    this.code = code;
  }
  toString() {
    return this.code;
  }
}

/** The computed value of a cell. Empty cells are `null`. */
export type SpreadsheetValue = number | string | boolean | FormulaError | null;

const errors = {
  div0: new FormulaError('#DIV/0!'),
  value: new FormulaError('#VALUE!'),
  ref: new FormulaError('#REF!'),
  name: new FormulaError('#NAME?'),
  num: new FormulaError('#NUM!'),
  na: new FormulaError('#N/A'),
  cycle: new FormulaError('#CYCLE!'),
  syntax: new FormulaError('#ERROR!'),
};

const errorByCode = new Map<string, FormulaError>(
  Object.values(errors).map((error) => [error.code, error]),
);

// ---------------------------------------------------------------------------
// Tokens

interface RefToken {
  type: 'ref';
  row: number;
  col: number;
  rowAbsolute: boolean;
  colAbsolute: boolean;
  start: number;
  end: number;
}

type Token =
  | { type: 'num'; value: number; start: number; end: number }
  | { type: 'str'; value: string; start: number; end: number }
  | { type: 'err'; value: FormulaError; start: number; end: number }
  | { type: 'word'; value: string; start: number; end: number }
  | { type: 'op'; value: string; start: number; end: number }
  | RefToken;

const NUMBER = /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
// Not followed by more letters, digits or `(`, so `LOG10(` is a function.
const REF = /(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d{0,6})(?![\w.(])/y;
const WORD = /[A-Za-z_][\w.]*/y;
const ERROR = /#(?:DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A|CYCLE!|ERROR!)/y;
const OPERATORS = ['<=', '>=', '<>', '+', '-', '*', '/', '^', '&', '='];
const PUNCTUATION = ['<', '>', '(', ')', ',', ';', ':', '%'];

class FormulaSyntaxError extends Error {}

function sticky(regex: RegExp, text: string, index: number) {
  regex.lastIndex = index;
  return regex.exec(text);
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if (char === '"') {
      let value = '';
      let j = i + 1;
      for (;;) {
        if (j >= text.length) {
          throw new FormulaSyntaxError('Missing "');
        }
        if (text[j] === '"') {
          if (text[j + 1] === '"') {
            value += '"';
            j += 2;
            continue;
          }
          break;
        }
        value += text[j++];
      }
      tokens.push({ type: 'str', value, start: i, end: j + 1 });
      i = j + 1;
      continue;
    }
    let match = sticky(NUMBER, text, i);
    if (match) {
      const end = i + match[0].length;
      tokens.push({ type: 'num', value: Number(match[0]), start: i, end });
      i = end;
      continue;
    }
    match = sticky(REF, text, i);
    if (match) {
      const end = i + match[0].length;
      tokens.push({
        type: 'ref',
        colAbsolute: match[1] === '$',
        col: columnIndex(match[2]),
        rowAbsolute: match[3] === '$',
        row: Number(match[4]) - 1,
        start: i,
        end,
      });
      i = end;
      continue;
    }
    match = sticky(WORD, text, i);
    if (match) {
      const end = i + match[0].length;
      tokens.push({
        type: 'word',
        value: match[0].toUpperCase(),
        start: i,
        end,
      });
      i = end;
      continue;
    }
    match = sticky(ERROR, text, i);
    if (match) {
      const end = i + match[0].length;
      tokens.push({
        type: 'err',
        value: errorByCode.get(match[0])!,
        start: i,
        end,
      });
      i = end;
      continue;
    }
    const op =
      OPERATORS.find((o) => text.startsWith(o, i)) ??
      PUNCTUATION.find((o) => text.startsWith(o, i));
    if (!op) {
      throw new FormulaSyntaxError(`Unexpected ${char}`);
    }
    tokens.push({ type: 'op', value: op, start: i, end: i + op.length });
    i += op.length;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Parser

/**
 * A reference, like in Excel's R1C1 form: a row or column without `$` is
 * counted from the cell with the formula. So `=A1` in B2 and `=A2` in B3
 * are the same, and are parsed once.
 */
interface Ref {
  row: number;
  col: number;
  rowAbsolute: boolean;
  colAbsolute: boolean;
}

type Node =
  | { t: 'lit'; v: SpreadsheetValue }
  | { t: 'ref'; ref: Ref }
  | { t: 'range'; from: Ref; to: Ref }
  | { t: 'unary'; op: string; a: Node }
  | { t: 'binary'; op: string; a: Node; b: Node }
  | { t: 'call'; name: string; args: Node[] };

interface RangeDep {
  from: Ref;
  to: Ref;
}

interface ParsedFormula {
  ast: Node | null;
  /** Every cell and range the formula can read. */
  deps: RangeDep[];
}

/** A rectangle of cells on the sheet, from row 0 and column 0. */
interface Area {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

function resolve({ from, to }: RangeDep, row: number, col: number): Area {
  const fromRow = from.rowAbsolute ? from.row : row + from.row;
  const fromCol = from.colAbsolute ? from.col : col + from.col;
  const toRow = to.rowAbsolute ? to.row : row + to.row;
  const toCol = to.colAbsolute ? to.col : col + to.col;
  return {
    r1: Math.min(fromRow, toRow),
    c1: Math.min(fromCol, toCol),
    r2: Math.max(fromRow, toRow),
    c2: Math.max(fromCol, toCol),
  };
}

const COMPARISON = new Set(['=', '<>', '<', '>', '<=', '>=']);

/** Parses a formula in the cell at `row` and `col`. */
function parse(text: string, row: number, col: number) {
  const tokens = tokenize(text);
  const deps: RangeDep[] = [];
  let pos = 0;

  const toRef = (token: RefToken): Ref => ({
    row: token.rowAbsolute ? token.row : token.row - row,
    col: token.colAbsolute ? token.col : token.col - col,
    rowAbsolute: token.rowAbsolute,
    colAbsolute: token.colAbsolute,
  });

  const peek = () => tokens[pos];
  const isOp = (value: string) => {
    const token = tokens[pos];
    return token?.type === 'op' && token.value === value;
  };
  const expect = (value: string) => {
    if (!isOp(value)) {
      throw new FormulaSyntaxError(`Expected ${value}`);
    }
    pos++;
  };

  const binaryLevel =
    (ops: Set<string>, next: () => Node): (() => Node) =>
    () => {
      let a = next();
      for (;;) {
        const token = peek();
        if (token?.type !== 'op' || !ops.has(token.value)) {
          return a;
        }
        pos++;
        a = { t: 'binary', op: token.value, a, b: next() };
      }
    };

  const primary = (): Node => {
    const token = tokens[pos++];
    if (!token) {
      throw new FormulaSyntaxError('Unexpected end');
    }
    switch (token.type) {
      case 'num':
        return { t: 'lit', v: token.value };
      case 'str':
        return { t: 'lit', v: token.value };
      case 'err':
        return { t: 'lit', v: token.value };
      case 'ref': {
        if (isOp(':')) {
          pos++;
          const end = tokens[pos++];
          if (end?.type !== 'ref') {
            throw new FormulaSyntaxError('Expected a cell after :');
          }
          const range = { from: toRef(token), to: toRef(end) };
          deps.push(range);
          return { t: 'range', ...range };
        }
        const ref = toRef(token);
        deps.push({ from: ref, to: ref });
        return { t: 'ref', ref };
      }
      case 'word': {
        if (isOp('(')) {
          pos++;
          const args: Node[] = [];
          if (!isOp(')')) {
            for (;;) {
              args.push(expression());
              if (isOp(',') || isOp(';')) {
                pos++;
                continue;
              }
              break;
            }
          }
          expect(')');
          return { t: 'call', name: token.value, args };
        }
        if (token.value === 'TRUE' || token.value === 'FALSE') {
          return { t: 'lit', v: token.value === 'TRUE' };
        }
        return { t: 'lit', v: errors.name };
      }
      case 'op':
        if (token.value === '(') {
          const inner = expression();
          expect(')');
          return inner;
        }
        throw new FormulaSyntaxError(`Unexpected ${token.value}`);
    }
  };

  const postfix = (): Node => {
    let a = primary();
    while (isOp('%')) {
      pos++;
      a = { t: 'unary', op: '%', a };
    }
    return a;
  };

  // Like in Excel, a minus sign binds harder than ^, so -2^2 is 4.
  const unary = (): Node => {
    if (isOp('-') || isOp('+')) {
      const op = (tokens[pos++] as { value: string }).value;
      return { t: 'unary', op, a: unary() };
    }
    return postfix();
  };

  const power = binaryLevel(new Set(['^']), unary);
  const product = binaryLevel(new Set(['*', '/']), power);
  const sum = binaryLevel(new Set(['+', '-']), product);
  const concat = binaryLevel(new Set(['&']), sum);
  const expression = binaryLevel(COMPARISON, concat);

  const ast = expression();
  if (pos < tokens.length) {
    throw new FormulaSyntaxError('Unexpected text at the end');
  }
  return { ast, deps };
}

// Finds the references in a formula without parsing it, skipping text in
// quotes. It finds the same references as `tokenize` in every formula that
// parses: there a reference never comes right after a letter, digit, `.`
// or `$`, which is what the lookbehind skips. Formulas that do not parse
// are not cached.
const SHAPE_REF =
  /"(?:[^"]|"")*"?|(?<![\w.$])(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d{0,6})(?![\w.(])/g;

/**
 * The formula with each reference counted from the cell, so formulas
 * filled down a column, like `=A1*2` and `=A2*2`, have the same shape.
 */
function formulaShape(formula: string, row: number, col: number) {
  return formula.replace(
    SHAPE_REF,
    (match, colAbsolute, letters, rowAbsolute, digits) => {
      if (letters === undefined) {
        return match;
      }
      const refCol = columnIndex(letters);
      const refRow = Number(digits) - 1;
      // NUL can not be typed in a formula outside quotes, so it marks a
      // reference that no other text looks like.
      return `\0${colAbsolute ? `C${refCol}` : `c${refCol - col}`}${
        rowAbsolute ? `R${refRow}` : `r${refRow - row}`
      }\0`;
    },
  );
}

const shapeCache = new Map<string, ParsedFormula>();
const SHAPE_CACHE_SIZE = 20_000;
const syntaxError: ParsedFormula = { ast: null, deps: [] };

// A syntax error, or a formula too deep to read, like 10 000 nested
// parentheses, is null.
function parseOrNull(
  formula: string,
  row: number,
  col: number,
): ParsedFormula | null {
  try {
    return parse(formula, row, col);
  } catch {
    return null;
  }
}

/** Parses a formula in a cell, or takes it from the cache. */
function parseCached(formula: string, row: number, col: number): ParsedFormula {
  // A NUL in the formula could make it look like the shape of another one.
  if (formula.includes('\0')) {
    return parseOrNull(formula, row, col) ?? syntaxError;
  }
  const shape = formulaShape(formula, row, col);
  const cached = shapeCache.get(shape);
  if (cached) {
    return cached;
  }
  const parsed = parseOrNull(formula, row, col);
  if (!parsed) {
    return syntaxError;
  }
  if (shapeCache.size >= SHAPE_CACHE_SIZE) {
    shapeCache.clear();
  }
  shapeCache.set(shape, parsed);
  return parsed;
}

// ---------------------------------------------------------------------------
// Values

const NUMERIC = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

/** Reads a number like `12`, `-1.5`, `1e3` or `25%`. */
function parseNumber(text: string): number | null {
  const trimmed = text.trim();
  if (NUMERIC.test(trimmed)) {
    return Number(trimmed);
  }
  if (trimmed.endsWith('%') && NUMERIC.test(trimmed.slice(0, -1).trim())) {
    return Number(trimmed.slice(0, -1).trim()) / 100;
  }
  return null;
}

/** True for a string that is a formula, like `=A1+1`. */
export function isFormula(cell: SpreadsheetCell): cell is string {
  return typeof cell === 'string' && cell.length > 1 && cell[0] === '=';
}

/** The value of a cell that is not a formula. */
function literalValue(cell: SpreadsheetCell): SpreadsheetValue {
  if (cell == null || cell === '') {
    return null;
  }
  if (typeof cell === 'number') {
    return Number.isFinite(cell) ? cell : errors.num;
  }
  if (typeof cell === 'boolean') {
    return cell;
  }
  // A ' first keeps the rest as text, like '0047.
  if (cell[0] === "'") {
    return cell.slice(1);
  }
  const number = parseNumber(cell);
  if (number != null) {
    return number;
  }
  const upper = cell.toUpperCase();
  if (upper === 'TRUE' || upper === 'FALSE') {
    return upper === 'TRUE';
  }
  return cell;
}

/** Shows a number like Excel's General format: at most 15 digits. */
function formatNumber(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 1e15) {
    return String(value);
  }
  return String(Number(value.toPrecision(15)));
}

/** The text a cell shows for a value. */
export function formatSpreadsheetValue(value: SpreadsheetValue): string {
  if (value == null) {
    return '';
  }
  if (typeof value === 'number') {
    return formatNumber(value);
  }
  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }
  if (value instanceof FormulaError) {
    return value.code;
  }
  return value;
}

/** The text to edit for a cell, like `=SUM(A1:A3)` or `12`. */
export function cellText(cell: SpreadsheetCell): string {
  if (cell == null) {
    return '';
  }
  if (typeof cell === 'boolean') {
    return cell ? 'TRUE' : 'FALSE';
  }
  return String(cell);
}

function toNumber(value: SpreadsheetValue): number {
  if (value == null) {
    return 0;
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  if (value instanceof FormulaError) {
    throw value;
  }
  const number = parseNumber(value);
  if (number == null) {
    throw errors.value;
  }
  return number;
}

function toText(value: SpreadsheetValue): string {
  if (value instanceof FormulaError) {
    throw value;
  }
  return formatSpreadsheetValue(value);
}

function toBoolean(value: SpreadsheetValue): boolean {
  if (value == null) {
    return false;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    return value !== 0;
  }
  if (value instanceof FormulaError) {
    throw value;
  }
  const upper = value.toUpperCase();
  if (upper === 'TRUE' || upper === 'FALSE') {
    return upper === 'TRUE';
  }
  throw errors.value;
}

function checkNumber(value: number): number {
  if (!Number.isFinite(value)) {
    throw errors.num;
  }
  return value;
}

// Numbers come before text, and text before TRUE and FALSE, like in Excel.
const typeRank = (value: SpreadsheetValue) =>
  typeof value === 'number' ? 0 : typeof value === 'string' ? 1 : 2;

function compare(a: SpreadsheetValue, b: SpreadsheetValue): number {
  if (a instanceof FormulaError) {
    throw a;
  }
  if (b instanceof FormulaError) {
    throw b;
  }
  // An empty cell is 0, "" or FALSE, whatever it is compared with.
  const empty = (other: SpreadsheetValue) =>
    typeof other === 'string' ? '' : typeof other === 'boolean' ? false : 0;
  const x = a ?? empty(b);
  const y = b ?? empty(a);
  const rankDiff = typeRank(x) - typeRank(y);
  if (rankDiff !== 0) {
    return rankDiff;
  }
  if (typeof x === 'string') {
    const left = x.toLowerCase();
    const right = (y as string).toLowerCase();
    return left < right ? -1 : left > right ? 1 : 0;
  }
  return Number(x) - Number(y);
}

// ---------------------------------------------------------------------------
// Functions

/** A range in a function call, read cell by cell. */
interface RangeArg {
  kind: 'range';
  rows: number;
  cols: number;
  /** Calls `fn` for each cell with something in it. */
  forEach: (fn: (value: SpreadsheetValue) => void) => void;
  /**
   * Calls `fn` for each cell inside the data, also empty ones, with its row
   * and column in the range. Returns how many cells it visited. The cells
   * it skips are empty.
   */
  forEachCell: (
    fn: (value: SpreadsheetValue, row: number, col: number) => void,
  ) => number;
  get: (row: number, col: number) => SpreadsheetValue;
}

type Arg = SpreadsheetValue | RangeArg;

const isRange = (arg: Arg): arg is RangeArg =>
  typeof arg === 'object' && arg !== null && 'kind' in arg;

/** Numbers in the arguments. In ranges, text and empty cells are skipped. */
function numbers(args: Arg[]): number[] {
  const result: number[] = [];
  for (const arg of args) {
    if (isRange(arg)) {
      arg.forEach((value) => {
        if (value instanceof FormulaError) {
          throw value;
        }
        if (typeof value === 'number') {
          result.push(value);
        }
      });
    } else {
      result.push(toNumber(arg));
    }
  }
  return result;
}

function scalar(arg: Arg | undefined): SpreadsheetValue {
  if (arg === undefined) {
    return null;
  }
  if (isRange(arg)) {
    // A single cell range, like A1:A1, is its value.
    if (arg.rows === 1 && arg.cols === 1) {
      return arg.get(0, 0);
    }
    throw errors.value;
  }
  return arg;
}

const num = (arg: Arg | undefined) => toNumber(scalar(arg));
const text = (arg: Arg | undefined) => toText(scalar(arg));

function round(value: number, digits: number, mode: 'round' | 'up' | 'down') {
  const factor = 10 ** Math.trunc(digits);
  const scaled = Math.abs(value) * factor;
  // Fix float noise, so 1.005 rounds to 1.01 like in Excel.
  const fixed = Number(scaled.toPrecision(15));
  const rounded =
    mode === 'round'
      ? Math.round(fixed)
      : mode === 'up'
        ? Math.ceil(fixed)
        : Math.floor(fixed);
  return (Math.sign(value) * rounded) / factor;
}

/** Turns a criteria like `">5"`, `"<>x"` or `3` into a test, for SUMIF. */
function criteriaTest(criteria: SpreadsheetValue) {
  let op = '=';
  let operand: SpreadsheetValue = criteria;
  if (typeof criteria === 'string') {
    const match = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(criteria)!;
    op = match[1] ?? '=';
    operand = literalValue(match[2]);
  }
  return (value: SpreadsheetValue) => {
    if (value instanceof FormulaError) {
      return false;
    }
    if (operand == null) {
      const isEmpty = value == null || value === '';
      return op === '<>' ? !isEmpty : op === '=' && isEmpty;
    }
    // Only compare values of the same kind, so ">5" skips text.
    if (value == null || typeRank(value) !== typeRank(operand)) {
      return op === '<>';
    }
    const diff = compare(value, operand);
    switch (op) {
      case '<':
        return diff < 0;
      case '>':
        return diff > 0;
      case '<=':
        return diff <= 0;
      case '>=':
        return diff >= 0;
      case '<>':
        return diff !== 0;
      default:
        return diff === 0;
    }
  };
}

function rangeArg(arg: Arg | undefined): RangeArg {
  if (arg === undefined || !isRange(arg)) {
    throw errors.value;
  }
  return arg;
}

function conditional(args: Arg[], fn: (values: number[]) => number) {
  const range = rangeArg(args[0]);
  const test = criteriaTest(scalar(args[1]));
  const sumRange = args[2] === undefined ? range : rangeArg(args[2]);
  const values: number[] = [];
  const add = (value: SpreadsheetValue, r: number, c: number) => {
    if (test(value)) {
      const summed = sumRange.get(r, c);
      if (typeof summed === 'number') {
        values.push(summed);
      }
    }
  };
  if (test(null)) {
    // Empty cells match, so the cells after the data count too.
    for (let r = 0; r < range.rows; r++) {
      for (let c = 0; c < range.cols; c++) {
        add(range.get(r, c), r, c);
      }
    }
  } else {
    // Only cells in the data can match, so A1:A1000000 stays fast.
    range.forEachCell(add);
  }
  return fn(values);
}

/** A number of characters, for LEFT, RIGHT and MID. 1 when left out. */
function charCount(arg: Arg | undefined) {
  const n = arg === undefined ? 1 : Math.trunc(num(arg));
  if (n < 0) {
    throw errors.value;
  }
  return n;
}

/**
 * TRUE and FALSE in the arguments. In ranges, only numbers and booleans.
 * None at all is #VALUE!, like in Excel.
 */
function logicalValues(args: Arg[]): boolean[] {
  const result: boolean[] = [];
  for (const arg of args) {
    if (isRange(arg)) {
      arg.forEach((value) => {
        if (value instanceof FormulaError) {
          throw value;
        }
        if (typeof value === 'boolean' || typeof value === 'number') {
          result.push(toBoolean(value));
        }
      });
    } else {
      result.push(toBoolean(arg));
    }
  }
  if (result.length === 0) {
    throw errors.value;
  }
  return result;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function average(values: number[]) {
  if (values.length === 0) {
    throw errors.div0;
  }
  return sum(values) / values.length;
}

type FormulaFunction = (args: Arg[]) => SpreadsheetValue;

// Functions with lazy arguments, like IF, only read the branch they need.
type LazyFunction = (args: Array<() => Arg>) => SpreadsheetValue;

const lazyFunctions: Record<string, LazyFunction> = {
  IF: (args) => {
    if (args.length < 2 || args.length > 3) {
      throw errors.value;
    }
    const condition = toBoolean(scalar(args[0]()));
    if (condition) {
      return scalar(args[1]());
    }
    return args[2] ? scalar(args[2]()) : false;
  },
  IFERROR: (args) => {
    if (args.length !== 2) {
      throw errors.value;
    }
    try {
      return scalar(args[0]());
    } catch {
      return scalar(args[1]());
    }
  },
};

const functions: Record<string, FormulaFunction> = {
  SUM: (args) => sum(numbers(args)),
  AVERAGE: (args) => average(numbers(args)),
  MIN: (args) => {
    const values = numbers(args);
    return values.length === 0 ? 0 : Math.min(...values);
  },
  MAX: (args) => {
    const values = numbers(args);
    return values.length === 0 ? 0 : Math.max(...values);
  },
  COUNT: (args) => {
    let count = 0;
    for (const arg of args) {
      if (isRange(arg)) {
        arg.forEach((value) => {
          if (typeof value === 'number') {
            count++;
          }
        });
      } else if (typeof arg === 'number') {
        count++;
      }
    }
    return count;
  },
  COUNTA: (args) => {
    let count = 0;
    for (const arg of args) {
      if (isRange(arg)) {
        // Only cells with something in them.
        arg.forEach(() => {
          count++;
        });
      } else if (arg != null) {
        count++;
      }
    }
    return count;
  },
  PRODUCT: (args) => numbers(args).reduce((a, b) => a * b, 1),
  MEDIAN: (args) => {
    const values = numbers(args).sort((a, b) => a - b);
    if (values.length === 0) {
      throw errors.num;
    }
    const middle = values.length >> 1;
    return values.length % 2
      ? values[middle]
      : (values[middle - 1] + values[middle]) / 2;
  },
  SUMIF: (args) => conditional(args, sum),
  AVERAGEIF: (args) => conditional(args, average),
  COUNTIF: (args) => {
    const range = rangeArg(args[0]);
    const test = criteriaTest(scalar(args[1]));
    let count = 0;
    const visited = range.forEachCell((value) => {
      if (test(value)) {
        count++;
      }
    });
    // The cells after the data are empty.
    if (test(null)) {
      count += range.rows * range.cols - visited;
    }
    return count;
  },
  ROUND: (args) => round(num(args[0]), num(args[1]), 'round'),
  ROUNDUP: (args) => round(num(args[0]), num(args[1]), 'up'),
  ROUNDDOWN: (args) => round(num(args[0]), num(args[1]), 'down'),
  INT: (args) => Math.floor(num(args[0])),
  ABS: (args) => Math.abs(num(args[0])),
  SQRT: (args) => {
    const value = num(args[0]);
    if (value < 0) {
      throw errors.num;
    }
    return Math.sqrt(value);
  },
  POWER: (args) => num(args[0]) ** num(args[1]),
  MOD: (args) => {
    const divisor = num(args[1]);
    if (divisor === 0) {
      throw errors.div0;
    }
    const value = num(args[0]);
    // The result has the sign of the divisor, like in Excel.
    return value - divisor * Math.floor(value / divisor);
  },
  PI: () => Math.PI,
  AND: (args) => logicalValues(args).every(Boolean),
  OR: (args) => logicalValues(args).some(Boolean),
  NOT: (args) => !toBoolean(scalar(args[0])),
  CONCAT: (args) => {
    let result = '';
    for (const arg of args) {
      if (isRange(arg)) {
        arg.forEach((value) => {
          result += toText(value);
        });
      } else {
        result += toText(arg);
      }
    }
    return result;
  },
  LEN: (args) => text(args[0]).length,
  UPPER: (args) => text(args[0]).toUpperCase(),
  LOWER: (args) => text(args[0]).toLowerCase(),
  TRIM: (args) => text(args[0]).trim().replace(/ +/g, ' '),
  LEFT: (args) => text(args[0]).slice(0, charCount(args[1])),
  RIGHT: (args) => {
    const value = text(args[0]);
    const n = charCount(args[1]);
    return n === 0 ? '' : value.slice(-n);
  },
  MID: (args) => {
    const start = num(args[1]);
    if (start < 1) {
      throw errors.value;
    }
    return text(args[0]).slice(start - 1, start - 1 + charCount(args[2]));
  },
  VLOOKUP: (args) => {
    const needle = scalar(args[0]);
    const table = rangeArg(args[1]);
    const col = num(args[2]);
    if (col < 1 || col > table.cols) {
      throw errors.ref;
    }
    // Only exact matches. Sorted lookups are left out.
    for (let r = 0; r < table.rows; r++) {
      const value = table.get(r, 0);
      if (
        value != null &&
        !(value instanceof FormulaError) &&
        compare(value, needle) === 0
      ) {
        return table.get(r, col - 1);
      }
    }
    throw errors.na;
  },
};
functions.CONCATENATE = functions.CONCAT;

// Functions that need more than their first argument.
const minimumArgs: Record<string, number> = {
  SUMIF: 2,
  AVERAGEIF: 2,
  COUNTIF: 2,
  ROUND: 2,
  ROUNDUP: 2,
  ROUNDDOWN: 2,
  POWER: 2,
  MOD: 2,
  MID: 3,
  VLOOKUP: 3,
};

/** The names of the functions formulas can use. */
export const formulaFunctionNames = [
  ...Object.keys(lazyFunctions),
  ...Object.keys(functions),
].sort();

// ---------------------------------------------------------------------------
// Engine

// Room for 32768 columns per row in a number key.
const COLUMNS_PER_KEY = 32768;
const key = (row: number, col: number) => row * COLUMNS_PER_KEY + col;

/** Reads computed values from spreadsheet data. */
export interface SpreadsheetEngine {
  /** The value of a cell, with formulas computed. Takes `(row, col)` or `'B3'`. */
  getValue(row: number, col: number): SpreadsheetValue;
  getValue(address: string): SpreadsheetValue;
  /** The text a cell shows. */
  getText(row: number, col: number): string;
}

class Engine implements SpreadsheetEngine {
  private data: SpreadsheetData;
  private cache = new Map<number, SpreadsheetValue>();

  constructor(data: SpreadsheetData) {
    this.data = data;
  }

  private raw(row: number, col: number): SpreadsheetCell {
    return this.data[row]?.[col];
  }

  getText(row: number, col: number) {
    return formatSpreadsheetValue(this.getValue(row, col));
  }

  getValue(rowOrAddress: number | string, maybeCol?: number) {
    let row: number;
    let col: number;
    if (typeof rowOrAddress === 'string') {
      const position = parseCellAddress(rowOrAddress);
      if (!position) {
        return errors.ref;
      }
      ({ row, col } = position);
    } else {
      row = rowOrAddress;
      col = maybeCol!;
    }
    const cellKey = key(row, col);
    const cached = this.cache.get(cellKey);
    if (cached !== undefined) {
      return cached;
    }
    const raw = this.raw(row, col);
    if (!isFormula(raw)) {
      const value = literalValue(raw);
      this.cache.set(cellKey, value);
      return value;
    }
    this.computeFormulas(cellKey);
    return this.cache.get(cellKey)!;
  }

  // Calls `fn` with the key of each formula cell in a range. Only looks at
  // rows and cells that exist, so A1:A1000000 is fast on a small sheet.
  private forEachFormula(dep: Area, fn: (cellKey: number) => void) {
    const lastRow = Math.min(dep.r2, this.data.length - 1);
    for (let r = dep.r1; r <= lastRow; r++) {
      const cells = this.data[r];
      if (!cells) {
        continue;
      }
      const lastCol = Math.min(dep.c2, cells.length - 1);
      for (let c = dep.c1; c <= lastCol; c++) {
        if (isFormula(cells[c])) {
          fn(key(r, c));
        }
      }
    }
  }

  // Computes a formula and the formulas it reads, deepest first. Uses its
  // own stack instead of recursion, so a chain of 100 000 cells works.
  private computeFormulas(startKey: number) {
    const stack = [startKey];
    // The parsed formula of each cell that is expanded but not done. Kept
    // here, since a long chain can push them out of the parse cache.
    const expanded = new Map<number, ParsedFormula>();
    // Cells in a cycle. They are #CYCLE!, whichever cell is read first.
    const inCycle = new Set<number>();
    while (stack.length > 0) {
      const cellKey = stack[stack.length - 1];
      if (this.cache.has(cellKey)) {
        stack.pop();
        continue;
      }
      const row = Math.floor(cellKey / COLUMNS_PER_KEY);
      const col = cellKey % COLUMNS_PER_KEY;
      const parsed = expanded.get(cellKey);
      if (parsed) {
        stack.pop();
        expanded.delete(cellKey);
        this.cache.set(
          cellKey,
          inCycle.has(cellKey)
            ? errors.cycle
            : this.evaluateFormula(parsed, row, col),
        );
        continue;
      }
      const formula = parseCached(
        (this.raw(row, col) as string).slice(1),
        row,
        col,
      );
      expanded.set(cellKey, formula);
      for (const dep of formula.deps) {
        this.forEachFormula(resolve(dep, row, col), (depKey) => {
          if (this.cache.has(depKey)) {
            return;
          }
          if (!expanded.has(depKey)) {
            stack.push(depKey);
            return;
          }
          // A cell that is expanded but not done is further down this
          // path, so the cells from it to here are a cycle. Unexpanded
          // cells in between are waiting to start, and not in it.
          for (let i = stack.lastIndexOf(depKey); i < stack.length; i++) {
            if (expanded.has(stack[i])) {
              inCycle.add(stack[i]);
            }
          }
        });
      }
    }
  }

  // The cell with the formula that is computed now.
  private row = 0;
  private col = 0;

  private evaluateFormula(
    parsed: ParsedFormula,
    row: number,
    col: number,
  ): SpreadsheetValue {
    if (!parsed.ast) {
      return errors.syntax;
    }
    this.row = row;
    this.col = col;
    try {
      const value = scalar(this.evaluate(parsed.ast));
      // A formula that points to an empty cell shows 0, like in Excel.
      return value ?? 0;
    } catch (error) {
      // Anything else is a formula too deep to compute, like 1+1+1… with
      // 20 000 terms. The cell shows #NUM! instead of breaking the page.
      return error instanceof FormulaError ? error : errors.num;
    }
  }

  // Reads a cell while a formula is computed. `computeFormulas` has done
  // every formula it can read, also those in a cycle, so a cell that is not
  // in the cache is a plain value.
  private read(row: number, col: number): SpreadsheetValue {
    return this.cache.get(key(row, col)) ?? literalValue(this.raw(row, col));
  }

  private range(r1: number, c1: number, r2: number, c2: number): RangeArg {
    return {
      kind: 'range',
      rows: r2 - r1 + 1,
      cols: c2 - c1 + 1,
      get: (r, c) => this.read(r1 + r, c1 + c),
      forEach: (fn) => {
        const lastRow = Math.min(r2, this.data.length - 1);
        for (let r = r1; r <= lastRow; r++) {
          const cells = this.data[r];
          if (!cells) {
            continue;
          }
          const lastCol = Math.min(c2, cells.length - 1);
          for (let c = c1; c <= lastCol; c++) {
            if (cells[c] != null && cells[c] !== '') {
              fn(this.read(r, c));
            }
          }
        }
      },
      forEachCell: (fn) => {
        let visited = 0;
        const lastRow = Math.min(r2, this.data.length - 1);
        for (let r = r1; r <= lastRow; r++) {
          const lastCol = Math.min(c2, (this.data[r]?.length ?? 0) - 1);
          for (let c = c1; c <= lastCol; c++) {
            fn(this.read(r, c), r - r1, c - c1);
            visited++;
          }
        }
        return visited;
      },
    };
  }

  private evaluate(node: Node): Arg {
    switch (node.t) {
      case 'lit':
        if (node.v instanceof FormulaError) {
          throw node.v;
        }
        return node.v;
      case 'ref': {
        const { r1, c1 } = resolve(
          { from: node.ref, to: node.ref },
          this.row,
          this.col,
        );
        return this.read(r1, c1);
      }
      case 'range': {
        const { r1, c1, r2, c2 } = resolve(node, this.row, this.col);
        return this.range(r1, c1, r2, c2);
      }
      case 'unary': {
        const value = num(this.evaluate(node.a));
        if (node.op === '%') {
          return value / 100;
        }
        return node.op === '-' ? -value : value;
      }
      case 'binary':
        return this.binary(node.op, node.a, node.b);
      case 'call': {
        const lazy = lazyFunctions[node.name];
        if (lazy) {
          return lazy(node.args.map((arg) => () => this.evaluate(arg)));
        }
        const fn = functions[node.name];
        if (!fn) {
          throw errors.name;
        }
        if (node.args.length < (minimumArgs[node.name] ?? 0)) {
          throw errors.value;
        }
        // A reference in a function works like a range of one cell, so
        // SUM(A1, B1) skips text, like in Excel.
        return fn(
          node.args.map((arg) =>
            arg.t === 'ref'
              ? this.evaluate({ t: 'range', from: arg.ref, to: arg.ref })
              : this.evaluate(arg),
          ),
        );
      }
    }
  }

  private binary(op: string, aNode: Node, bNode: Node): SpreadsheetValue {
    const a = scalar(this.evaluate(aNode));
    const b = scalar(this.evaluate(bNode));
    switch (op) {
      case '&':
        return toText(a) + toText(b);
      case '+':
        return checkNumber(toNumber(a) + toNumber(b));
      case '-':
        return checkNumber(toNumber(a) - toNumber(b));
      case '*':
        return checkNumber(toNumber(a) * toNumber(b));
      case '/': {
        const left = toNumber(a);
        const right = toNumber(b);
        if (right === 0) {
          throw errors.div0;
        }
        return checkNumber(left / right);
      }
      case '^':
        return checkNumber(toNumber(a) ** toNumber(b));
      case '=':
        return compare(a, b) === 0;
      case '<>':
        return compare(a, b) !== 0;
      case '<':
        return compare(a, b) < 0;
      case '>':
        return compare(a, b) > 0;
      case '<=':
        return compare(a, b) <= 0;
      default:
        return compare(a, b) >= 0;
    }
  }
}

/**
 * Computes the values of spreadsheet data. Values are computed when they are
 * read, and kept. Make a new engine when the data changes.
 */
export function createSpreadsheetEngine(
  data: SpreadsheetData,
): SpreadsheetEngine {
  return new Engine(data);
}

// ---------------------------------------------------------------------------
// Moving formulas

function refText(token: RefToken, row: number, col: number) {
  return `${token.colAbsolute ? '$' : ''}${columnName(col)}${
    token.rowAbsolute ? '$' : ''
  }${row + 1}`;
}

/**
 * Moves the relative references in a formula, as when it is copied
 * `rows` down and `cols` right. `=A1+$B$1` one down is `=A2+$B$1`. A
 * reference that moves off the sheet becomes `#REF!`. Other cells are
 * returned as they are.
 */
export function shiftFormula(
  cell: SpreadsheetCell,
  rows: number,
  cols: number,
): SpreadsheetCell {
  if (!isFormula(cell) || (rows === 0 && cols === 0)) {
    return cell;
  }
  const body = cell.slice(1);
  let tokens: Token[];
  try {
    tokens = tokenize(body);
  } catch {
    return cell;
  }
  let result = '';
  let last = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type !== 'ref') {
      continue;
    }
    const moved = (ref: RefToken) => {
      const row = ref.rowAbsolute ? ref.row : ref.row + rows;
      const col = ref.colAbsolute ? ref.col : ref.col + cols;
      // ZZZ9999999 is the last cell an address can name.
      return row < 0 || col < 0 || row > 9_999_998 || col > 18_277
        ? null
        : refText(ref, row, col);
    };
    const next = tokens[i + 1];
    const end = tokens[i + 2];
    // A range turns into one #REF! when one of its ends is off the sheet.
    if (next?.type === 'op' && next.value === ':' && end?.type === 'ref') {
      const first = moved(token);
      const second = moved(end);
      result += body.slice(last, token.start);
      result +=
        first == null || second == null
          ? '#REF!'
          : first + body.slice(token.end, end.start) + second;
      last = end.end;
      i += 2;
      continue;
    }
    result += body.slice(last, token.start) + (moved(token) ?? '#REF!');
    last = token.end;
  }
  return `=${result}${body.slice(last)}`;
}
