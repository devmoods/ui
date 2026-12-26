import { type Area, AreaIndex } from './areaIndex';

function take(index: AreaIndex, row: number, col: number) {
  const readers = new Set<number>();
  index.take(row, col, (reader) => readers.add(reader));
  return [...readers].sort((a, b) => a - b);
}

function makeIndex(areas: Area[]) {
  const index = new AreaIndex();
  areas.forEach((area, reader) => index.add(area, reader));
  return index;
}

describe('AreaIndex', () => {
  it('finds the same areas as a look through all of them', () => {
    // Every area in 9 rows and 2 columns.
    const areas: Area[] = [];

    for (let r1 = 0; r1 < 9; r1++) {
      for (let r2 = r1; r2 < 9; r2++) {
        areas.push({ r1, r2, c1: 0, c2: 0 });
        areas.push({ r1, r2, c1: 1, c2: 1 });
        areas.push({ r1, r2, c1: 0, c2: 1 });
      }
    }

    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 3; col++) {
        const expected = areas.flatMap(({ r1, r2, c1, c2 }, reader) =>
          row >= r1 && row <= r2 && col >= c1 && col <= c2 ? [reader] : [],
        );

        // A new index each time, since `take` removes what it finds.
        expect(take(makeIndex(areas), row, col)).toEqual(expected);
      }
    }
  });

  it('gives all formulas that a list of cells can reach', () => {
    const index = makeIndex([
      { r1: 0, r2: 9_999_998, c1: 0, c2: 0 },
      { r1: 5, r2: 5, c1: 0, c2: 3 },
      { r1: 6, r2: 7, c1: 0, c2: 0 },
    ]);

    expect(take(index, 9_999_999, 0)).toEqual([]);
    expect(take(index, 9_999_998, 0)).toEqual([0]);
    expect(take(index, 5, 3)).toEqual([1]);
    // The first area can come again, from another block.
    expect(take(index, 7, 0)).toContain(2);
  });

  it('looks once at formulas that read the same area', () => {
    const area = { r1: 0, r2: 1023, c1: 2, c2: 2 };
    const index = makeIndex(Array.from({ length: 1000 }, () => area));
    const ignore = () => {};

    // One look for the columns, also in a column the areas do not have.
    expect(index.take(3, 0, ignore)).toBe(1);
    expect(index.take(3, 2, ignore)).toBe(1001);
    expect(index.take(4, 2, ignore)).toBe(0);
  });
});
