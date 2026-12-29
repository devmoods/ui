# AGENTS.md

This repo is `@devmoods/ui`: React 19 components, hooks and a theme system.
It is built with Vite and published from `dist/`. Schema forms are not here
any more. They live in `@devmoods/forms`, in another repo.

The goal is components that look good in every theme, feel great on a phone,
and work with keyboard and screen readers. This file says how to get there,
and how to ship the work safely.

## Quick start

| Task                   | Command                   |
| ---------------------- | ------------------------- |
| Install                | `pnpm install`            |
| Storybook and demo app | `pnpm start`              |
| Tests (watch)          | `pnpm test`               |
| Tests (once)           | `pnpm test --run`         |
| Next.js tests (SSR)    | `pnpm test:e2e:next`      |
| Storybook tests        | `pnpm test:e2e:storybook` |
| Type check             | `npx tsc --noEmit -p .`   |
| Lint                   | `pnpm lint` (oxlint)      |
| Format                 | `pnpm format` (oxfmt)     |
| Library build          | `pnpm build`              |
| Storybook build        | `pnpm build:storybook`    |
| Check guide examples   | `pnpm check:docs`         |
| Promo images           | `pnpm promo`              |

In a Hagos worktree, `hagos dev` starts the dev server on the
worktree's own port. Components are at `/components/<Name>`, for example
`/components/Layout`.

## Where things are

- `src/*.tsx` with `*.module.scss`: components. Hooks are `src/use*.ts(x)`.
- `src/index.ts`: the main export. Anything public must be exported here.
- `src/texts.ts`: the words in the components, in English and Norwegian.
- `src/theme.tsx`: `createTheme`, `ThemeProvider`, tokens, dark mode.
- `src/global.scss`, `src/text.scss`: reset, text classes and `dmk-` utility
  classes. Published as `global.css`.
- `src/Table/`: Table, sorting, pagination, row selection, filter panel.
- `src/format/`: date and currency helpers.
- `src/storybook/`: the Storybook and demo app. Not published.
- `src/storybook/themes.tsx`: the example themes (about 30).
- `src/storybook/guides/`: the guides in the sidebar. See "Guides".
- `src/storybook/nativeApp/`: the made-up app in the "NativeApp" story. It is
  also at `/native-app`, without the storybook, to try on a phone.
- `public/`: the icons of the Storybook. `favicon.svg` is the source. When
  you change it, make the others again from it: `favicon.ico` (16 and 32px)
  and `apple-touch-icon.png` (180px, square corners and no transparency, as
  iOS rounds them itself).
- `promo/`: images for social posts. `pnpm promo` makes them from the
  scenes in `src/storybook/promo/`. See `promo/README.md`. Not published.
- `vite.config.ts`: Vite and Vitest config.
- `llms.txt`: the usage guide for app builders, shipped in the package.
- `scripts/check-docs.mjs`: type-checks the examples in `llms.txt`.
- `scripts/docs-examples.mjs`: finds the examples and the components they
  export, for `check-docs.mjs` and `e2e/next/scripts/gen-docs.mjs`.
- `rollup.config.*` and `postbuild.sh`: library build and package check.
  `dist/` has one file per source file, so apps only get what they import.
  `postbuild.sh` checks the `'use client'` lines
  (`scripts/check-use-client.mjs`), and that unused code is left out and
  the bundles of some imports stay under a gzip size
  (`scripts/check-tree-shaking.mjs`). That script also checks that dev
  warnings are in development builds of an app and not in production
  ones, and that they run in the browser. Check only
  `process.env.NODE_ENV !== 'production'`, like React. Bundlers like Vite
  replace that, but not `typeof process`, so that guard hides the warnings.
  `scripts/check-package-types.mjs` type-checks every entry point and the
  README examples, CSS imports too, in an app with the packed package.
  The CSS entry points get their types (`dist/*.css.d.ts`) from the build.
- `e2e/`: apps that use the built library, with Playwright tests. One folder
  per framework, each its own pnpm project. `e2e/next/` tests server
  rendering in Next.js. Not published. See `e2e/README.md`.

Package subpaths: `@devmoods/ui`, `/styles.css`, `/global.css`, `/format`.
Check all of them when you change exports or the build.

## Building a component well

### API

- Everything in this library should be consistent. Before you add a prop, a
  text or a behavior, see how the other components do it, and use the same
  names and the same way. Most use `withAs` from `src/utils.ts`, so
  they take an `as` prop, `className`, `style` and the normal HTML props.
- React 19: `ref` is a normal prop. To use your own ref as well, combine
  them with `useForkedRef`. Do not drop the user's ref.
- Spread `...props` first, then your own handlers. Call the user's handler
  from yours (`onKeyDown?.(e)`), and respect `e.defaultPrevented`. Never let
  a user prop turn off the component's own behavior, or the other way round.
