/**
 * The guides in the sidebar, in the order to read them. Only data, so the
 * browser tests in e2e/storybook can read it too. `slug` is the end of the
 * URL, like `/guides/getting-started`. A title is not the name of a
 * component, or two links in the sidebar would have the same name.
 */
export const guideList = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    description: 'Install the library and make your first form.',
  },
  {
    slug: 'layouts',
    title: 'Building layouts',
    description: 'Rows, columns and cards that fit phones and big screens.',
  },
  {
    slug: 'theming',
    title: 'Making a theme',
    description: 'Your colors, corners and fonts, in light and dark mode.',
  },
  {
    slug: 'forms',
    title: 'Building forms',
    description: 'Pick the right field, and show errors and progress.',
  },
  {
    slug: 'overlays',
    title: 'Choosing an overlay',
    description: 'When to use a modal, a menu, a popover or a toast.',
  },
  {
    slug: 'loading-data',
    title: 'Loading data',
    description: 'Show data from an API, also when it is slow or fails.',
  },
  {
    slug: 'language',
    title: 'Language and region',
    description: 'Dates, numbers and words in the language of the user.',
  },
] as const;
