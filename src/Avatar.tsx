import * as React from 'react';

import styles from './Avatar.module.scss';
import { Image } from './Image';
import { cx, forwardRefWithAs } from './utils';

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: number;
}

function getInitials(name: string) {
  if (!name) {
    return;
  }

  const names = name.split(' ');

  if (names.length === 1) {
    return names[0].charAt(0).toLocaleUpperCase();
  }

  return [names.at(0)!, names.at(-1)!]
    .map((p) => p.charAt(0))
    .join('')
    .toLocaleUpperCase();
}

export const Avatar = forwardRefWithAs<AvatarProps, 'div'>(function Avatar(
  { as: Component = 'div', src, name, size = 40, className, ...props },
  ref,
) {
  return (
    <Component
      ref={ref}
      {...props}
      className={cx(styles.avatar, className)}
      style={{ ['--avatar-size' as any]: `${size}px` }}
    >
      {src ? (
        <Image src={src} />
      ) : name ? (
        <span className={styles.fallback}>{getInitials(name)}</span>
      ) : null}
    </Component>
  );
});
