import styles from './Card.module.scss';

import { type ElementType, type ReactNode } from 'react';

import { type PanelProps } from './Panel';
import {
  type ResponsiveValue,
  useResponsiveValues,
} from './useResponsiveValue';
import { cx, withAs } from './utils';

export interface CardProps {
  /** Image or other media. Fills the top of the card, or the left side when horizontal. */
  media?: ReactNode;
  /** Put a `LinkOverlay` in the title to make the whole card clickable. */
  title?: ReactNode;
  titleAs?: ElementType;
  /** Small text above the title, like a category or a date. */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Buttons or links at the bottom of the card. */
  actions?: ReactNode;
  /** Media on the left instead of on top. */
  horizontal?: ResponsiveValue<boolean>;
  padding?: PanelProps['padding'];
  elevation?: PanelProps['elevation'];
}

export const Card = withAs<CardProps, 'div'>(function Card({
  as: Component = 'div',
  className,
  style,
  media,
  title,
  titleAs: Title = 'h3',
  eyebrow,
  description,
  actions,
  horizontal = false,
  padding = 'm',
  elevation = '0',
  children,
  ...props
}) {
  const [horizontalValue, paddingValue, elevationValue] = useResponsiveValues([
    horizontal,
    padding,
    elevation,
  ]);

  return (
    <Component
      {...props}
      className={cx(styles.card, className)}
      style={{
        ['--card-padding' as string]: `var(--spacing-${paddingValue})`,
        ['--card-elevation' as string]: `var(--shadows-elevation${elevationValue})`,
        ...style,
      }}
      data-horizontal={horizontalValue}
      data-elevation={elevationValue}
    >
      {media != null && <div className={styles.media}>{media}</div>}
      <div className={styles.body} data-list-group-bleed>
        {eyebrow != null && <div className={styles.eyebrow}>{eyebrow}</div>}
        {title != null && <Title className={styles.title}>{title}</Title>}
        {description != null && (
          <div className={styles.description}>{description}</div>
        )}
        {children}
        {actions != null && <div className={styles.actions}>{actions}</div>}
      </div>
    </Component>
  );
});
