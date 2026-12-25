import {
  Alert,
  Button,
  CircularProgress,
  EmptyState,
  ListGroup,
  ListGroupItem,
  Loader,
  Money,
  useQuery,
} from '../../../index';

export interface Order {
  id: number;
  customer: string;
  total: number;
}

export function Orders({
  shopId,
  getOrders,
}: {
  shopId: string;
  getOrders: (shopId: string, signal?: AbortSignal) => Promise<Order[]>;
}) {
  const orders = useQuery((signal) => getOrders(shopId, signal), [shopId]);

  if (orders.error) {
    return (
      <Alert intent="error" title="Could not load the orders">
        <Button onClick={() => orders.refetch()}>Try again</Button>
      </Alert>
    );
  }

  if (orders.data == null) {
    return (
      <Loader delay={300}>
        <CircularProgress />
      </Loader>
    );
  }

  if (orders.data.length === 0) {
    return (
      <EmptyState
        size="s"
        titleAs="h3"
        title="No orders yet"
        description="New orders show up here."
      />
    );
  }

  return (
    <ListGroup aria-label="Orders">
      {orders.data.map((order) => (
        <ListGroupItem
          key={order.id}
          title={order.customer}
          description={`Order ${order.id}`}
          end={<Money value={order.total} currency="EUR" />}
        />
      ))}
    </ListGroup>
  );
}
