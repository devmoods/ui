import { useState } from 'react';
import { LuCamera, LuHeadphones, LuPencil, LuWatch } from 'react-icons/lu';

import {
  Button,
  LinkOverlay,
  ListGroup,
  ListGroupItem,
  Modal,
  Money,
  NumberInput,
  Panel,
  SearchInput,
  Stack,
  Text,
  useFormat,
  useInputState,
  useLocale,
  useModal,
  useToast,
} from '../index';

const dollars = { currency: 'USD', fractionDigits: 0 };
const maxPrice = 99_999;

const catalog = [
  { name: 'Film camera', price: 149, icon: LuCamera, color: 'info' },
  { name: 'Headphones', price: 89, icon: LuHeadphones, color: 'success' },
  { name: 'Field watch', price: 120, icon: LuWatch, color: 'warning' },
];

export function Shop() {
  const [products, setProducts] = useState(catalog);
  const editor = useModal();
  const [editing, setEditing] = useState<(typeof catalog)[number] | null>(null);
  // Start each edit with a fresh field, free of the last draft's validation error.
  const [editVisit, setEditVisit] = useState(0);
  const [draft, setDraft] = useState('');
  const locale = useLocale() ?? 'en-US';
  const { formatCurrency } = useFormat();
  const priceHint = `Enter a whole amount from ${formatCurrency(0, dollars)} to ${formatCurrency(maxPrice, dollars)}.`;
  const search = useInputState('');
  const toast = useToast();
  const query = search.value.trim().toLowerCase();
  const matches = products.filter((product) =>
    product.name.toLowerCase().includes(query),
  );

  return (
    <Panel elevation="1" padding={['m', 'l', 'l']}>
      <Stack spacing="m" marginBottom="s">
        <Text as="h2" variant="title2" weight="bold">
          Products
        </Text>
        <SearchInput
          {...search}
          aria-label="Search products"
          placeholder="Search products"
        />
      </Stack>
      <Text role="status">
        {matches.length === 0 && 'No products match your search.'}
      </Text>
      <ListGroup flush aria-label="Products">
        {matches.map((product) => (
          <ListGroupItem
            key={product.name}
            start={
              <product.icon
                aria-hidden
                size={40}
                style={{
                  padding: 'var(--spacing-s)',
                  borderRadius: 'var(--border-radius-s)',
                  color: `var(--colors-${product.color}-text)`,
                  background: `color-mix(in srgb, var(--colors-${product.color}) 14%, var(--colors-surface))`,
                }}
              />
            }
            title={
              <LinkOverlay
                as="button"
                aria-label={`Edit ${product.name}`}
                onClick={() => {
                  setEditing(product);
                  setEditVisit((visit) => visit + 1);
                  setDraft(String(product.price));
                  editor.open();
                }}
              >
                {product.name}
              </LinkOverlay>
            }
            end={
              <>
                <Money value={product.price} {...dollars} />
                <LuPencil aria-hidden className="dmk-text-muted" />
              </>
            }
          />
        ))}
      </ListGroup>
      <Modal
        title={editing && `Edit ${editing.name}`}
        isOpen={editor.isOpen}
        onDismiss={editor.dismiss}
        sheet={[true, false, false]}
      >
        {editing && (
          <Stack
            as="form"
            spacing="l"
            onSubmit={(event) => {
              event.preventDefault();
              const price = Number(draft);
              setProducts(
                products.map((p) => (p === editing ? { ...p, price } : p)),
              );
              editor.dismiss();
              toast({
                title: `${editing.name} price updated`,
                intent: 'success',
              });
            }}
          >
            <NumberInput
              key={editVisit}
              label="Price (USD)"
              name="price"
              locale={locale}
              inputMode="numeric"
              required
              hint={priceHint}
              value={draft}
              onChange={({ currentTarget, field }) => {
                const { value } = currentTarget;
                const price = Number(value);
                const valid =
                  value !== '' &&
                  Number.isInteger(price) &&
                  price >= 0 &&
                  price <= maxPrice;
                field.setCustomValidity(field.value && !valid ? priceHint : '');
                setDraft(value);
              }}
            />
            <Stack horizontal justifyContent="flex-end" spacing="s">
              <Button variant="text" onClick={editor.dismiss}>
                Cancel
              </Button>
              <Button type="submit">Save price</Button>
            </Stack>
          </Stack>
        )}
      </Modal>
    </Panel>
  );
}
