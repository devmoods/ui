import styles from './Card.module.scss';

import { type ReactNode } from 'react';

import { flowText } from './flowText';
import { isEmptyNode } from './isEmptyNode';
import { type PanelProps } from './Panel';
import { responsiveCss } from './responsiveCss';
import { type ResponsiveValue } from './useResponsiveValue';
import { cx, withAs } from './utils';

export interface CardProps {
  /** Image or other media. Fills the top of the card, or the left side when horizontal. */
  media?: ReactNode;
  /** Put a `LinkOverlay` in the title to make the whole card clickable. */
  title?: ReactNode;
  /**
   * The element of the title. Defaults to `h3`. Pick the level that fits
   * the page, like `h2` for cards right under the page heading, or `p`
   * when the title should not be a heading.
   */
  titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'div';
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
  return (
    <Component
      {...props}
      className={cx(styles.card, className)}
      style={{
        ['--card-padding' as string]: responsiveCss(
          padding,
          (x) => `var(--spacing-${x})`,
        ),
        // A single value is set by the CSS from data-horizontal.
        ...(Array.isArray(horizontal) && {
          ['--card-direction' as string]: responsiveCss(horizontal, (x) =>
            x ? 'row' : 'column',
          ),
          ['--card-media-flex' as string]: responsiveCss(horizontal, (x) =>
            x ? '0 0 min(40%, 240px)' : '0 1 auto',
          ),
        }),
        ['--card-elevation' as string]: `var(--shadows-elevation${elevation})`,
        ...style,
      }}
      data-horizontal={Array.isArray(horizontal) ? undefined : horizontal}
      data-elevation={elevation}
      // A table row with a card in a cell leaves the card's link to it.
      data-link-overlay-holder=""
    >
      {!isEmptyNode(media) && <div className={styles.media}>{media}</div>}
      <div className={styles.body} data-list-group-bleed>
        {!isEmptyNode(eyebrow) && (
          <div className={styles.eyebrow}>{eyebrow}</div>
        )}
        {!isEmptyNode(title) && <Title className={styles.title}>{title}</Title>}
        {!isEmptyNode(description) && (
          <div className={styles.description}>{description}</div>
        )}
        {flowText(children, styles.text)}
        {!isEmptyNode(actions) && (
          <div className={styles.actions}>{actions}</div>
        )}
      </div>
    </Component>
  );
});
