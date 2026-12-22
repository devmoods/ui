import styles from './Playground.module.scss';

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
  useRef,
} from 'react';

import { CodeBlock } from './StorySource';

import { Radio, RadioGroup } from '../RadioGroup';
import { SegmentedControl } from '../SegmentedControl';
import { useElementSize } from '../useElementSize';

// Building blocks for playground stories: controls on the left, the example
// and its code on the right.

export function Intro({ children }: { children: ReactNode }) {
  return <p className={styles.intro}>{children}</p>;
}

export function Playground({
  controls,
  code,
  children,
}: {
  controls: ReactNode;
  code: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <div className={styles.playground}>
        <div className={styles.controls}>{controls}</div>
        <div>
          <div className={styles.stage}>{children}</div>
          <CodeBlock className={styles.code} code={code} />
        </div>
      </div>
    </div>
  );
}

const ControlContext = createContext<{ label: string; narrow: boolean } | null>(
  null,
);

export function Control({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  // At some zoom levels the 260px desktop column measures a fraction less.
  const { ref, width } = useElementSize<HTMLDivElement>();
  const narrow = width > 0 && Math.round(width) < 260;
  const context = useMemo(() => ({ label, narrow }), [label, narrow]);

  return (
    <div ref={ref}>
      <span className={styles.controlLabel}>{label}</span>
      <ControlContext value={context}>{children}</ControlContext>
    </div>
  );
}

export function Toggles<T extends string>({
  name,
  value: selected,
  onChange,
  options,
  wrap = false,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly (readonly [T, string])[];
  /** Use chips when the choices need more than one line. */
  wrap?: boolean;
}) {
  const control = use(ControlContext);
  const groupLabel = control?.label ?? name;

  // Switching between segments and chips replaces the radios. Remember
  // which one had focus just before React removes the old group.
  const focusedValue = useRef<string | undefined>(undefined);
  const groupRef = useCallback((group: HTMLDivElement | null) => {
    if (!group) {
      return;
    }

    const value = focusedValue.current;
    if (value !== undefined) {
      focusedValue.current = undefined;
      const radios = group.querySelectorAll<HTMLInputElement>(
        'input[type="radio"]',
      );
      Array.from(radios)
        .find((radio) => radio.value === value)
        ?.focus();
    }

    return () => {
      focusedValue.current = group.querySelector<HTMLInputElement>(
        'input[type="radio"]:focus',
      )?.value;
    };
  }, []);

  if (!wrap && !control?.narrow) {
    return (
      <SegmentedControl
        ref={groupRef}
        className={styles.compactSegments}
        size="s"
        fullWidth
        name={name}
        aria-label={groupLabel}
        value={selected}
        onChange={onChange}
        options={options.map(([value, label]) => ({ value, label }))}
      />
    );
  }

  return (
    <RadioGroup
      ref={groupRef}
      variant="chips"
      className={styles.chips}
      name={name}
      aria-label={groupLabel}
      value={selected}
      onChange={(e) => onChange(e.currentTarget.value as T)}
    >
      {options.map(([optionValue, label]) => (
        <Radio key={optionValue} value={optionValue}>
          {label}
        </Radio>
      ))}
    </RadioGroup>
  );
}

/** Builds `<Name props>children</Name>` from the props that are set. */
export function jsx(
  name: string,
  props: (string | false | null | undefined)[],
  children?: string,
) {
  const set = props.filter(Boolean) as string[];
  const open =
    set.length === 0
      ? `<${name}`
      : set.join(' ').length < 50
        ? `<${name} ${set.join(' ')}`
        : `<${name}\n  ${set.join('\n  ')}\n`;
  if (!children) {
    return `${open}${set.length > 0 && open.endsWith('\n') ? '' : ' '}/>`;
  }
  return `${open}>\n  ${children.split('\n').join('\n  ')}\n</${name}>`;
}
