import { columnIndex, columnName, parseCellAddress } from './address';

import { toLanguageTag } from '../languageTag';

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
  /**
   * The area starts at the top left of `from` and `to`, and is as big as
   * this range. SUMIF(A1:A9, 1, B1) sums B1:B9, so it reads all of them.
   */
  sizeOf?: RangeDep;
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

function resolve(dep: RangeDep, row: number, col: number): Area {
  const { from, to, sizeOf } = dep;
  const fromRow = from.rowAbsolute ? from.row : row + from.row;
  const fromCol = from.colAbsolute ? from.col : col + from.col;
  const toRow = to.rowAbsolute ? to.row : row + to.row;
  const toCol = to.colAbsolute ? to.col : col + to.col;
  const r1 = Math.min(fromRow, toRow);
  const c1 = Math.min(fromCol, toCol);
  if (sizeOf) {
    const size = resolve(sizeOf, row, col);
    return {
      r1,
      c1,
      r2: r1 + size.r2 - size.r1,
      c2: c1 + size.c2 - size.c1,
    };
  }
  return { r1, c1, r2: Math.max(fromRow, toRow), c2: Math.max(fromCol, toCol) };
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
        // Like 1e400, which is too big for a number.
        return {
          t: 'lit',
          v: Number.isFinite(token.value) ? token.value : errors.num,
        };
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
          // Where the dependencies of each argument start.
          const argDeps: number[] = [];
          if (!isOp(')')) {
            for (;;) {
              argDeps.push(deps.length);
              args.push(expression());
              if (isOp(',') || isOp(';')) {
                pos++;
                continue;
              }
              break;
            }
          }
          expect(')');
          // SUMIF and AVERAGEIF read as many cells from their third range
          // as there are in the first.
          const area = (node: Node | undefined): RangeDep | null =>
            node?.t === 'range'
              ? { from: node.from, to: node.to }
              : node?.t === 'ref'
                ? { from: node.ref, to: node.ref }
                : null;
          const criteria = area(args[0]);
          const summed = area(args[2]);
          if (
            (token.value === 'SUMIF' || token.value === 'AVERAGEIF') &&
            criteria &&
            summed
          ) {
            // Only the cells that are summed, not the range as written. The
            // rest is never read, and could be the cell itself.
            deps.splice(argDeps[2], 1, { ...summed, sizeOf: criteria });
          }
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
// or `$`. The character before is matched and put back, since Safari
// before 16.4 can not read a lookbehind, and would fail to load the file.
const SHAPE_REF =
  /"(?:[^"]|"")*"?|(^|[^\w.$])(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d{0,6})(?![\w.(])/g;

/**
 * The formula with each reference counted from the cell, so formulas
 * filled down a column, like `=A1*2` and `=A2*2`, have the same shape.
 */
