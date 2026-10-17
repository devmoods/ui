import styles from './Avatar.module.scss';

import { Image } from './Image';
import { cx, withAs } from './utils';

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: number;
}

function getInitials(name: string) {
  if (!name) {
    return;
  }

  // Extra spaces, like in " Kari  Nordmann ", do not count as names.
  const names = name.trim().split(/\s+/);

  if (names.length === 1) {
    return names[0].charAt(0).toLocaleUpperCase();
  }

  return [names.at(0)!, names.at(-1)!]
    .map((p) => p.charAt(0))
    .join('')
    .toLocaleUpperCase();
}

export const Avatar = withAs<AvatarProps, 'div'>(function Avatar({
  as: Component = 'div',
  src,
  name,
  size = 40,
  className,
  style,
  ref,
  ...props
}) {
  return (
    <Component
      ref={ref}
      {...props}
      className={cx(styles.avatar, className)}
      style={{ ['--avatar-size' as any]: `${size}px`, ...style }}
    >
      {src ? (
        <Image src={src} />
      ) : name ? (
        <span className={styles.fallback}>{getInitials(name)}</span>
      ) : null}
    </Component>
  );
});
