import styles from './Hero.module.scss';

import { type ReactNode } from 'react';

import { cx, withAs } from './utils';

export interface HeroProps {
  /** Small text above the title. */
  eyebrow?: ReactNode;
  title: ReactNode;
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

const hasSlot = (value: ReactNode) =>
  value != null && typeof value !== 'boolean' && value !== '';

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
  description,
  actions,
  media,
  centered = false,
  tinted = false,
  ...props
}) {
  const hasMedia = hasSlot(media);

  return (
    <Component
      {...props}
      className={cx(styles.hero, className)}
      data-centered={(centered && !hasMedia) || undefined}
      data-tinted={tinted || undefined}
      data-media={hasMedia || undefined}
    >
      <div className={styles.inner}>
        <div className={styles.text}>
          {hasSlot(eyebrow) && <div className={styles.eyebrow}>{eyebrow}</div>}
          <h1 className={styles.title}>{title}</h1>
          {hasSlot(description) && (
            <div className={styles.description}>{description}</div>
          )}
          {hasSlot(actions) && <div className={styles.actions}>{actions}</div>}
        </div>
        {hasMedia && <div className={styles.media}>{media}</div>}
      </div>
    </Component>
  );
});
