import styles from './VisuallyHidden.stories.module.scss';

import { useId, useState } from 'react';
import {
  HiOutlineBell,
  HiOutlineHeart,
  HiOutlineMagnifyingGlass,
  HiOutlineShoppingBag,
  HiOutlineStar,
} from 'react-icons/hi2';

import { Button } from './Button';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Money } from './Money';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { VisuallyHidden } from './VisuallyHidden';

export function Playground() {
  const [show, setShow] = useState(false);

  const code = jsx(
    'Button',
    ['variant="text"'],
    '<HiOutlineBell aria-hidden />\n<VisuallyHidden as="span">Notifications</VisuallyHidden>',
  );

  return (
    <>
      <Intro>
        VisuallyHidden hides text on the screen but keeps it for screen readers.
        Use it when the meaning is clear from an icon or the layout, but not
        from the text alone. Use <code>as=&quot;span&quot;</code> inside
        buttons, links and other inline content.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <Switch
            checked={show}
            onChange={(e) => setShow(e.currentTarget.checked)}
          >
            Show what a screen reader reads
          </Switch>
        }
      >
        <Stack horizontal alignItems="center" spacing="s">
          <Button variant="text">
            <HiOutlineBell aria-hidden size={22} />
            {show ? (
              <span className="dmk-margin-left-xs">Notifications</span>
            ) : (
              <VisuallyHidden as="span">Notifications</VisuallyHidden>
            )}
          </Button>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/** Icon buttons in an app bar. The hidden text is the name of each button. The cart says how many items there are too. */
export function IconButtons() {
  return (
    <Stack horizontal spacing="xs" alignItems="center">
      <Button variant="text">
        <HiOutlineMagnifyingGlass aria-hidden size={22} />
        <VisuallyHidden as="span">Search</VisuallyHidden>
      </Button>
      <Button variant="text">
        <HiOutlineHeart aria-hidden size={22} />
        <VisuallyHidden as="span">Wish list</VisuallyHidden>
      </Button>
      <Button variant="text">
        <span className="dmk-text-with-icon">
          <HiOutlineShoppingBag aria-hidden size={22} />
          <span aria-hidden>3</span>
        </span>
        <VisuallyHidden as="span">Cart, 3 items</VisuallyHidden>
      </Button>
    </Stack>
  );
}

const REVIEWS = [
  { id: 1, product: 'Wool blanket, grey', stars: 5, price: 899 },
  { id: 2, product: 'Enamel mug, 4 pack', stars: 4, price: 349 },
  { id: 3, product: 'Coffee grinder', stars: 3, price: 1249 },
];

/** Star ratings. The stars are hidden from screen readers, and the hidden text says the same thing in words. */
export function Ratings() {
  return (
    <ListGroup style={{ maxWidth: 420 }}>
      {REVIEWS.map((review) => (
        <ListGroupItem
          key={review.id}
          title={review.product}
          description={
            <>
              <span aria-hidden className="dmk-text-with-icon">
                {Array.from({ length: 5 }, (_, index) => (
                  <HiOutlineStar
                    key={index}
                    style={{
                      fill: index < review.stars ? 'currentColor' : 'none',
                    }}
                  />
                ))}
              </span>
              <VisuallyHidden as="span">
                {review.stars} of 5 stars
              </VisuallyHidden>
            </>
          }
          end={<Money value={review.price} fractionDigits={0} />}
        />
      ))}
    </ListGroup>
  );
}

const FILTERS = ['In stock', 'Under 500 kr', 'Made in Norway'];

/** A heading only for screen readers. The layout shows that this is a filter bar, and screen reader users can jump to it by heading. */
export function HiddenHeading() {
  const headingId = useId();
  const [active, setActive] = useState<string[]>(['In stock']);

  return (
    <section aria-labelledby={headingId}>
      <VisuallyHidden as="h2" id={headingId}>
        Filters
      </VisuallyHidden>
      <Stack horizontal wrap spacing="s">
        {FILTERS.map((filter) => {
          const isActive = active.includes(filter);
          return (
            <Button
              key={filter}
              variant={isActive ? 'contained' : 'outlined'}
              size={['m', 's', 's']}
              aria-pressed={isActive}
              onClick={() =>
                setActive((filters) =>
                  isActive
                    ? filters.filter((value) => value !== filter)
                    : [...filters, filter],
                )
              }
            >
              {filter}
            </Button>
          );
        })}
      </Stack>
    </section>
  );
}

/** A skip link. It is hidden until it gets focus, so keyboard users can jump past the menu with the first Tab. Click the text above, then press Tab. The content has `tabIndex={-1}`, so focus moves there. */
export function SkipLink() {
  const mainId = useId();

  return (
    <div className={styles.page}>
      <VisuallyHidden
        as="a"
        href={`#${mainId}`}
        focusable
        className={styles.skipLink}
      >
        Skip to content
      </VisuallyHidden>
      <header className={styles.header}>
        <strong>Fjellbutikken</strong>
        <nav aria-label="Main">
          <Stack as="ul" horizontal wrap spacing="m" className={styles.links}>
            <li>
              <a href="#blankets">Blankets</a>
            </li>
            <li>
              <a href="#kitchen">Kitchen</a>
            </li>
            <li>
              <a href="#sale">Sale</a>
            </li>
          </Stack>
        </nav>
      </header>
      {/* In an app this is the <main> element. */}
      <div id={mainId} tabIndex={-1} className={styles.main}>
        <h3 className="dmk-text-headline">Wool blankets</h3>
        <p className="dmk-text-muted">Woven in Røros from Norwegian wool.</p>
      </div>
    </div>
  );
}
