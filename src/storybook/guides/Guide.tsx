// Building blocks for the guides.
import styles from './Guide.module.scss';

import { type ReactNode } from 'react';
import { Link } from 'react-router';

import { Stack } from '../../Layout';
import { CopyableCode, toAppSource } from '../CopyableCode';

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Stack as="section" spacing="m">
      <h2 className="dmk-text-title2 dmk-text-semibold">{title}</h2>
      {children}
    </Stack>
  );
}

/** A paragraph, not wider than what is easy to read. */
export function Prose({ children }: { children: ReactNode }) {
  return <p className={styles.prose}>{children}</p>;
}

/** Short points, one per line. */
export function Points({ children }: { children: ReactNode }) {
  return <ul className={styles.points}>{children}</ul>;
}

/** A link to the page of a component, with its name as the text. */
export function ComponentLink({ name }: { name: string }) {
  return <Link to={`/components/${name}`}>{name}</Link>;
}

/** Runs an example without its code. */
export function Demo({ children }: { children: ReactNode }) {
  return <div className={styles.viewport}>{children}</div>;
}

/**
 * Runs an example, with its code under it. `source` is the file of the
 * example (`?raw`), so the code is type-checked and is what runs.
 */
export function Example({
  file,
  source,
  children,
}: {
  file: string;
  source: string;
  children: ReactNode;
}) {
  return (
    <Stack spacing="m">
      <Demo>{children}</Demo>
      <CopyableCode title={file} code={toAppSource(source)} />
    </Stack>
  );
}

/** What to use for what, with links to the components. */
export function Choices({
  items,
}: {
  items: readonly { need: string; use: readonly string[]; why?: string }[];
}) {
  return (
    <dl className={styles.choices}>
      {items.map(({ need, use, why }) => (
        <div key={need}>
          <dt>{need}</dt>
          <dd>
            {use.map((name, i) => (
              <span key={name}>
                {i > 0 && ' or '}
                <ComponentLink name={name} />
              </span>
            ))}
            {why && `. ${why}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}
