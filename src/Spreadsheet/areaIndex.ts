/** A rectangle of cells on the sheet, from row 0 and column 0. */
export interface Area {
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

interface Span {
  c1: number;
  c2: number;
  readers: number[];
}

// More than the last column an area can have.
const COLUMNS = 65536;

/**
 * Finds the formulas that read a cell through an area, without looking at
 * every area.
 *
 * An area is split into blocks of 1, 2, 4, 8… rows, where a block of 8
 * starts at a row that 8 divides. A million rows is at most 40 blocks, and
 * a row is in one block of each size. So a lookup only takes the blocks its
 * row is in. In a block, areas with the same columns are kept together, so
 * 10 000 formulas that read `C$1:C$500` count as one.
 */
export class AreaIndex {
  // For each block size, as a power of 2, the blocks by their number.
  private levels: Array<Map<number, Map<number, Span>>> = [];

  add(area: Area, reader: number) {
    let from = area.r1;
    let to = area.r2;

    for (let level = 0; from <= to; level++) {
      // A block that starts or ends in the middle of a block of the next
      // size is kept here. The rest goes on in blocks twice as big.
      if (from % 2 === 1) {
        this.addToBlock(level, from++, area, reader);
      }
      if (from <= to && to % 2 === 0) {
        this.addToBlock(level, to--, area, reader);
      }
      from = Math.floor(from / 2);
      to = Math.floor(to / 2);
    }
  }

  private addToBlock(level: number, block: number, area: Area, reader: number) {
    while (this.levels.length <= level) {
      this.levels.push(new Map());
    }
    const blocks = this.levels[level];
    let spans = blocks.get(block);
    if (!spans) {
      spans = new Map();
      blocks.set(block, spans);
    }

    const { c1, c2 } = area;
    const span = spans.get(c1 * COLUMNS + c2);
    if (span) {
      span.readers.push(reader);
    } else {
      spans.set(c1 * COLUMNS + c2, { c1, c2, readers: [reader] });
    }
  }

  /**
   * Calls `fn` with the formulas that read a cell, and takes them out of the
   * blocks it found them in, so many cells in one area do not give the same
   * formulas again and again. A formula can still come more than once.
   * Returns how much it looked at.
   */
  take(row: number, col: number, fn: (reader: number) => void) {
    let work = 0;
    let block = row;

    for (const blocks of this.levels) {
      const spans = blocks.get(block);
      if (spans) {
        for (const [id, { c1, c2, readers }] of spans) {
          work++;
          if (col >= c1 && col <= c2) {
            work += readers.length;
            readers.forEach(fn);
            spans.delete(id);
          }
        }
      }
      block = Math.floor(block / 2);
    }
    return work;
  }
}
