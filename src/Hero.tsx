import styles from './Hero.module.scss';

import { type ElementType, type ReactNode } from 'react';

import { cx, withAs } from './utils';

export interface HeroProps {
  /** Small text above the title. */
  eyebrow?: ReactNode;
  title: ReactNode;
  titleAs?: ElementType;
  description?: ReactNode;
  /** The main buttons, like "Get started". */
  actions?: ReactNode;
  /** An image or illustration. Beside the text on wide screens, below on phones. */
  media?: ReactNode;
  /** Center the text. Only without media. */
  centered?: boolean;
  /** A background tinted with the primary color. */
  tinted?: boolean;
}

/**
 * The top of a front page: a big title, a short text, the main actions and
 * an image. The layout follows the width of the hero itself, so it is right
 * before the page is hydrated.
 */
export const Hero = withAs<HeroProps, 'section'>(function Hero({
  as: Component = 'section',
  className,
  eyebrow,
  title,
  titleAs: Title = 'h1',
  description,
  actions,
  media,
  centered = false,
  tinted = false,
  ...props
}) {
  return (
    <Component
      {...props}
      className={cx(styles.hero, className)}
      data-centered={(centered && media == null) || undefined}
      data-tinted={tinted || undefined}
      data-media={media != null || undefined}
    >
      <div className={styles.inner}>
        <div className={styles.text}>
          {eyebrow != null && <div className={styles.eyebrow}>{eyebrow}</div>}
          <Title className={styles.title}>{title}</Title>
          {description != null && (
            <div className={styles.description}>{description}</div>
          )}
          {actions != null && <div className={styles.actions}>{actions}</div>}
        </div>
        {media != null && <div className={styles.media}>{media}</div>}
      </div>
    </Component>
  );
});
