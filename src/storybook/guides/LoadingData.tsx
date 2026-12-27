import { useState } from 'react';
import { Link } from 'react-router';

import { Orders, type Order } from './examples/Orders';
import ordersSource from './examples/Orders.tsx?raw';
import { ProductPage } from './examples/ProductPage';
import productPageSource from './examples/ProductPage.tsx?raw';
import { wait } from './fakeServer';
import { ComponentLink, Example, Points, Prose, Section } from './Guide';

import { SegmentedControl } from '../../SegmentedControl';

const orders: Order[] = [
  { id: 1042, customer: 'Kari Nordmann', total: 249 },
  { id: 1041, customer: 'Ola Nordmann', total: 89.5 },
  { id: 1040, customer: 'Ingrid Moe', total: 1200 },
];

type Answer = 'orders' | 'empty' | 'error';

async function getOrders(answer: string) {
  await wait(1200);
  if (answer === 'error') {
    throw new Error('The server is down');
  }
  return answer === 'empty' ? [] : orders;
}

function OrdersDemo() {
  const [answer, setAnswer] = useState<Answer>('orders');

  return (
    <>
      <SegmentedControl
        aria-label="Answer from the server"
        value={answer}
        onChange={setAnswer}
        options={[
          { value: 'orders', label: 'Orders' },
          { value: 'empty', label: 'Empty' },
          { value: 'error', label: 'Error' },
        ]}
      />
      <Example file="Orders.tsx" source={ordersSource}>
        {/* A new instance, so it starts without the orders from before. */}
        <Orders key={answer} shopId={answer} getOrders={getOrders} />
      </Example>
    </>
  );
}

const productNames = { cup: 'Coffee cup', lamp: 'Desk lamp' };

type ProductId = keyof typeof productNames;

let stock = 240;

// One is sold between each answer, so the new answer can be seen.
async function getProduct(id: string) {
  await wait(1200);
  stock--;
  return { id, name: productNames[id as ProductId], stock };
}

function ProductDemo() {
  const [id, setId] = useState<ProductId>('cup');

  return (
    <>
      <SegmentedControl
        aria-label="Product"
        value={id}
        onChange={setId}
        options={[
          { value: 'cup', label: productNames.cup },
          { value: 'lamp', label: productNames.lamp },
        ]}
      />
      <Example file="ProductPage.tsx" source={productPageSource}>
        <ProductPage id={id} getProduct={getProduct} />
      </Example>
    </>
  );
}

export function Content() {
  return (
    <>
      <Section title="Show all four states">
        <Prose>
          A list from an API can be loading, empty, wrong or full. Choose what
          the server answers and see each one. <code>getOrders</code> is your
          own function, often a <code>fetch</code>.
        </Prose>
        <OrdersDemo />
      </Section>

      <Section title="How useQuery works">
        <Points>
          <li>
            It loads again when a value in the list changes, here{' '}
            <code>shopId</code>. Call <code>refetch</code> to load again
            yourself.
          </li>
          <li>
            By default it keeps the last data while new data loads, so the page
            does not jump. A new download replaces the old one even when both
            files have the same size.
          </li>
          <li>
            Pass <code>{'{ keepData: false }'}</code> as the last argument when
            the value picks another record, like a customer. Then the old
            customer never shows under the new name. <code>data</code> is{' '}
            <code>null</code> while the last data came from another value.
          </li>
          <li>
            The example above keeps the default. When the shop can change, also
            give it <code>{'key={shopId}'}</code>. Then each shop starts empty.
            This page does the same.
          </li>
          <li>
            Check <code>error</code> before <code>data</code>. When a request
            fails, <code>data</code> can still hold what loaded before.
          </li>
          <li>
            <ComponentLink name="LoadError" /> is a ready message with a
            &quot;Try again&quot; button. Show it on <code>lastError</code>,
            which stays while <code>refetch</code> runs, and not on{' '}
            <code>error</code>. Then the button keeps its place and focus.
          </li>
          <li>
            Pass <code>signal</code> to <code>fetch</code>, and old requests are
            stopped.
          </li>
          <li>Only fetch and return in it. Do not set state.</li>
          <li>
            Pass <code>{'{ refetchInterval: 30_000 }'}</code> as the last
            argument for a page the user leaves open. It loads again 30 seconds
            after each answer, pauses while the page is hidden, and does not set{' '}
            <code>loading</code>. Show an <code>error</code> next to the data
            then, so one failed request does not hide the list.
          </li>
        </Points>
      </Section>

      <Section title="Show the last answer when a page opens again">
        <Prose>
          <code>useQuery</code> forgets its data when the page closes. To show
          something at once the next time, keep the last answers in a{' '}
          <code>Map</code>. Open both products, and then the first one again.
          The old number shows at once, and the new one comes after.
        </Prose>
        <ProductDemo />
        <Points>
          <li>
            Empty the <code>Map</code> when the user logs out, or the next user
            can see the data. Do it after the pages that use it have closed, as
            an open page can still save an answer.
          </li>
          <li>
            Delete an answer when you change it on another page, or the old one
            shows for a moment.
          </li>
          <li>
            Give the component a <code>key</code> with the id, as{' '}
            <code>ProductPage</code> does. Without it, a deleted answer can be
            saved again when the user goes back to it.
          </li>
          <li>
            Use <a href="https://tanstack.com/query/latest">TanStack Query</a>{' '}
            instead when components share requests, when a change must show in
            many places, or when there are too many answers to keep them all.
          </li>
        </Points>
      </Section>

      <Section title="Change data">
        <Prose>
          Use <code>useMutation</code> to save or delete. It gives{' '}
          <code>mutate</code>, <code>isPending</code> and <code>error</code>.
          The form in <Link to="/guides/forms">Building forms</Link> uses it.
          Call <code>refetch</code> on the query after, so the list is right.
        </Prose>
      </Section>

      <Section title="Long lists">
        <Points>
          <li>
            <ComponentLink name="Table" /> can sort, filter and select rows.
          </li>
          <li>
            <ComponentLink name="PaginationControls" /> splits a list into
            pages.
          </li>
          <li>
            <ComponentLink name="PullToRefresh" /> loads again when the user
            pulls down on a phone.
          </li>
        </Points>
      </Section>
    </>
  );
}
