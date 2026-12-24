import { LuMountain } from 'react-icons/lu';

import { Stack } from './Layout';
import { Logo } from './Logo';

/**
 * The logo of this library. The mark is a "d" with a smile, for "dev" and
 * "moods". It has the primary color of the theme, so pick another theme to
 * see it change. It grows with the font size, or set `size` in pixels.
 */
export function Sizes() {
  return (
    <Stack spacing="s" alignItems="flex-start">
      <Logo size={16} />
      <Logo size={24} />
      <Logo size={32} />
    </Stack>
  );
}

/**
 * In your own app, set `name` for a text logo. To show an icon too, put it
 * and the name in the children, and lay them out in a row with `style`.
 * Neither has the mark of this library.
 */
export function YourOwnApp() {
  return (
    <Stack spacing="s" alignItems="flex-start">
      <Logo name="Fjellbutikken" size={24} />
      <Logo
        size={24}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4em' }}
      >
        <LuMountain aria-hidden /> Fjellbutikken
      </Logo>
    </Stack>
  );
}
