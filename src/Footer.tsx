import styles from './Footer.module.scss';

import {
  Children,
  type ComponentPropsWithRef,
  type ReactNode,
  useId,
} from 'react';

import { cx, withAs } from './utils';

export interface FooterProps {
  /** The logo or name of the site. */
  brand?: ReactNode;
  /** A line or two about the site, under the brand. */
  description?: ReactNode;
  /** The last line, like the copyright and links to terms and privacy. */
  bottom?: ReactNode;
}

/**
 * The footer of a site, with the brand, columns of links and a bottom line.
 * Put the links in `FooterColumn`s.
 */
export const Footer = withAs<FooterProps, 'footer'>(function Footer({
  as: Component = 'footer',
  className,
  brand,
  description,
  bottom,
  children,
  ...props
}) {
  const hasBrand = hasContent(brand) || hasContent(description);
  const hasColumns = hasContent(children);

  return (
    <Component {...props} className={cx(styles.footer, className)}>
      {(hasBrand || hasColumns) && (
        <div className={styles.top}>
          {hasBrand && (
            <div className={styles.brand}>
              {brand}
              {hasContent(description) && (
                <div className={styles.description}>{description}</div>
              )}
            </div>
          )}
          {hasColumns && <div className={styles.columns}>{children}</div>}
        </div>
      )}
      {hasContent(bottom) && <div className={styles.bottom}>{bottom}</div>}
    </Component>
  );
});

function hasContent(node: ReactNode): boolean {
  return Array.isArray(node)
    ? node.some(hasContent)
    : node != null && typeof node !== 'boolean' && node !== '';
}

export interface FooterColumnProps extends Omit<
  ComponentPropsWithRef<'nav'>,
  'title'
> {
  title: ReactNode;
  /** Links, one per row. */
  children: ReactNode;
}

export function FooterColumn({
  title,
  children,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...props
}: FooterColumnProps) {
  const titleId = useId();
  return (
    <nav
      {...props}
      className={cx(styles.column, className)}
      aria-label={ariaLabel}
      aria-labelledby={
        ariaLabel != null || ariaLabelledBy != null ? ariaLabelledBy : titleId
      }
    >
      <div id={titleId} className={styles.columnTitle}>
        {title}
      </div>
      <ul className={styles.links}>
        {Children.toArray(children).map((child, index) => (
          // Text children have no key. A link is its place in the list.
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index}>{child}</li>
        ))}
      </ul>
    </nav>
  );
}
