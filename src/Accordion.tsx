import styles from './Accordion.module.scss';

import {
  type ComponentPropsWithRef,
  type ReactNode,
  type ReactElement,
  createContext,
  type Dispatch,
  type SetStateAction,
  useState,
  Children,
  Fragment,
  cloneElement,
  isValidElement,
  use,
  useId,
  useMemo,
} from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { cx, withAs } from './utils';

/**
 * The open row. `undefined` means the user has not opened or closed a row
 * yet, so the row at `initialIndex` is open.
 */
type Active = string | null | undefined;

interface AccordionContextValue {
  active: Active;
  setActive: Dispatch<SetStateAction<Active>>;
  initialIndex: number | undefined;
}

const AccordionContext = createContext<AccordionContextValue | null>(null);

function useAccordion() {
  const context = use(AccordionContext);
  if (context == null) {
    throw new Error('useAccordion must be used inside an Accordion');
  }
  return context;
}

export interface AccordionRowProps extends Omit<
  ComponentPropsWithRef<'div'>,
  'title'
> {
  title: ReactNode;
  children: ReactNode;
  /**
   * Names the row, so `defaultValue` on the Accordion can open it. Use a
   * different value for each row. Rows without a `value` get their own id.
   */
  value?: string;
  /**
   * The level of the heading around the title, so screen reader users can
   * jump between the rows. Pick the level that fits the headings around
   * the Accordion. Default 3.
   */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Set by Accordion. The place of the row, used by `initialIndex`. */
  index?: number;
}

export function AccordionRow({
  title,
  children,
  value,
  headingLevel = 3,
  index,
  className,
  ...props
}: AccordionRowProps) {
  const { active, setActive, initialIndex } = useAccordion();
  const id = useId();
  const rowValue = value ?? id;
  const isActive =
    active === undefined
      ? index != null && index === initialIndex
      : active === rowValue;
  const toggle = () => setActive(isActive ? null : rowValue);
  const buttonId = `${id}button`;
  const panelId = `${id}panel`;
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      {...props}
      data-expanded={isActive}
      className={cx(styles.accordionRow, className)}
    >
      {/* The WAI-ARIA accordion pattern: the button is in a heading. */}
      <Heading className={styles.accordionHeading}>
        <button
          type="button"
          id={buttonId}
          aria-expanded={isActive}
          aria-controls={panelId}
          onClick={toggle}
          className={styles.accordionHeader}
        >
          {/* Only phrasing content, like <span>, is allowed in a <button>. */}
          <span className={styles.accordionTitle}>{title}</span>
          <span className={styles.accordionRowArrow}>
            <IoIosArrowDown aria-hidden />
          </span>
        </button>
      </Heading>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!isActive}
        className={styles.accordionContent}
      >
        {isActive && children}
      </div>
    </div>
  );
}

/**
 * Gives each AccordionRow its place, for `initialIndex`. Looks inside
 * arrays and Fragments. Rows inside other components get no place, but they
 * still work. Other children are kept as they are.
 */
function numberRows(children: ReactNode, counter: { next: number }): ReactNode {
  return Children.map(children, (child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) {
      return child;
    }
    if (child.type === Fragment) {
      return cloneElement(
        child,
        undefined,
        numberRows(child.props.children, counter),
      );
    }
    if (child.type === AccordionRow) {
      return cloneElement(child as ReactElement<AccordionRowProps>, {
        index: counter.next++,
      });
    }
    return child;
  });
}

export interface AccordionProps {
  children?: ReactNode;
  /**
   * The place of the row that is open at start, counting the rows written
   * in the Accordion (also inside Fragments).
   */
  initialIndex?: number;
  /**
   * The `value` of the row that is open at start. Use it for rows that are
   * made by your own components. Wins over `initialIndex`.
   */
  defaultValue?: string;
  // oxlint-disable-next-line typescript/no-explicit-any -- public, and apps read these props without a cast
  [key: string]: any;
}

export const Accordion = withAs<AccordionProps, 'div'>(function Accordion({
  as: Component = 'div',
  children,
  initialIndex,
  defaultValue,
  ref,
  ...componentProps
}) {
  const [active, setActive] = useState<Active>(defaultValue);
  const context = useMemo(
    () => ({ active, setActive, initialIndex }),
    [active, initialIndex],
  );
  return (
    <Component ref={ref} {...componentProps}>
      <AccordionContext value={context}>
        {numberRows(children, { next: 0 })}
      </AccordionContext>
    </Component>
  );
});
