import styles from './Playground.module.scss';

import { type ReactNode } from 'react';

import { CodeBlock } from './StorySource';

import { Stack } from '../Layout';
import { Radio, RadioGroup } from '../RadioGroup';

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

export function Control({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <span className={styles.controlLabel}>{label}</span>
      {children}
    </div>
  );
}

export function Toggles<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly (readonly [T, string])[];
}) {
  return (
    <RadioGroup
      as={Stack}
      horizontal
      variant="toggleGroup"
      name={name}
      value={value}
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
