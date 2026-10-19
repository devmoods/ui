import styles from './Accordion.module.scss';

import {
  type ReactNode,
  createContext,
  type ReactElement,
  type Dispatch,
  type SetStateAction,
  useState,
  Children,
  cloneElement,
  use,
  useId,
} from 'react';
import { IoIosArrowDown } from 'react-icons/io';

import { withAs } from './utils';

type Toggle = Dispatch<SetStateAction<number | null>>;

const AccordionContext = createContext<[number | null, Toggle] | null>(null);

function useAccordion() {
  const context = use(AccordionContext);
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
  const id = useId();
  const buttonId = `${id}button`;
  const panelId = `${id}panel`;
  return (
    <div data-expanded={active} className={styles.accordionRow}>
      <button
        type="button"
        id={buttonId}
        aria-expanded={active}
        aria-controls={panelId}
        onClick={toggle}
        className={styles.accordionHeader}
      >
        <div style={{ textAlign: 'left' }}>{title}</div>
        <div className={styles.accordionRowArrow}>
          <IoIosArrowDown aria-hidden />
        </div>
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!active}
        className={styles.accordionContent}
      >
        {active && children}
      </div>
    </div>
  );
}

export interface AccordionProps {
  children: ReactElement<AccordionRowProps>[] | ReactElement<AccordionRowProps>;
  initialIndex?: number;
  [key: string]: any;
}

export const Accordion = withAs<AccordionProps, 'div'>(function Accordion({
  as: Component = 'div',
  children,
  initialIndex,
  ref,
  ...componentProps
}) {
  const value = useState<number | null>(initialIndex ?? null);
  return (
    <Component ref={ref} {...componentProps}>
      <AccordionContext value={value}>
        {Children.toArray(children)
          .filter((child) => (child as any).type === AccordionRow)
          .map((child, index) => {
            return cloneElement(child as any, {
              index,
            });
          })}
      </AccordionContext>
    </Component>
  );
});