- Keep the user's `style` and `className`. Merge them, do not replace them.
- Controlled and uncontrolled: `value` means controlled, `defaultValue`
  means uncontrolled. Do not give `value` a default, as that makes the
  component always controlled.
- Ids come from `useId()`, never from `name`. Two instances on one page must
  not share ids.
- Group context must not override an option's own props. For example a
  disabled `Checkbox` inside an enabled `CheckboxGroup` stays disabled.
- Props can be responsive: `ResponsiveValue<T>` takes a value or an array
  for phone, tablet and desktop. Turn them into CSS with `responsiveCss`
  or `responsiveToggle` from `src/responsiveCss.ts`, so the server HTML is
  right on every screen. Use `useResponsiveValue` only for behavior CSS
  can not do: the server renders the desktop value, and phones switch
  after hydration.
- No fixed words in a component. Add the text to `src/texts.ts` (English and
  Norwegian) and read it with `useText`, or `RichText` when a value is an
  element. Texts are strings and plain objects, never functions, so a Server
  Component can pass them. A prop on the component wins.
- Old code must still compile when you change an exported type. Keep
  working: a boolean from a variable for a mode prop (`multiline={flag}`),
  props the component still reads (`min`, `max`), and theme objects from
  an older version that lack a new token. Add a test that compiles the
  old call without a cast. Cover these too, as they are easy to miss:
  - A new field in a type the app can make itself, like `StackHistoryState`,
    is optional.
  - A theme group that took any key still takes the app's own keys, in the
    type and in the CSS variables. Test with a variable that has an
    `interface` as its type, not only an inline object.
  - What a hook returns fits the prop it is for, also with
    `exactOptionalPropertyTypes`: `swipeBack?: boolean | undefined`. Add the
    pair to `stack.tsx` in `scripts/check-package-types.mjs`.
- Do not recognize a value by identity or `instanceof`. Props from a
  Server Component are copies, and a promise can come from another
  window. Compare by value, and use `isPromiseLike` (`src/isPromiseLike.ts`).
  - `isDeepEqual` compares two objects with their own `toString()` by that
    text only, and does not see private fields. When a wrong "equal" keeps old
    data, use the new value if you are not sure (`canHideChange` in
    `src/useQuery.tsx`).
  - Make a key from values with `hashKey`, not `JSON.stringify`. That gives
    `{}` for every `URLSearchParams` and `Map`, and throws on a `BigInt`.

### Styling and theming

- Use theme tokens through CSS variables. Never hard-code colors.
  - Page and component backgrounds: `var(--colors-surface)`.
    Do not use `--colors-white` for backgrounds. Some themes map it to a
    dark color, and in others it is not the surface color.
  - Text: `--colors-primary-text`, muted text `--colors-gray-50`, error text
    `--colors-danger-text` (`--colors-danger` is hard to read as text in some
    themes). Same for `--colors-warning-text`, `--colors-success-text` and
    `--colors-info-text`.
  - Tints and borders: mix with the surface, for example
    `color-mix(in srgb, var(--colors-primary) 15%, var(--colors-surface))`.
    This works in light and dark themes.
  - Form fields: the `--colors-forms-*` tokens (background, border, text,
    padding, border width, radius, shadow).
  - Spacing, radius and borders: `--spacing-*`, `--border-radius-s|m`,
    `--borders-width`, `--borders-style`.
- Some themes draw borders with an inset `box-shadow` and use a border
  width of 0 (retro-os). Do not cover the edges of a field with overlays.
- CSS variables are inherited by nested components. Reset a component's
  own `--Component-*` variables on its root, so a nested group does not
  get the outer value. A `ThemeScope` with an older theme must set every
  token it lacks, or the outer theme's value shows through. Select only the
  children you mean (`> :not(:first-child)`), not every Badge in a Button.
- Selectors also match nested components. `td [x] *` and `tr:has(x)` match
  through any outer cell, so a Card, a Picker or a whole Table inside a
  cell gets the row's rules. Match only this component's own parts (`>`,
  or `:not(… *)` to stop at a nested one), and do not set `position` or
  `z-index` on another component's parts. Test with the component nested
  in a cell of itself, and with a Card and a clearable Picker in a cell.
- In a style with responsive layouts (`pick()` in `Table.module.scss`),
  put every rule for one layout inside `pick()`, or it leaks into the
  other layouts.
- Text needs 4.5:1 contrast against what is really behind it, and icons
  and the stars in Rating need 3:1. A tint behind text, like a count
  badge, moves the background toward the text color. Compute the contrast
  of the blended colors in the default theme and the presets, light and
  dark, and test that number, not only that the colors differ. Test it:
  - in every state: at rest, hover, pressed, selected, and the row with focus.
    The tint of a state is one more layer behind the text.
  - for all that is on it: text, danger text, counts and the focus ring.
  - with only a few `colors` given, so the theme makes the others. The `ios`
    preset sets `warningText` itself, which hides the problem.
  - in automatic dark mode, with the color as a hex value, as a name
    (`lightgreen`) and inside `var(--x, white)`.
