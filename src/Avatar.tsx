import styles from './Avatar.module.scss';

import { Image } from './Image';
import { cx, withAs } from './utils';

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: number;
}

function getInitials(name: string) {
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
  // The avatar is one picture of a person, named by `name`. Next to a
  // visible name it should be hidden instead, with aria-hidden.
  const hidden =
    props['aria-hidden'] === true || props['aria-hidden'] === 'true';
  const label = props['aria-label'] ?? (hidden ? undefined : name || undefined);

  return (
    <Component
      ref={ref}
      role={label && !hidden ? 'img' : undefined}
      {...props}
      aria-label={label}
      className={cx(styles.avatar, className)}
      style={{ ['--avatar-size' as any]: `${size}px`, ...style }}
    >
      {src ? (
        // A new photo gets a new Image, so it starts as loading and the
        // initials show until it loads, not the state of the last photo.
        <Image
          key={src}
          src={src}
          alt=""
          fit="cover"
          className={styles.image}
        />
      ) : null}
      {/* With a photo, CSS shows the initials only while it loads, and in
          its place when it fails. */}
      {name ? (
        <span className={styles.fallback}>{getInitials(name)}</span>
      ) : null}
    </Component>
  );
});
