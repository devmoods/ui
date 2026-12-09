# End-to-end tests

Each folder is a small app in one framework that uses `@devmoods/ui` the
way users do: built with `pnpm build` and installed from `pnpm pack`, not
from `src/`. Playwright drives the app in a real browser.

| Folder       | What                                       | Command                   |
| ------------ | ------------------------------------------ | ------------------------- |
| `next/`      | Next.js: Server Components, SSR, hydration | `pnpm test:e2e:next`      |
| `storybook/` | Themes, accessibility and touch on stories | `pnpm test:e2e:storybook` |

Each app is its own pnpm project with its own lockfile, so its
dependencies stay out of the library. Keep it that way when you add a
framework, and add a script `test:e2e:<name>` and a CI job for it.

`storybook/` is not an app: it tests the built Storybook, the stories in
`src/`. It has no CI job, as a run takes about 8 minutes. Run it before you
push a change to components, styles, themes or stories. See
`storybook/README.md`.
