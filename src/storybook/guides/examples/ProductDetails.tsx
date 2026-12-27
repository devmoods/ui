import { useEffect } from 'react';

import {
  Alert,
  Button,
  Card,
  CircularProgress,
  Loader,
  Stack,
  useQuery,
} from '../../../index';

export interface Product {
  id: string;
  name: string;
  stock: number;
}

type GetProduct = (id: string, signal?: AbortSignal) => Promise<Product>;

// One Map for each kind of data, so two kinds never mix.
const lastProducts = new Map<string, Product>();

/** Call this when the user logs out. */
export function clearProducts() {
  lastProducts.clear();
}

function useProduct(id: string, getProduct: GetProduct) {
  const { data, ...query } = useQuery(
    (signal) => getProduct(id, signal),
    [id],
    // Without this, `data` can be another product for a moment.
    { keepData: false },
  );

  useEffect(() => {
    if (data != null) {
      lastProducts.set(id, data);
    }
  }, [id, data]);

  return { ...query, data: data ?? lastProducts.get(id) ?? null };
}

export function ProductDetails({
  id,
  getProduct,
}: {
  id: string;
  getProduct: GetProduct;
}) {
  const product = useProduct(id, getProduct);

  return (
    <Stack spacing="m">
      {product.error && (
        <Alert intent="error" title="Could not load the product">
          <Button onClick={() => product.refetch()}>Try again</Button>
        </Alert>
      )}
      {product.data && (
        <Card
          title={product.data.name}
          description={`${product.data.stock} in stock`}
        />
      )}
      {product.loading && !product.data && (
        <Loader delay={300}>
          <CircularProgress />
        </Loader>
      )}
    </Stack>
  );
}
