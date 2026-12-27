import { useEffect, useState } from 'react';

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

/** Call this on logout, after the pages that show products have closed. */
export function clearProducts() {
  lastProducts.clear();
}

function useProduct(id: string, getProduct: GetProduct) {
  const { data, ...query } = useQuery(
    (signal) => getProduct(id, signal),
    [id],
    // Never save the answer for one product under another id.
    { keepData: false },
  );

  useEffect(() => {
    if (data != null) {
      lastProducts.set(id, data);
    }
  }, [id, data]);

  return { ...query, data: data ?? lastProducts.get(id) ?? null };
}

interface ProductPageProps {
  id: string;
  getProduct: GetProduct;
}

export function ProductPage({ id, getProduct }: ProductPageProps) {
  // The `key` starts again for each product, so nothing is left from before.
  return <ProductDetails key={id} id={id} getProduct={getProduct} />;
}

function ProductDetails({ id, getProduct }: ProductPageProps) {
  const product = useProduct(id, getProduct);

  // `error` goes away while a new try runs. Keep the message until the answer
  // is here, so the button keeps focus.
  const [failedBefore, setFailedBefore] = useState(false);
  const hasFailed = product.error != null || (product.loading && failedBefore);
  if (failedBefore !== hasFailed) {
    setFailedBefore(hasFailed);
  }

  return (
    <Stack spacing="m">
      {hasFailed && (
        <Alert intent="error" title="Could not load the product">
          <Button isPending={product.loading} onClick={() => product.refetch()}>
            Try again
          </Button>
        </Alert>
      )}
      {product.data && (
        <Card
          title={product.data.name}
          description={`${product.data.stock} in stock`}
        />
      )}
      {product.loading && !product.data && !hasFailed && (
        <Loader delay={300}>
          <CircularProgress />
        </Loader>
      )}
    </Stack>
  );
}