- Before you compute with a color in JavaScript (contrast, `activeText`,
  the notch tint), blend a see-through color over the color behind it.
  Handle every computed form, not only `rgb()`: also `color(srgb … / a)`
  and `oklch(… / a)`.
- Fields that sit next to each other must have the same height. Compute
  heights from the forms padding and border tokens, like Select and Input.
- A size token (like `height` in SegmentedControl) must make the control
  smaller as well as bigger. A `min-height` only grows it: derive the
  padding from the token. Leave room for an optional part (a count) only
  when it renders. Test a size below and above the default, with and
  without the optional part, and keep the 44px tap area apart from that.
- Reduced motion is handled globally in `global.scss`. Animations in CSS
  are fine. `behavior: 'smooth'` in JavaScript is not covered.
- Check your work in at least these themes: `default`, `retro-os` (light,
  gray surface, bevels), `tron-legacy` (dark), `wall-street` (dark, dense,
  monospace), and one light theme in automatic dark mode.

### Interaction quality

- Mobile first. Test at phone width (390px) with touch.
- Touch:
  - Panels that close should also close by swiping. Use `useSwipeToClose`
    (`directions` sets the allowed directions). Set `touch-action` on the
    element to match.
  - A swipe or long press must not also click a link or button.
  - Hover-only behavior does not exist on touch. Tooltip shows on long
    press for buttons and links, and on tap for other content.
  - Tap targets should be at least 44px, except stacked navigation links like
    sidebar menu items, where 44px makes long lists too tall.
  - Tap targets must not overlap. When a target is bigger than what it
    shows (44px around a 32px avatar), the gap must be at least the
    overflow of both, also in dense themes. Checkboxes, radios and switches
    in a list keep a visible gap. To remove a gap on touch, change
    `row-gap` only, so horizontal options keep theirs.
  - Test overlap at the smallest sizes the props allow (`columnWidth={40}`,
    a 10% column width), not only the defaults. Tap the center of each
    neighbor and check that the neighbor got the tap. A bigger hit area
    must never cover the center of another target, and content (an input
    in a narrow header) must not grow over a neighbor.
  - Count only the fingers on your element: `targetTouches` or the touch
    `identifier`. `touches` has fingers on other elements too, so a
    second finger leaves a pressed state behind.
  - Put hover styles in `@media (hover: hover)`, or they stay after a tap.
    Give what can be tapped an `:active` style, as `global.scss` turns off
    the browser's own tap color.
  - Write it as `:active:not(#{$dragged})` (`src/_press.scss`), or iOS
    Safari shows it during a whole scroll. The element must be one of
    `PRESSABLE` in `src/touchDrag.ts`. In a list that scrolls, also use
    `@include press-delay`, so a finger that lands does not make the item
    blink. Not on buttons: a fast tap ends before the delay and shows
    nothing.
- Keyboard: follow the WAI-ARIA patterns. Escape closes things. Arrow keys
  move inside lists, grids and pickers.
- Focus:
  - Never take focus on mount, unless the user asked (`autoFocus`).
  - Clicking a text field must leave focus in the field, so the user can
    type. Move focus into a popup only when it was opened with the keyboard
    or its button.
  - When a popup or menu closes, give focus back to where it was.
  - What has focus must stay mounted while it works. Keep a "Try again"
    button, with `isPending`, until the request succeeds: show it on
    `lastError`, as `error` is `null` during the new try. Do not change the
    `key` around content from the app, as a link in it loses focus. Test that
    focus is still there during the request and after it fails again.
  - Content that is off screen must not be in the tab order (`inert`).
  - Show or hide a focus ring from the input that moves focus now, not
    from a pointer event earlier on the page (a Tab in an iframe sends no
    keydown to the page). Set and clear the mark on every focus arrival,
    including focus you give back. Do not pass `focusVisible: false` to
    `focus()`: the ring then stays hidden after the next key press. Test
    tap then arrow key, Enter then a swipe, Back to a nested view, and Tab
    in from an iframe.
- Closing:
  - Keep a popup's or sheet's content until its leave animation ends. Use
    a separate `open` boolean and keep the last data until the next open.
    Not `setEditing(null)` on close, and not `{isOpen && <Content />}`.
  - Remove helper elements when the closing animation has really ended,
    not when the state changes or the opacity rounds to 0. A cancelled
    transition can mean it opened again, so check that it is still closed.
    With no transition (`transition: none`) no end event comes, so clean up
    at once. Test a quick close and reopen, and a close with no animation.
