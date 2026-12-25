import {
  DatePicker,
  Money,
  PaginationControls,
  RelativeTime,
  Stack,
  Text,
  usePaginationControls,
} from '../../../index';

const placed = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);

export function Delivery() {
  const pagination = usePaginationControls(1250);

  return (
    <Stack spacing="m">
      <Text>
        <Money value={12499.5} currency="EUR" />, <RelativeTime date={placed} />
      </Text>
      <DatePicker label="Delivery" defaultValue={new Date(2027, 4, 17)} />
      <PaginationControls {...pagination.props} />
    </Stack>
  );
}
