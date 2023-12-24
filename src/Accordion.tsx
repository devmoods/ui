import {
  type ReactNode,
  createContext,
  type ReactElement,
  useContext,
  type Dispatch,
  type SetStateAction,
  useState,
  Children,
  cloneElement,
} from 'react';
import { IoIosArrowDown } from 'react-icons/io/index.js';

import styles from './Accordion.module.scss';
import { forwardRefWithAs } from './utils';

type Toggle = Dispatch<SetStateAction<number | null>>;

const AccordionContext = createContext<[number | null, Toggle] | null>(null);

function useAccordion() {
  const context = useContext(AccordionContext);
  if (context == null) {
    throw new Error('useAccordion must be used inside an Accordion');
  }
  return context;
}

export interface AccordionRowProps {
  title: ReactNode;
  children: ReactNode;
  index?: number;
}

export function AccordionRow({ title, children, index }: AccordionRowProps) {
  const [activeIndex, setActiveIndex] = useAccordion();
  const active = index === activeIndex;
  const toggle = () => setActiveIndex(active ? null : index!);
  return (
    <div aria-expanded={active} className={styles.accordionRow}>
      <button type="button" onClick={toggle} className={styles.accordionHeader}>
        <div style={{ textAlign: 'left' }}>{title}</div>
        <div className={styles.accordionRowArrow}>
          <IoIosArrowDown aria-label={active ? 'Close' : 'Open'} />
        </div>
      </button>

      {active && <div className={styles.accordionContent}>{children}</div>}
    </div>
  );
}

export interface AccordionProps {
  children: ReactElement<AccordionRowProps>[] | ReactElement<AccordionRowProps>;
  initialIndex?: number;
  [key: string]: any;
}

export const Accordion = forwardRefWithAs<AccordionProps, 'div'>(
  function Accordion(
    { as: Component = 'div', children, initialIndex, ...componentProps },
    ref,
  ) {
    const value = useState<number | null>(initialIndex ?? null);
    return (
      <Component ref={ref} {...componentProps}>
        <AccordionContext.Provider value={value}>
          {Children.toArray(children)
            .filter((child) => (child as any).type === AccordionRow)
            .map((child, index) => {
              return cloneElement(child as any, {
                index,
              });
            })}
        </AccordionContext.Provider>
      </Component>
    );
  },
);
