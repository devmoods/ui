import { formatNumber } from './format/number';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import { Sparkline } from './Sparkline';

export const category = 'layout';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A trend over time. Hover, touch or use the arrow keys to see each value. */
export function Line() {
  const data = [212, 215, 213, 219, 224, 221, 226, 230, 228, 234, 238, 236];
  return (
    <div style={{ maxWidth: 240 }}>
      <Sparkline
        data={data}
        labels={data.map((_, i) => `Week ${i + 1}`)}
        formatValue={(value) => `kr ${formatNumber(value)}`}
        aria-label="Share price, last 12 weeks"
      />
    </div>
  );
}

/** Amounts per day. The last bar, or the one you point at, is highlighted. */
export function Bars() {
  return (
    <div style={{ maxWidth: 240 }}>
      <Sparkline
        variant="bar"
        height={56}
        data={[3, 5, 2, 6, 4, 7, 5]}
        labels={DAYS}
        formatValue={(value) => `${value} feeds`}
        aria-label="Feeds per day, last week"
      />
    </div>
  );
}

/**
 * Missing values. A value that is not a number, like `NaN` for a day with no
 * data, is left out. The line joins the points around it, the bar is empty,
 * and the value reads "No value".
 */
export function MissingValues() {
  const data = [NaN, 3, 5, NaN, 6, 4, NaN];
  return (
    <Stack spacing="l" style={{ maxWidth: 240 }}>
      <Sparkline
        data={data}
        labels={DAYS}
        aria-label="Steps per day in thousands, last week"
      />
      <Sparkline
        variant="bar"
        data={data}
        labels={DAYS}
        aria-label="Steps per day in thousands, last week"
      />
    </Stack>
  );
}

/** In a list, next to the latest value. */
export function InAList() {
  const stocks = [
    { name: 'Equinor', price: 284.1, data: [270, 275, 272, 280, 279, 284] },
    { name: 'DNB', price: 211.4, data: [220, 218, 215, 214, 212, 211] },
    { name: 'Telenor', price: 128.9, data: [125, 127, 126, 128, 129, 129] },
  ];

  return (
    <ListGroup style={{ maxWidth: 420 }}>
      {stocks.map((stock) => (
        <ListGroupItem
          key={stock.name}
          title={stock.name}
          end={
            <Stack horizontal alignItems="center" spacing="m">
              <Sparkline
                data={stock.data}
                height={28}
                style={{ width: 80 }}
                formatValue={(value) => formatNumber(value)}
                aria-label={`${stock.name}, last 6 days`}
              />
              <Money value={stock.price} />
            </Stack>
          }
        />
      ))}
    </ListGroup>
  );
}