- Cleanup (give focus back, clear timers, reset CSS variables) must run on
  every way out: a handler that throws (`finally`), a toast removed by the
  limit, mouse leave, unmount, an early `return`. Test these paths too.
  A popup that Ariakit keeps hidden in the DOM after it closes is not
  unmounted: stop its listeners, observers and timers when it closes
  (for example `ref={isOpen ? attach : undefined}`).
- Prefer Ariakit (already a dependency) for popovers, menus, dialogs, tabs
  and tooltips. It handles focus, Escape and ARIA for you.

### Data hooks

- `useQuery(get, deps)`: `get` must only fetch and return. Do not write to
  refs or state inside it. Use the returned `data`. The hook keeps the last
  data while a new request loads, and ignores old requests. With
  `{ keepData: false }` it only gives data for the current `deps`.
- A promise can be rejected with anything: a string, `0`, `null` or nothing.
  Do not use `if (error)` or `error != null` to know that it failed. When the
  type says `Error`, make one from the other values (`toError` in
  `src/useQuery.tsx`). Test with `Promise.reject()` and with a string. This is
  also for examples in the guides.
- `useStorageState(key, default)`: only values set by the user are saved.
  Until then the current default is used, so a changing default (like the
  system dark mode setting) is followed.
  Storage is read after hydration (`useSyncExternalStore` with a server
  snapshot of "nothing saved"), so server and browser render the same.

## Stories

- Stories live next to the component as `*.stories.tsx`. Every exported
  function is a story. `export const category = 'forms' | 'layout'` groups
  the page in the sidebar.
- The source code of each story is shown under it automatically
  (`src/storybook/storySourcePlugin.ts`). Do not wrap stories to show code.
- Make stories that teach: real use cases, a short intro, and controls the
  reader can change. `src/Layout.stories.tsx` is a good model:
  - a playground with controls and live code (`CodeBlock` from
    `src/storybook/StorySource.tsx`)
  - visual help, like stripes that show gaps and padding
  - recipes built from real components
- Story styles can go in a `*.stories.module.scss` next to the story. Use
  theme variables there too, so stories look right in every theme.
- Update or add a story when behavior or props change.
- Every button and field in a story must have a name.
  `src/storybook/storyNames.spec.tsx` renders all stories and fails when
  one has no name.

## Guides

- The guides at `/guides/<slug>` teach one task each, with short text and
  examples that run. `llms.txt` is the full guide. When you change
  something a guide tells about, update both.
- To add one, put its slug, title and description in `guides/list.ts`,
  make a file that exports `Content`, and add it to `guides/index.ts`.
  Give it a title that no component has, as tests and screen reader users
  find the sidebar links by name.
- Put an example in `guides/examples/` and show it with `Example`, which
  runs it and shows the same file as code (`?raw`). Import the library from
  `../../../index`, which is shown as `@devmoods/ui`. People copy it into an
  app with the version on npm, so do not use a prop that is not released yet.
- `guides/guides.spec.tsx` opens every guide and checks its links, code and
  names. The browser tests in `e2e/storybook` read `guides/list.ts` too.

## Testing

- Vitest with jsdom, setup in `src/setupTests.ts` (mocks `ResizeObserver`
  and `matchMedia`, which always returns `false`). Every test starts with
  these two mocks, so a test can replace them and does not have to put them
  back. To replace them for a whole file, use `beforeEach`, not `beforeAll`.
- Tests sit next to the code as `*.spec.ts(x)`, or in `__tests__/` folders.
- `src/formControls.conformance.spec.tsx` checks the rules under "API"
  the same way for every form field: ref, `className` and `style`,
  `disabled` and `readOnly`, form reset, handlers that prevent the
  default, label, hint and error, and unique ids. Add a new field there.
  A rule that does not fit a field goes in its `notApplicable`, with why.
- `src/overlays.conformance.spec.tsx` does the same for popups: Escape
  closes only the top one, focus goes back, it goes into a native
  `<dialog>` or `[popover]` it is opened from, and it keeps the
  `ThemeScope` and `lang` of that place. Add a new popup there.
- For a bug fix, write a test that fails before the fix. Check it by
  running the test against the old code. For a new feature, remove the new
  line and see the test fail. Do this for each test you add, not once for the
  change: remove the one listener, prop check or branch the test is about. When
  the test still passes, it is often one of these:
  - Something else did the work, like a render that Ariakit had waiting. Wait
    until all is quiet first (`settle` in `src/Backdrop.spec.tsx`).
  - The action did nothing: it rejected a promise that was already settled,
    or dragged a list to the side where it could not scroll. Check the state
    right before the action.
  - It checks only the end, like the URL, but the bug is on the way. For a
    swipe, measure where the page is while the finger is down.
  - It waits longer than the bug lasts. Do the next action from the event
    (`scrollend`), not after a fixed time.
