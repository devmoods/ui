import React, {
  Children,
  Dispatch,
  ReactElement,
  ReactNode,
  SetStateAction,
  cloneElement,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState
} from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import styles from './Accordion.module.css';

type Toggle = Dispatch<SetStateAction<number | null>>;

const AccordionContext = createContext<[number, Toggle] | null>(null);

function useAccordion() {
  const context = useContext(AccordionContext);
  if (context == null) {
    throw new Error('useAccordion must be used inside an Accordion');
  }
  return context;
}

type AccordionRowProps = {
  title: ReactNode;
  children: ReactNode;
  index?: number;
};

export function AccordionRow({ title, children, index }: AccordionRowProps) {
  const [activeIndex, setActiveIndex] = useAccordion();
  const active = index === activeIndex;
  const toggle = () => setActiveIndex(active ? null : index!);
  return (
    <div aria-expanded={active} className={styles.accordionRow}>
      <button type="button" onClick={toggle} className={styles.accordionHeader}>
        <div>{title}</div>
        <div className={styles.accordionRowArrow}>
          <IoIosArrowDown aria-label={active ? 'Close' : 'Open'} />
        </div>
      </button>

      {active && <div className={styles.accordionContent}>{children}</div>}
    </div>
  );
}

type Props = {
  as?: any; // Component
  children: ReactElement<AccordionRowProps>[] | ReactElement<AccordionRowProps>;
  initialIndex?: number;
  [key: string]: any;
};

export function Accordion({
  as: Component = 'div',
  children,
  initialIndex,
  ...componentProps
}: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(
    initialIndex ?? null
  );

  const value = useMemo(
    () => [activeIndex, setActiveIndex] as [number, Toggle],
    [activeIndex, setActiveIndex]
  );

  return (
    <Component {...componentProps}>
      <AccordionContext.Provider value={value}>
        {Children.toArray(children)
          .filter(child => (child as any).type === AccordionRow)
          .map((child, index) => {
            return cloneElement(child as any, {
              index
            });
          })}
      </AccordionContext.Provider>
    </Component>
  );
}
