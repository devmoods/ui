import styles from './Avatar.module.scss';

import { Image } from './Image';
import { useLocale } from './LocaleProvider';
import { cx, withAs } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: number;
}

// Elements that have their own role, which `role="img"` would hide.
const INTERACTIVE_TAGS = new Set([
  'a',
  'button',
  'input',
  'label',
  'select',
  'summary',
  'textarea',
]);

let graphemes: Intl.Segmenter | undefined;

// Most of a grapheme, for a browser without Intl.Segmenter: a letter with
// its accents, or a whole emoji, with its skin tone, flag pair or ZWJ parts.
const FIRST_LETTER =
  /^(?:\p{Regional_Indicator}{2}|.(?:[\p{M}\p{Emoji_Modifier}\u{E0020}-\u{E007F}]|\u200d.)*)/su;

// The first letter as the user sees it. `charAt(0)` would split an emoji
// like 😀 in half, and a syllable in many scripts.
function firstLetter(name: string) {
  if (typeof Intl.Segmenter === 'function') {
    graphemes ??= new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return graphemes.segment(name)[Symbol.iterator]().next().value!.segment;
  }
  return FIRST_LETTER.exec(name)![0];
}

function getInitials(name: string, locale?: string) {
  // Extra spaces, like in " Kari  Nordmann ", do not count as names.
  const names = name.trim().split(/\s+/);
  const tag = locale ?? 'en';

  if (names.length === 1) {
    return firstLetter(names[0]).toLocaleUpperCase(tag);
  }

  return [names.at(0)!, names.at(-1)!]
    .map(firstLetter)
    .join('')
    .toLocaleUpperCase(tag);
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
  const locale = useLocale();
  const trimmedName = name?.trim() || undefined;
  // The avatar is one picture of a person, named by `name`. Next to a
  // visible name it should be hidden instead, with aria-hidden.
  const hidden =
    props['aria-hidden'] === true || props['aria-hidden'] === 'true';
  // A plain element is a picture, named by aria-label. A button, a link, a
  // component like a router link, or an element with its own role keeps
  // that role.
  const isPicture =
    typeof Component === 'string' &&
    !INTERACTIVE_TAGS.has(Component) &&
    (props.role == null || props.role === 'img');
  const label =
    props['aria-label'] ?? (hidden || !isPicture ? undefined : trimmedName);
  // A button or a link is named by hidden text inside, not by aria-label,
  // which would replace the visible initials as the name (axe
  // label-content-name-mismatch, WCAG 2.5.3). The initials are hidden from
  // screen readers, so the name is read once.
  const nameText =
    !isPicture && !hidden && props['aria-label'] == null
      ? trimmedName
      : undefined;

  return (
    <Component
      ref={ref}
      role={label && !hidden && isPicture ? 'img' : undefined}
      {...props}
      aria-label={label}
      className={cx(styles.avatar, className)}
      style={{ ['--avatar-size' as string]: `${size}px`, ...style }}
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
      {trimmedName ? (
        // A browser without Intl.Segmenter may split a letter that the
        // server kept whole. It keeps the server's letters then.
        // Only a picture of the name, which is read in full.
        <span
          className={styles.fallback}
          aria-hidden="true"
          suppressHydrationWarning
        >
          {getInitials(trimmedName, locale)}
        </span>
      ) : null}
      {nameText ? <VisuallyHidden as="span">{nameText}</VisuallyHidden> : null}
    </Component>
  );
});