- One scenario per test. Use `test.each` with a fresh render, not a loop or a
  second scenario that goes on from the first.
- A test must not need the tests before it. Run it alone with
  `-t "<name>"`, and run the whole file. Reset what the file or a module
  keeps, like a counter. A story keeps its state in the component, not in the
  module, or it is wrong the second time it opens.
- Put a blank line between setup, each action and its checks, also in browser
  tests. Do the same in code: between steps, and between helper functions
  inside a function.
  Lint checks some of this, and `pnpm lint --fix` adds those lines. It
  also fixes other rules, and that changes code, so look at the diff.
- Pick test data where the wrong code gives another result. A sort test on
  a column id that is also a row field passes without the column's own
  getter: use a computed id or `sort: (row) => -row.price`.
- Click what the user clicks: the `<label>`, not a hidden input. Test
  clicks with Shift, Ctrl or Meta in `e2e/next` in all three browsers, as
  Firefox handles modifier clicks on labels differently.
- Test what the user sees. A test that checks a class name, a token string
  or the text of a `.scss` file still passes when the screen is wrong. For
  sizes, gaps, computed styles, the top layer and what is on top, write a
  browser test in `e2e/next` or `e2e/storybook`. jsdom has no layout.
- Browser tests must not depend on speed. Do not count animation frames,
  and do not read a state after a transition may have ended. Set the
  animation time yourself, or record the state in the page when it changes.
- Touch in Chrome: two taps within about 300ms can merge into one gesture
  under load, so wait between them. In a drag, points off the screen are
  dropped, and a finger that lifts while it moves flings on: hold it still
  about 150ms before `touchEnd`.
- Use `userEvent` for clicks, typing and keys, like a user would
  (`const user = userEvent.setup()`, then `await user.click(...)`). With
  fake timers, use `vi.useFakeTimers({ shouldAdvanceTime: true })` and
  `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`, or
  `user.click` hangs.
  Use `fireEvent` only for gestures and events a user cannot make directly,
  like `transitionEnd`, `load`, `scroll` or drag and drop.
- The test output must have no warnings, such as `act(...)` warnings or
  duplicate keys. Vitest hides console output when an agent runs it, so
  check with `pnpm test --run --reporter=default --silent=false`.
- Ariakit updates some state after an event or the next paint. Wait for
  it (`await user.click`, `findBy…`, `waitFor`) instead of checking at once.
- jsdom is not a browser:
  - No layout: sizes are 0 and `scrollIntoView` is missing. Stub it with
    `Element.prototype.scrollIntoView = vi.fn()`.
  - Changing `process.env.TZ` in a test has no effect. Write date tests
    that hold in any time zone.
  - It reports itself as a touch device.
  - Use `fireEvent.pointerDown/Move/Up` with `pointerId` and `isPrimary`
    for gestures, and mock `performance.now` for speed.
  - No `checkVisibility`, so Ariakit finds nothing focusable. Stub it on
    the one element. A global stub in `setupTests.ts` breaks about 50 tests.
  - `getComputedStyle` resolves `var()` and `color-mix()` in values like
    `box-shadow`, so you can check theme variables on a child element.
- Coverage: thresholds are set to 100% in `vite.config.ts`, but they are
  not run in CI, and the whole repo is at about 80%. New and changed files
  should be fully covered. Check a file with:
  `pnpm vitest run <spec> --coverage --coverage.include=<file>`
- When the machine is busy, tests can time out or print `act(...)`
  warnings (often `ThemeGallery`, `Picker`, `Spreadsheet`, `ImageLightbox`,
  the Combobox overlay conformance test and `src/storybook/navigation`).
  Run those files alone before you assume a real failure. `pnpm test --run --maxWorkers=4 --testTimeout=60000` helps.
  Do not run `pnpm test` or a build while `pnpm test:e2e:storybook` runs.
- Server rendering: run `pnpm test:e2e:next` when a change can behave
  differently on the server or during hydration (first render, effects,
  `useMedia`, storage, dates, images, the theme `<style>`, exports or the
  build). It packs the library, builds a Next.js app with it and checks
  hydration in Chromium. Tests for open bugs are marked with `knownBug(…)`.
  When your fix makes one pass, remove the mark. CI runs it on every push,
  but it takes many minutes, so run it yourself before you push.

## Check it in a real browser

Tests do not show how things look or feel. Before you call UI work done:

- Open the story in the dev server, or drive headless Chrome over the
  DevTools protocol and take screenshots. For scratch screenshots a small
  `.mjs` that imports `chromium` from `@playwright/test`, run from
  `e2e/storybook`, is easier than raw CDP (element crops, scrolling). The
  CDP `clip` is in page coordinates: add `scrollX`/`scrollY`.