function formulaShape(formula: string, row: number, col: number) {
  return formula.replace(
    SHAPE_REF,
    (match, before, colAbsolute, letters, rowAbsolute, digits) => {
      if (letters === undefined) {
        return match;
      }
      const refCol = columnIndex(letters);
      const refRow = Number(digits) - 1;
      // NUL can not be typed in a formula outside quotes, so it marks a
      // reference that no other text looks like.
      return `${before}\0${colAbsolute ? `C${refCol}` : `c${refCol - col}`}${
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

/**
 * How a language writes numbers in cells. Only cell values follow it.
 * Formulas always use `.` for decimals, and `,` or `;` between arguments.
 */
export interface NumberStyle {
  /** The decimal mark, `.` or `,`. */
  decimal: '.' | ',';
  /** Reads a number in this style, or gives `null`. */
  read: (text: string) => number | null;
}

const escapeRegex = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function makeNumberStyle(decimal: '.' | ',', group: string): NumberStyle {
  // A space between groups can be typed as a normal space too.
  const groups = (/\s/.test(group) ? [' ', '\u00a0', '\u202f'] : [group])
    .filter((mark) => mark !== decimal)
    .map(escapeRegex)
    .join('');
  const point = escapeRegex(decimal);
  const plain = new RegExp(
    `^[+-]?(?:\\d+${point}?\\d*|${point}\\d+)(?:[eE][+-]?\\d+)?$`,
  );
  const grouped = new RegExp(
    `^[+-]?\\d{1,3}(?:[${groups}]\\d{3})+(?:${point}\\d+)?$`,
  );
  const anyGroup = new RegExp(`[${groups}]`, 'g');
  // A `.` is also read as a decimal mark, like 1.5 from an API, unless the
  // language puts it between groups, like German 1.500.
  const dotToo = decimal === ',' && !groups.includes('.');
  return {
    decimal,
    read: (text) => {
      if (plain.test(text)) {
        return Number(text.replace(decimal, '.'));
      }
      if (grouped.test(text)) {
        return Number(text.replace(anyGroup, '').replace(decimal, '.'));
      }
      return dotToo && NUMERIC.test(text) ? Number(text) : null;
    },
  };
}

const DOT_STYLE = makeNumberStyle('.', ',');
const numberStyles = new Map<string, NumberStyle>();

/**
 * The number style of a language, like `nb`, from `Intl`. A tag like `de_DE`
 * is read as `de-DE`. A tag that is not valid writes numbers like English.
 */
export function numberStyleFor(locale: string | undefined): NumberStyle {
  const tag = toLanguageTag(locale);
  if (!tag) {
    return DOT_STYLE;
  }
  let style = numberStyles.get(tag);
  if (!style) {
    const parts = new Intl.NumberFormat(tag).formatToParts(12345.6);
    const decimal = parts.find((part) => part.type === 'decimal')?.value;
    const group = parts.find((part) => part.type === 'group')?.value;
    // Without a group mark, numbers are read without groups.
    style = makeNumberStyle(decimal === ',' ? ',' : '.', group ?? '');
    numberStyles.set(tag, style);
  }
  return style;
}

// The style of the engine that is reading values now. Engines set it while
// they work, which is never at the same time.
let currentStyle = DOT_STYLE;

/** Reads a number like `12`, `-1.5`, `1e3`, `1,234.5` or `25%`. */
function parseNumber(text: string): number | null {
  const trimmed = text.trim();
  const percent = trimmed.endsWith('%');
  const number = currentStyle.read(
    percent ? trimmed.slice(0, -1).trim() : trimmed,
  );
  return number == null || !percent ? number : number / 100;
}

/**
 * What to save for text the user typed or pasted. A plain number, read in
 * the language of the sheet, is saved as a number, so the data means the
 * same in every language. Other text is kept as it is, also text that
 * reads as a number but often is a code or would lose digits: `0150`,
 * `+4790000000`, `25%` and numbers with more than 15 digits.
 */
export function typedCell(text: string, style: NumberStyle): SpreadsheetCell {
  const trimmed = text.trim();
  if (
    /^-?0\d|^\+|%$/.test(trimmed) ||
    (trimmed.match(/\d/g)?.length ?? 0) > 15
  ) {
    return text;
  }
  const number = style.read(trimmed);
  return number != null && Number.isFinite(number) ? number : text;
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
    return Number.isFinite(number) ? number : errors.num;
  }
  const upper = cell.toUpperCase();
  if (upper === 'TRUE' || upper === 'FALSE') {
    return upper === 'TRUE';
  }
  return cell;
}

/** Shows a number like Excel's General format: at most 15 digits. */
function formatNumber(value: number, style: NumberStyle): string {
  const text =
    Number.isInteger(value) && Math.abs(value) < 1e15
      ? String(value)
      : String(Number(value.toPrecision(15)));
  return style.decimal === '.' ? text : text.replace('.', style.decimal);
}

/** The text a cell shows for a value. */
export function formatSpreadsheetValue(
  value: SpreadsheetValue,
  style: NumberStyle = currentStyle,
): string {
  if (value == null) {
    return '';
  }
  if (typeof value === 'number') {
    return formatNumber(value, style);
  }
  if (typeof value === 'boolean') {
    return value ? 'TRUE' : 'FALSE';
  }
  if (value instanceof FormulaError) {
    return value.code;
  }
  return value;
}

/**
 * The text to edit for a cell, like `=SUM(A1:A3)` or `12`. A number in the
 * data gets the decimal mark of the style, so 1.5 is `1,5` in Norwegian.
 */
export function cellText(
  cell: SpreadsheetCell,
  style: NumberStyle = DOT_STYLE,
): string {
  if (cell == null) {
    return '';
  }
  if (typeof cell === 'boolean') {
    return cell ? 'TRUE' : 'FALSE';
  }
  if (typeof cell === 'number') {
    return String(cell).replace('.', style.decimal);
  }
  return cell;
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
  // Like "1e400".
  return checkNumber(number);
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
  /** The range from the same top left cell, with another size. */
  resize: (rows: number, cols: number) => RangeArg;
  /** The rows of the range that are in the data. Those after are empty. */
  usedRows: number;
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
  // An error as the criteria is the result, not a criteria that matches
  // nothing, so SUMIF does not give a total of 0.
  if (criteria instanceof FormulaError) {
    throw criteria;
  }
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
  // The summed range is as big as the criteria range, like in Excel.
  const summed = (args[2] === undefined ? range : rangeArg(args[2])).resize(
    range.rows,
    range.cols,
  );
  const values: number[] = [];
  // Only cells with a number or an error can count, and they are all in
  // the data. So this is fast also for A1:A1000000 and criteria that match
  // empty cells.
  summed.forEachCell((value, r, c) => {
    if (
      (typeof value === 'number' || value instanceof FormulaError) &&
      test(range.get(r, c))
    ) {
      if (value instanceof FormulaError) {
        throw value;
      }
      values.push(value);
    }
  });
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

/** The value that wins `better` against all others, or 0 for none. */
function extreme(values: number[], better: (a: number, b: number) => boolean) {
  let result = values.length === 0 ? 0 : values[0];
  for (const value of values) {
    if (better(value, result)) {
      result = value;
    }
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
      // A cell with an error gives the error as a value, not by throwing.
      const value = scalar(args[0]());
      if (!(value instanceof FormulaError)) {
        return value;
      }
    } catch {
      // The fallback below.
    }
    return scalar(args[1]());
  },
};

const functions: Record<string, FormulaFunction> = {
  SUM: (args) => sum(numbers(args)),
  AVERAGE: (args) => average(numbers(args)),
  // A loop, since Math.min(...values) fails with 150 000 values.
  MIN: (args) => extreme(numbers(args), (a, b) => a < b),
  MAX: (args) => extreme(numbers(args), (a, b) => a > b),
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
    // Only exact matches. Sorted lookups are left out. Rows after the data
    // are empty, and an empty key never matches.
    for (let r = 0; r < table.usedRows; r++) {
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

// Bigger rows would not fit in a number key.
const MAX_ROW = 2 ** 37;
// Above these, an update starts with an empty cache, since finding what
// to keep would be slower than computing again.
const MAX_CHANGED_CELLS = 50_000;
const MAX_INVALIDATION_WORK = 5_000_000;

const isEmptyCell = (cell: SpreadsheetCell) => cell == null || cell === '';

/**
 * Which formulas read which cells. Shared by an engine and the engines made
 * from it. Computing a formula adds its links. When an engine is committed,
 * the links of the formulas it found out of date are removed, so the index
 * holds the formulas of the current sheet. Extra links are never wrong:
 * they only make an update compute a cell again.
 */
class Readers {
  /**
   * Formulas that read one cell, by the key of that cell. Sets, so removing
   * one formula from a cell that 100 000 formulas read is fast.
   */
  cells = new Map<number, Set<number>>();
  /** The areas of more cells each formula reads. */
  areas = new Map<number, Area[]>();
  /** How many areas there are in `areas`. */
  areaCount = 0;
  // The cells each formula reads, to remove its links.
  private cellsOf = new Map<number, number[]>();
  private areaIds = new Map<number, Set<string>>();

  add(reader: number, readArea: Area[]) {
    for (const area of readArea) {
      if (area.r1 === area.r2 && area.c1 === area.c2) {
        const cellKey = key(area.r1, area.c1);
        const readers = this.cells.get(cellKey);
        if (readers) {
          readers.add(reader);
        } else {
          this.cells.set(cellKey, new Set([reader]));
        }
        // A cell can be in the list twice. Removing it twice is fine.
        const cellKeys = this.cellsOf.get(reader);
        if (cellKeys) {
          cellKeys.push(cellKey);
        } else {
          this.cellsOf.set(reader, [cellKey]);
        }
        continue;
      }
      const id = `${area.r1}:${area.c1}:${area.r2}:${area.c2}`;
      const ids = this.areaIds.get(reader) ?? new Set<string>();
      if (ids.has(id)) {
        continue;
      }
      ids.add(id);
      this.areaIds.set(reader, ids);
      const list = this.areas.get(reader);
      if (list) {
        list.push(area);
      } else {
        this.areas.set(reader, [area]);
      }
      this.areaCount++;
    }
  }

  remove(reader: number) {
    for (const cellKey of this.cellsOf.get(reader) ?? []) {
      const readers = this.cells.get(cellKey);
      readers?.delete(reader);
      if (readers?.size === 0) {
        this.cells.delete(cellKey);
      }
    }
    this.cellsOf.delete(reader);
    this.areaCount -= this.areas.get(reader)?.length ?? 0;
    this.areas.delete(reader);
    this.areaIds.delete(reader);
  }
}

// Engines made from engines read through to the one before. When a
// committed engine is this deep, the small caches of the chain are merged.
const MAX_CHAIN = 16;

class Engine implements SpreadsheetEngine {
  private data: SpreadsheetData;
  private cache = new Map<number, SpreadsheetValue>();
  // Each value is numbered when it is stored. An engine made from this one
  // only reads values with a number up to `writes` when it was made. Values
  // this one stores later are for the old data.
  private writeOf = new Map<number, number>();
  private order: number[] = [];
  private writes = 0;
  private readers = new Readers();
  // The engine this one was made from, the cells whose values there are out
  // of date, and how many values it had then.
  private previous: Engine | null = null;
  private invalid: Set<number> | null = null;
  private previousWrites = 0;
  private chain = 0;
  // The links of formulas computed before the commit. Only an engine made
  // from another one needs them.
  private newLinks: Map<number, Area[]> | null = null;

  /** How numbers are read and shown. */
  readonly style: NumberStyle;

  constructor(data: SpreadsheetData, style: NumberStyle, previous?: Engine) {
    this.data = data;
    this.style = style;
    if (previous) {
      this.keepFrom(previous);
    }
  }

  private lookup(
    cellKey: number,
    limit = Infinity,
  ): SpreadsheetValue | undefined {
    const own = this.cache.get(cellKey);
    if (own !== undefined) {
      // Values from a merge have no number. They are older than any engine
      // made from this one.
      return (this.writeOf.get(cellKey) ?? 0) <= limit ? own : undefined;
    }
    if (!this.previous || this.invalid!.has(cellKey)) {
      return undefined;
    }
    return this.previous.lookup(cellKey, this.previousWrites);
  }

  private store(cellKey: number, value: SpreadsheetValue) {
    this.cache.set(cellKey, value);
    this.writeOf.set(cellKey, ++this.writes);
    this.order.push(cellKey);
  }

  // Finds the values of `previous` that the changes in the data can not
  // touch, and reads them from there. Editing one cell of a sheet with a
  // long chain of formulas then only computes what reads that cell.
  // `previous` is not changed, so it still works if this engine is thrown
  // away, like after a render that React does not commit.
  private keepFrom(previous: Engine) {
    const changed = changedKeys(previous.data, this.data);
    if (!changed) {
      return;
    }
    const readers = previous.readers;
    const invalid = new Set(changed);
    const work = [...changed];
    let budget = MAX_INVALIDATION_WORK;
    const mark = (reader: number) => {
      if (!invalid.has(reader)) {
        invalid.add(reader);
        work.push(reader);
      }
    };
    while (work.length > 0) {
      budget -= readers.areaCount + 1;
      if (budget < 0) {
        return;
      }
      const cellKey = work.pop()!;
      const row = Math.floor(cellKey / COLUMNS_PER_KEY);
      const col = cellKey % COLUMNS_PER_KEY;
      readers.cells.get(cellKey)?.forEach(mark);
      for (const [reader, areas] of readers.areas) {
        for (const area of areas) {
          if (
            row >= area.r1 &&
            row <= area.r2 &&
            col >= area.c1 &&
            col <= area.c2
          ) {
            mark(reader);
          }
        }
      }
    }
    this.readers = readers;
    this.newLinks = new Map();
    this.previous = previous;
    this.invalid = invalid;
    this.previousWrites = previous.writes;
    this.chain = previous.chain + 1;
  }

  /**
   * Called once the engine is in use, after React committed it. Removes
   * the links of formulas that are out of date, and merges a long chain.
   * Doing this in render would change engines that are still in use when
   * React throws the render away.
   */
  commit() {
    const links = this.newLinks;
    if (!links) {
      return;
    }
    this.newLinks = null;
    for (const cellKey of this.invalid!) {
      this.readers.remove(cellKey);
      const areas = links.get(cellKey);
      if (areas) {
        this.readers.add(cellKey, areas);
      }
    }
    if (this.chain >= MAX_CHAIN) {
      this.mergeChain();
    }
  }

  // Merges the chain into the cache of the first engine, oldest first, and
  // takes that over. This costs as much as the changes along the chain, not
  // the whole cache. The older engines start over with an empty cache, so
  // they still give right values for their data.
  private mergeChain() {
    const chain: Engine[] = [this];
    for (let engine = this.previous; engine; engine = engine.previous) {
      chain.push(engine);
    }
    const merged = chain[chain.length - 1].cache;
    // Values an older engine stored after the next one was made are for
    // its own data. They are the last ones in its `order`.
    const dropLate = (engine: Engine, limit: number) => {
      for (const cellKey of engine.order.slice(limit)) {
        merged.delete(cellKey);
      }
    };
    dropLate(chain[chain.length - 1], chain[chain.length - 2].previousWrites);
    for (let i = chain.length - 2; i >= 0; i--) {
      const engine = chain[i];
      for (const cellKey of engine.invalid!) {
        merged.delete(cellKey);
      }
      const limit = i === 0 ? Infinity : chain[i - 1].previousWrites;
      engine.order.slice(0, limit).forEach((cellKey) => {
        merged.set(cellKey, engine.cache.get(cellKey)!);
      });
    }
    for (const engine of chain.slice(1)) {
      engine.reset();
    }
    this.cache = merged;
    this.writeOf = new Map();
    this.order = [];
    this.writes = 0;
    this.previous = null;
    this.invalid = null;
    this.chain = 0;
  }

  private reset() {
    this.cache = new Map();
    this.writeOf = new Map();
    this.order = [];
    this.writes = 0;
    this.readers = new Readers();
    this.previous = null;
    this.invalid = null;
    this.chain = 0;
  }

  private raw(row: number, col: number): SpreadsheetCell {
    return this.data[row]?.[col];
  }

  getText(row: number, col: number) {
    return formatSpreadsheetValue(this.getValue(row, col), this.style);
  }

  getValue(rowOrAddress: number | string, maybeCol?: number) {
    const outer = currentStyle;
    currentStyle = this.style;
    try {
      return this.valueAt(rowOrAddress, maybeCol);
    } finally {
      currentStyle = outer;
    }
  }

  private valueAt(rowOrAddress: number | string, maybeCol?: number) {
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
    // Other numbers would share a key with another cell.
    if (
      !Number.isInteger(row) ||
      !Number.isInteger(col) ||
      row < 0 ||
      col < 0 ||
      row >= MAX_ROW ||
      col >= COLUMNS_PER_KEY
    ) {
      return errors.ref;
    }
    const cellKey = key(row, col);
    const cached = this.lookup(cellKey);
    if (cached !== undefined) {
      return cached;
    }
    const raw = this.raw(row, col);
    if (!isFormula(raw)) {
      const value = literalValue(raw);
      this.store(cellKey, value);
      return value;
    }
    return this.computeFormulas(cellKey);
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
      const lastCol = Math.min(dep.c2, cells.length - 1, COLUMNS_PER_KEY - 1);
      for (let c = dep.c1; c <= lastCol; c++) {
        if (isFormula(cells[c])) {
          fn(key(r, c));
        }
      }
    }
  }

  // Computes a formula and the formulas it reads, deepest first. It finds
  // groups of cells that read each other (Tarjan's algorithm), so every
  // cell in a cycle is #CYCLE!, whichever cell is read first. Uses its own
  // stack instead of recursion, so a chain of 100 000 cells works.
  private done: Map<number, SpreadsheetValue> | null = null;

  private computeFormulas(startKey: number): SpreadsheetValue {
    // The values computed here. Kept apart from the cache, since a frozen
    // engine keeps none.
    const done = new Map<number, SpreadsheetValue>();
    this.done = done;
    const index = new Map<number, number>();
    const low = new Map<number, number>();
    const parsedOf = new Map<number, ParsedFormula>();
    const group: number[] = [];
    const readsItself = new Set<number>();
    const frames: Array<{ cellKey: number; deps: number[]; next: number }> = [];

    const open = (cellKey: number) => {
      const row = Math.floor(cellKey / COLUMNS_PER_KEY);
      const col = cellKey % COLUMNS_PER_KEY;
      const parsed = parseCached(
        (this.raw(row, col) as string).slice(1),
        row,
        col,
      );
      const areas = parsed.deps.map((dep) => resolve(dep, row, col));
      const deps: number[] = [];
      for (const area of areas) {
        this.forEachFormula(area, (depKey) => deps.push(depKey));
      }
      parsedOf.set(cellKey, parsed);
      this.readers.add(cellKey, areas);
      this.newLinks?.set(cellKey, areas);
      index.set(cellKey, index.size);
      low.set(cellKey, index.size - 1);
      group.push(cellKey);
      frames.push({ cellKey, deps, next: 0 });
    };

    open(startKey);
    while (frames.length > 0) {
      const frame = frames[frames.length - 1];
      if (frame.next < frame.deps.length) {
        const depKey = frame.deps[frame.next++];
        if (depKey === frame.cellKey) {
          readsItself.add(depKey);
        } else if (done.has(depKey) || this.lookup(depKey) !== undefined) {
          // Done before.
        } else if (!index.has(depKey)) {
          open(depKey);
        } else {
          // Seen and not done, so it is in the open group: a cycle.
          low.set(
            frame.cellKey,
            Math.min(low.get(frame.cellKey)!, index.get(depKey)!),
          );
        }
        continue;
      }
      frames.pop();
      const parent = frames[frames.length - 1];
      if (parent) {
        low.set(
          parent.cellKey,
          Math.min(low.get(parent.cellKey)!, low.get(frame.cellKey)!),
        );
      }
      if (low.get(frame.cellKey) !== index.get(frame.cellKey)) {
        continue;
      }
      // The cells from here up the stack read each other. Everything they
      // read outside the group is done.
      const members: number[] = [];
      let member: number;
      do {
        member = group.pop()!;
        members.push(member);
      } while (member !== frame.cellKey);
      const cycle = members.length > 1 || readsItself.has(frame.cellKey);
      for (const cellKey of members) {
        const value = cycle
          ? errors.cycle
          : this.evaluateFormula(
              parsedOf.get(cellKey)!,
              Math.floor(cellKey / COLUMNS_PER_KEY),
              cellKey % COLUMNS_PER_KEY,
            );
        done.set(cellKey, value);
        this.store(cellKey, value);
      }
    }
    this.done = null;
    return done.get(startKey)!;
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
    const cellKey = key(row, col);
    return (
      this.done!.get(cellKey) ??
      this.lookup(cellKey) ??
      literalValue(this.raw(row, col))
    );
  }

  private range(r1: number, c1: number, r2: number, c2: number): RangeArg {
    return {
      kind: 'range',
      rows: r2 - r1 + 1,
      cols: c2 - c1 + 1,
      get: (r, c) => this.read(r1 + r, c1 + c),
      resize: (rows, cols) => this.range(r1, c1, r1 + rows - 1, c1 + cols - 1),
      usedRows: Math.max(0, Math.min(r2, this.data.length - 1) - r1 + 1),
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
        const result = fn(
          node.args.map((arg) =>
            arg.t === 'ref'
              ? this.evaluate({ t: 'range', from: arg.ref, to: arg.ref })
              : this.evaluate(arg),
          ),
        );
        // Like POWER(10, 400).
        return typeof result === 'number' ? checkNumber(result) : result;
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

export interface SpreadsheetEngineOptions {
  /**
   * The language of numbers in cells, like `nb`. In Norwegian, `1,5` and
   * `1 234,5` are numbers, and numbers show with a comma. Formulas always
   * use `.`. Without it, numbers are written like in English.
   */
  locale?: string;
}

/**
 * Computes the values of spreadsheet data. Values are computed when they are
 * read, and kept. Make a new engine when the data changes.
 */
export function createSpreadsheetEngine(
  data: SpreadsheetData,
  { locale }: SpreadsheetEngineOptions = {},
): SpreadsheetEngine {
  return new Engine(data, numberStyleFor(locale));
}

/**
 * An engine for new data that keeps the values of `previous` that the
 * changes can not touch. Making it does not change `previous`, so a render
 * that React throws away does no harm. Call `commitSpreadsheetEngine` once
 * the new engine is in use. That does change older engines: it updates the
 * links they share, and when the chain is long, it empties their caches.
 * Only build on the engine that is in use. For the component, so each edit
 * only computes what reads the edited cells.
 */
export function updateSpreadsheetEngine(
  previous: SpreadsheetEngine,
  data: SpreadsheetData,
): SpreadsheetEngine {
  return new Engine(data, (previous as Engine).style, previous as Engine);
}

/**
 * Tells an engine from `updateSpreadsheetEngine` that it is in use, so it
 * can clean up the engines before it. Call it once the engine is rendered,
 * not during render.
 */
export function commitSpreadsheetEngine(engine: SpreadsheetEngine) {
  (engine as Engine).commit();
}

/** How many cell and area links the engine holds. For tests. */
export function dependencyCount(engine: SpreadsheetEngine) {
  const { readers } = engine as unknown as { readers: Readers };
  let count = readers.areaCount;
  for (const set of readers.cells.values()) {
    count += set.size;
  }
  return count;
}

// The keys of the cells that differ. Rows that are the same array are
// skipped, so this is fast when only a few rows were copied. Null when
// there are too many to be worth it.
function changedKeys(
  before: SpreadsheetData,
  after: SpreadsheetData,
): number[] | null {
  const keys: number[] = [];
  const rows = Math.max(before.length, after.length);
  for (let row = 0; row < rows; row++) {
    const a = before[row];
    const b = after[row];
    if (a === b) {
      continue;
    }
    const cols = Math.min(
      COLUMNS_PER_KEY,
      Math.max(a?.length ?? 0, b?.length ?? 0),
    );
    for (let col = 0; col < cols; col++) {
      const x = a?.[col];
      const y = b?.[col];
      if (x !== y && !(isEmptyCell(x) && isEmptyCell(y))) {
        keys.push(key(row, col));
        if (keys.length > MAX_CHANGED_CELLS) {
          return null;
        }
      }
    }
  }
  return keys;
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
