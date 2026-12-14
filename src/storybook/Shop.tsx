import { useRef, useState } from 'react';
import { LuCamera, LuHeadphones, LuPencil, LuWatch } from 'react-icons/lu';

import { formatCurrency } from '../format';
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
  useInputState,
  useLocale,
  useModal,
  useToast,
} from '../index';

const maxPrice = 99_999;

const catalog = [
  { name: 'Film camera', price: 149, icon: LuCamera, color: 'info' },
  { name: 'Headphones', price: 89, icon: LuHeadphones, color: 'success' },
  { name: 'Field watch', price: 120, icon: LuWatch, color: 'warning' },
];

export function Shop() {
  const [products, setProducts] = useState(catalog);
  const editor = useModal();
  const priceRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<(typeof catalog)[number] | null>(null);
  const [draft, setDraft] = useState('');
  const locale = useLocale() ?? 'en-US';
  const dollars = { currency: 'USD', fractionDigits: 0, locale };
  const priceHint = `Enter a whole amount from ${formatCurrency(0, dollars)} to ${formatCurrency(maxPrice, dollars)}.`;
  const price = Number(draft);
  const validPrice =
    draft !== '' && Number.isInteger(price) && price >= 0 && price <= maxPrice;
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
        initialFocusRef={priceRef}
        sheet={[true, false, false]}
      >
        {editing && (
          <Stack
            as="form"
            spacing="l"
            onSubmit={(event) => {
              event.preventDefault();
              setProducts(
                products.map((p) => (p === editing ? { ...p, price } : p)),
              );
              editor.dismiss();
              toast({
                title: `${editing.name} price updated`,
                description: null,
                intent: 'success',
              });
            }}
          >
            <NumberInput
              label="Price"
              aria-label={`Price (${dollars.currency})`}
              endAdornment={<span aria-hidden>{dollars.currency}</span>}
              name="price"
              locale={locale}
              inputMode="numeric"
              required
              hint={priceHint}
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              // Keep the ref inline so edits and locale changes refresh validity.
              ref={(field) => {
                priceRef.current = field;
                field?.setCustomValidity(validPrice ? '' : priceHint);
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