- Check the themes listed above, light and dark, and phone width with touch
  emulation (`Emulation.setTouchEmulationEnabled`).
- For taps use `Input.synthesizeTapGesture`. Plain touch events do not
  create clicks. For a long press send `Input.dispatchTouchEvent` start,
  wait 1 second, then end (`e2e/storybook/tests/touch.spec.ts`). A long tap
  gesture gives no click. For touch media queries, set `pointer: coarse` and
  `hover: none` with `Emulation.setEmulatedMedia`.
- Never use the iOS simulator. It is too heavy for this machine, and the
  user has to reboot it. For Safari focus and tap behavior use Playwright
  WebKit with `devices['iPhone 13']` from a scratch script (after one
  `pnpm test:e2e:next`, WebKit is installed). Chrome touch emulation does
  not focus a tapped `tabindex` element; WebKit does.
- Check what is visible, not only what is in the DOM. Ariakit keeps closed
  popups in the DOM with `hidden`.
- `pnpm test:e2e:storybook` checks every story in the canary themes with
  axe-core, sideways scrolling on a phone, field heights, touch gestures
  and 44px tap targets. Known problems are in
  `e2e/storybook/known-problems.json`. See `e2e/storybook/README.md`.

## Shipping

Before each commit:

1. `pnpm format`
2. `pnpm lint` and `npx tsc --noEmit -p .`
   `any` and `{}` are lint errors. Use a real type or `unknown`. When that
   breaks an app or the types, turn the rule off on that line and say why.
3. `pnpm test --run`. Check the exit code, not just the output. Only
   commit when it passes and prints no warnings (see Testing).
4. `pnpm check:docs` when you change public APIs or `llms.txt`.
5. `pnpm build` when you change exports or the build, and
   `pnpm build:storybook` when you change the storybook or `vite.config.ts`.

Before you push or open a PR, run `pnpm test:e2e:next` when the change
touches components, hooks, styles, exports, the build or the examples in
`llms.txt`. CI runs it on every push too, but a run takes many minutes, so
you find a failure faster on your own machine. NB! This takes a lot of resource so the machine may be severly slowed down. If you experience this kill the e2e test immediately and rely on CI. Do not wait it out. Run `pnpm test:e2e:storybook`
too when the change touches components, styles, themes or stories.

Commits:

- One fix or feature per commit. Keep unrelated changes out.
- Short title in the imperative ("Fix …", "Add …"). The body says what was
  wrong for the user and what changed.
- Check for uncommitted work from the user before you start, and never
  revert work you did not make.
- For visual changes, attach screenshots to the PR.

In a Hagos worktree:

- Do not post on GitHub yourself. `hagos ship` pushes, posts your replies
  and updates the PR text from `.hagos/pr.md`. Replies to PR comments go
  in `.hagos/pr-replies.json`.
- Never commit files in `.hagos/` (`pr.md`, `review-*.md`,
  `pr-replies.json`). The folder is ignored by git; do not force-add it.
- When your fixes make the PR title or body wrong, update `.hagos/pr.md`.
  Keep the PR text plain: short paragraphs, few headings and lists.
- When the branch is pushed, bring in main with `git merge origin/main`.
  Do not rebase. If you can not tell which side of a conflict is right,
  ask instead of guessing.
- Keep reviews independent. When you start a new review, do not tell the
  reviewer what an earlier one found.
- When a PR comment is handled, resolve it inline. When a comment is wrong
  or needs the user to decide, say so instead of changing code.

CI (`.github/workflows/main.yml`) runs lint, test, check:docs and build,
and `pnpm test:e2e:next` in jobs of its own, `e2e-next-part`. They run at the
same time, each with a part of the tests (`--shard`). The check `e2e-next`
passes when all parts have passed. All run on every push and on pull requests
from forks.
`postbuild.sh` checks the package types with `attw`. Never edit `dist/`.

When you change public behavior, say so in the commit message, and update
the docs that ship in the npm package (see below).

### Releases

Do not edit the version in `package.json` or run `npm publish` by hand.

`release.yml` and `publish.yml` call the reusable workflows `npm-release.yml`
and `npm-publish.yml` in devmoods/actions. Its README says how they work and
what they check. Only the inputs are here.

1. Run the Release workflow (`release.yml`) on `main` and pick `patch` (bug
   fixes) or `minor` (new features). Major versions are left out on purpose.
   Make that bump PR by hand, only when the user asks for it.
2. It opens a PR, "Release vX.Y.Z", that bumps the version and shows the
   release notes.
3. Merge the PR when CI passes. The Publish workflow (`publish.yml`) runs
   when `package.json` changes on `main` and the version has no tag yet.
   The `build` job builds and packs the package. The `publish` job waits
   for approval in the `npm` environment. Ask the user to approve it in the
   Actions tab. It then publishes the packed file to npm, and the `release`
   job creates the tag and the GitHub release. The notes are made from
   merged PRs. Bump PRs and PRs with the label `dependencies` are left out
   (`.github/release.yml`).

If Publish fails, merge a fix if the code needs one, and run Publish by hand
on `main`. It does not publish the same version twice, and it always tags the
published commit (the `gitHead` the build job writes into the package).
Running Release again updates the open bump PR.

Publish has no npm token. The npm package does not allow tokens at all, so
a leaked token can not publish. Only the `publish` job can log in to npm,
with npm trusted publishing. It is set up for the file name `publish.yml`
(the file in this repo) and the environment `npm`, so do not rename either.
Only `main` can deploy to the `npm` environment, so a workflow changed on
another branch can not publish.

The permissions in `publish.yml` are the most the whole called workflow can
use, also its `build` job, which installs and builds. So `npm-publish.yml`
must keep its own job permissions: `contents: read` on `build`, `id-token:
write` only on `publish`, and `build` only on `main`. Check this when you
move to a new version of devmoods/actions.

The `publish` job does not trust the `build` job. Before npm reads the packed
file, it checks the name, version and `gitHead`, that the rest of
`package.json` is the same as in the commit, and the files against `files`
in `publish.yml`: the top level and the entry points in `dist/` must be
there, and the rest of `dist/` can only be `.js` and `.d.ts` files. It can
not check the code in `dist/` or the text of `README.md` and `llms.txt`, so
a bad build dependency can still change those. When `files` or `exports` in
`package.json`, or the files the build makes, change, update `files` in
`publish.yml` too. `src/package.spec.ts` fails when the two do not match.

All actions and reusable workflows are pinned to a full commit SHA, with the
version in a comment. Update the SHA and the comment together. Use the same
version of devmoods/actions in both files.

Release pushes with the deploy key in the secret `RELEASE_DEPLOY_KEY`, so CI
runs on the bump PR. It also needs the repo setting "Allow GitHub Actions to
create and approve pull requests". devmoods/actions is private, so it must
allow access from repositories in the devmoods organization.

## Docs for app builders

Apps built with this library are often written by AI agents. They read
`node_modules/@devmoods/ui/llms.txt` and `README.md`. Both are published,
so they are part of the product:

- `llms.txt` is the full usage guide: rules, every component, recipes. When
  you add or change a public component, prop or hook, update it in the
  same commit.
- Every ` ```tsx ` block in `llms.txt` must be a complete module with
  its imports. `pnpm check:docs` type-checks them all against the source,
  and CI runs it. Never leave an example that does not compile.
- `pnpm check:docs` also fails when the guide does not name a component,
  hook or function that the package exports, in an example or in
  `backticks`. Explain it in the guide, or
  add it to `notInGuide` in `scripts/check-docs.mjs` when apps do not need
  it. It also fails when two examples export the same component name, or
  an example component with props has none in `e2e/next/docs-props.tsx`.
- `pnpm test:e2e:next` renders every example as a page, except a root
  layout that renders `<html>` (`src/llmsLanguage.spec.tsx` renders the
  one in the guide). An example that
  fetches on mount needs a route in `e2e/next/app/api/`, or the 404 fails
  the test. CI runs it on every push, but run it yourself first.
- Write the guide for a reader who has never seen the library: what to
  use, when, and the one way to do it. Keep the language plain.
- A value from a theme token is not fixed. Write "the theme's medium
  spacing (16px in the default theme)", not "16px".
- When you change behavior or a test, search the READMEs in `e2e/` and the
  comments near the change for the old claim. In comments, name the test or
  function; do not write "below" or "above".
- Before you commit, reread every sentence in `llms.txt` and the comments
  about what you changed, and check it against the code:
  - Edge cases: what happens during an animation (a view that is popping
    is still mounted, so pushing its key again keeps its state), and with
    the markup the guide allows (a sticky cell in a custom `Table`).
  - Types: if the code takes a string or a number, do not write "strings".
  - Numbers: when you change a budget or limit, update the comment that
    explains it (the gzip sizes in `scripts/check-tree-shaking.mjs`).
  - Claims: for each "always", "never", "until" and "stays", find a case
    where it is not true (a browser without the API, content that gets
    shorter, a page load, an iframe). Write the case, or claim less.
  - What a function does not do, when the name makes people think it does:
    `abort` stops the request, but not the `refetchInterval`.
- When a text is about building forms, also mention `@devmoods/forms`.
- Keep the README short. It points to the guide.

## Notes on this repo

- Run one browser test: `pnpm test:e2e:next tests/<file>.spec.ts
  --project=chromium` or `pnpm test:e2e:storybook -g "<test name>"`.
  Arguments go to Playwright, and both still build first. To rerun only the
  failed ones without a build: `cd e2e/storybook && pnpm exec playwright
  test --last-failed`.
- To run a changed test in `e2e/next` again without a build: `cd e2e/next &&
  TZ=Pacific/Kiritimati SSR_PORT=<free> pnpm exec playwright test
  tests/<file>.spec.ts`. It uses the last build, so a change in the library or
  in a page needs `pnpm test:e2e:next` first.
- To run `e2e/storybook` tests against `pnpm start`, without a build: a
  scratch config in `e2e/storybook` that spreads `playwright.config.ts`, with
  `webServer`, `globalSetup` and `globalTeardown` set to `undefined` and
  `use.baseURL` on the dev port. Run it with `-c <file>` and delete it after.
- To try one page of `e2e/next/app` without a Next.js build: a scratch Vite
  app that renders its `page.tsx`, with `@devmoods/ui` as an alias for
  `src/index.ts`. It has no server rendering.
- `page.goBack()` in Playwright skips history entries that no click made, in
  Firefox. Use `page.evaluate(() => window.history.back())` for them.
- CSS that loads late: Next.js waits for its CSS before it hydrates, so a slow
  file does not show the bug. Keep the stylesheets off with `media="not all"`
  (`e2e/next/tests/popup-late-styles.spec.ts`). Safari uses no stylesheet
  before all in `<head>` have loaded, but can run the script first, so
  `getComputedStyle` on mount can give the defaults.
- The build changes selectors, and the dev server does not. `:not(a, b)`
  becomes `:not(a):not(b)`, which is stronger, so another rule can win. Look
  at the rule in `dist/styles.css` when the order or strength matters.
- `pnpm build` (and so `pnpm test:e2e:next`) deletes `dist-storybook/`.
  Run `pnpm build:storybook` again before you run Playwright in
  `e2e/storybook` by hand.
- `src/index.ts` does `export *` from most files, `utils.ts` and
  `theme.tsx` too. Every `export` there is public, and `pnpm check:docs`
  fails on a new one. Put internal helpers in their own file, like
  `src/isPromiseLike.ts`.
- To see a token in every Storybook theme, write a throwaway
  `src/__probe.spec.ts` that imports `themes` from `src/storybook/themes`
  and logs it. Run it with `--reporter=default --silent=false`, then delete
  it. There is no `tsx` runner in the repo.
- To see what an app sees, `scripts/check-package-types.mjs` packs the
  library into a temp app (it runs in `pnpm build`). `pnpm check:docs`
  removes CSS imports before it type-checks.
- Safari on iOS 26 ignores `theme-color`. The notch color comes from a
  fixed or sticky element at the top, or else the page background.
  A visible `::backdrop` over the page (from an element left open in the
  top layer) keeps the old color. A region that is always open must hide
  its backdrop, like `.region::backdrop` in `src/Toast.module.scss`. A popup
  that dims the page must use `src/Backdrop.tsx`, which dims behind the notch
  too (`src/safariBars.ts`).
- To see the color Safari really picks for the notch, without a phone: load
  the page in a `WKWebView` in a small Swift script on the Mac, set
  `obscuredContentInsets`, and read `_sampledTopFixedPositionContentColor`
  with `value(forKey:)`.
- Other worktrees often hold the e2e ports (4310 and 4320). Run
  `SSR_PORT=<free> pnpm test:e2e:next` and
  `STORYBOOK_PORT=<free> pnpm test:e2e:storybook`. A killed storybook run
  can leave `vite preview` on its port: kill it by pid. Stop your own
  preview before Playwright starts its server.
- `e2e/next/app/layout.tsx` uses `locale="nb-NO"` with `texts={enTexts}`:
  dates and sorting are Norwegian, but the component texts are English.
  Look up English names in its tests ("1 to 2 of 2").
- The phone tap-target check counts problems per story page, so a new
  story can fail it. Run that story's phone test
  (`pnpm test:e2e:storybook -g "tap targets in <Story>"`), look at the targets
  it reports and fix them. Raise a count in
  `e2e/storybook/known-problems.json` only for a problem you measured and
  can not fix now, and say why in the commit.
- Keep pnpm stores out of the worktree, and never symlink this
  worktree's `node_modules` into another folder. pnpm rewrites the links,
  and Vitest follows a store's symlinks into the e2e projects (even under
  `.hagos`). To repair `node_modules`, run `pnpm install`.
- macOS here has no `shuf`. Pick at random with
  `python3 -c "import random; print(random.choice([...]))"`.

## Known open work

- The closed issue #9 says which features we chose not to add.

## Avoid

- Hand-editing `dist/`.
- Hard-coded colors, or `--colors-white` as a background.
- Taking focus on mount, or moving focus away from a field the user clicked.
- Behavior that only works with a mouse.
- Unrelated refactors in a focused change.
- Assuming storybook code is published. Check the exports.
