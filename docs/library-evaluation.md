# Library evaluation

Date: 2026-12-03 · Audited commit: `41455e1`

An evaluation of `@devmoods/ui` across all component areas, hooks, theming,
build/packaging, SSR/hydration, and documentation, answering **"Is this a good
component library, and what does it take to reach 5/5?"**

## Verdict

**Yes — 4 / 5 overall.** For a React 19 library maintained without a large
design-system team, `@devmoods/ui` punches well above average. Its build and
packaging discipline, SSR/hydration testing, CSS architecture, touch/mobile
ergonomics, and AI-ready documentation (`llms.txt`) are stronger than many
widely used open-source libraries.

What holds it back from 5/5 is **unevenness between newer and older
primitives**, plus a concrete set of **accessibility, `readOnly`/`disabled`,
and edge-value bugs** (61 issues filed as `#175`–`#235`, alongside the 7
remaining locale/RTL issues `#166`–`#172`; `#164` and `#165` landed on `main`
after `41455e1`).

## Strengths

- **Build, RSC, and packaging**: `rollup.config.js` emits
  `preserveModules: true`, and `postbuild.sh` enforces `'use client'`
  boundaries (`scripts/check-use-client.mjs`) and tree-shaking
  (`scripts/check-tree-shaking.mjs`). It also runs `attw --pack .` to check
  package exports/types, though `postbuild.sh` ends with `exit 0` so `attw`
  failures are currently advisory rather than failing the build.
- **Real SSR & hydration tests**: `e2e/next/` runs Playwright against a built
  Next.js app for hydration, no-JS behavior, timezone mismatches, images,
  storage, tables, and spreadsheet. `useStorageState` and `Calendar` use
  `useSyncExternalStore` cleanly, and responsive props compile to CSS via
  `responsiveCss` / `responsiveToggle`.
- **Theming & CSS craft**: `src/global.scss` uses `@layer dmk.reset, dmk.base;`
  (with `cascade-layers: false` in PostCSS so specificity is not inflated).
  Component styles consistently use theme custom properties and `color-mix()`
  across ~30 themes with contrast-aware derived tokens (`dangerText`,
  `focusRing`, `onPrimary`). No `--colors-white` surfaces or off-theme
  component fills turned up in component SCSS, with deliberate literal-color
  exceptions only for photo/overlay chrome (`ImageLightbox.module.scss`
  white/black controls and scrim; `rgba(0, 0, 0, ...)` backdrops/shadows in
  `Modal.module.scss`, `Picker.module.scss`,
  `ResponsiveSidebarApp.module.scss`, and `Slider.module.scss`).
- **Mobile & touch ergonomics**: `touch-action: manipulation`,
  `-webkit-user-select: none`, `@media (hover: hover)` with `:active` states,
  `@media (pointer: coarse)` 16px inputs to prevent iOS zoom, 44px tap targets,
  velocity-matched swipe physics (`useSwipeToClose`, `useSwipeMonth`), bottom
  sheets, and touch-aware `Popover`/`Tooltip`.
- **Standout complex components**: `Spreadsheet` (incremental Tarjan formula
  engine + virtualized 100k-row grid), `Table`/`SmartTable` (cached
  locale-aware sorting), `ConfirmProvider` (React 19 StrictMode/Suspense-safe),
  `ImageLightbox`, and `PullToRefresh`.
- **Tests & docs**: ~1,970 Vitest tests at `41455e1`, 0 `oxlint`
  warnings/errors, 0 `tsc` errors, and `llms.txt` whose `tsx` examples are
  type-checked in push CI (`.github/workflows/main.yml` runs `pnpm run
  check:docs` before `pnpm run build`, though `pnpm build` itself does not run
  it) and rendered in `pnpm run test:e2e:next` on pushes to `main`.

## Structural weaknesses

1. **Dependency hygiene** (`#175`): `@types/react` and `@types/react-dom` are
   in `dependencies` instead of `devDependencies` in `package.json`, which can
   introduce duplicate React type trees in consumer apps.
2. **New vs. older primitives**: Newer code (`Grid`, `Card`, `Spreadsheet`,
   `Confirm`, `useForkedRef`, `useStorageState`) is consistently solid, while
   older/smaller primitives (`Form`, `Spacer`, `Accordion`, `Rating`,
   `DropdownMenu`, `Combobox`, `useMutation`, `useThrottle`, `useCycle`,
   `useInterval`, `useTableRowSelection`) have dropped props, stale closures,
   or missing tests.
3. **CSS module blind spots in jsdom**: Vitest proxies CSS module class names,
   so missing rules (`.hasError` in `Form.module.scss`, error border in
   `Switch.module.scss`, missing WebKit focus ring in `Slider.module.scss`,
   missing `:focus-visible` on `Modal`'s close button) pass unit tests silently.
4. **Locale & RTL**: Remaining work tracked in `#166`–`#172` (`#164` and `#165`
   landed on `main` after `41455e1`).

## Area scorecard

| Area                            |  Score  | Summary                                                                                                                                                    |
| ------------------------------- | :-----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Build, RSC, SSR & Docs          | **4/5** | Strong build/export/doc checks; two gaps: `@types/react` in `dependencies` (`#175`) and `postbuild.sh` swallowing `attw --pack .` exit codes via `exit 0`. |
| Spreadsheet                     | **4/5** | Impressive formula engine and virtualization; minor formula-UX and `VLOOKUP` edge cases (`#222`–`#225`).                                                   |
| Theme & i18n                    | **4/5** | Strong SSR dark mode and token design; a few dark-surface and contrast edge cases (`#226`–`#229`, plus `#166`–`#172`; `#164`/`#165` fixed on `main`).      |
| Overlays & Gestures             | **4/5** | Solid Ariakit base and mobile physics; subtle pointer/timer cleanup bugs (`#201`–`#205`).                                                                  |
| Calendar & DatePicker           | **4/5** | Great hydration, swipe, and keyboard grid; `DatePicker` `disabled`/`readOnly` and `onBlur` click loss (`#187`–`#191`).                                     |
| TimePicker                      | **4/5** | Clean theming and 101 tests at `41455e1`; `min`/`max` keyboard picking and `readOnly` bugs (`#192`–`#196`).                                                |
| Picker, Combobox & DropdownMenu | **4/5** | Strong `Picker` (minor `PageDown`/`PageUp` and sheet `aria-labelledby` bugs); `DropdownMenu` and `Combobox` need polish (`#197`–`#200`).                   |
| Layout & Shells                 | **4/5** | Strong new primitives (`Grid`, `Card`, `Text`); older `Tabs`, `Accordion`, `Spacer`, `Stack`, and mobile drawer gaps (`#206`–`#211`).                      |
| Media & Feedback                | **4/5** | Strong `ImageLightbox`, `PullToRefresh`, `Sparkline`; `Avatar`, `CircularProgress`, `ShareButton` edge cases (`#212`–`#215`).                              |
| Table                           | **4/5** | Great sorting engine; `total={NaN}` crash and `useTableRowSelection` edge cases (`#216`–`#221`).                                                           |
| Basic Forms                     | **4/5** | Consistent API and theming; `Legend`, `RadioGroup` `name`, `Button as="a"`, `SearchInput`/`FileInput` gaps (`#176`–`#181`).                                |
| Hooks & Utils                   | **4/5** | Strong newer hooks (`useStorageState`, `useForkedRef`); `useMutation` stale closure and older timer hooks (`#230`–`#235`).                                 |
| Numeric Forms                   | **3/5** | Strong `OtpInput` and `Money`; `NumberInput` `currentTarget`, `Counter` `readOnly`, uncontrolled `Rating`, and `Slider` focus ring (`#182`–`#186`).        |

## Suggested fix order

All issues below were confirmed with failing Vitest tests on `main`, except the
manifest issue (`#175`) and CSS-only checks (`#181`, `#185`, `#191`, `#203`,
plus the CSS token parts of `#199`) verified directly from source.

### Phase 1: High-severity crashes, accessibility & broken interactions (18 issues)

- `#175` — `package.json`: move `@types/react` and `@types/react-dom` out of `dependencies`
- `#182` — `NumberInput`: synthetic `onChange` has `currentTarget === null`, crashing `useInputState`
- `#216` — `usePaginationControls`: crashes with infinite re-render loop when `total` is `NaN`
- `#230` — `useMutation`: permanently captures a stale `mutationFn` closure
- `#176` — `Legend`: renders `<div>` instead of `<legend>`, leaving `FieldSet` unnamed
- `#177` — `RadioGroup`: omitting `name` leaves child radios unnamed, breaking arrow-key navigation
- `#183` — `Counter`: ignores `readOnly` on `+/-` buttons and `Arrow`/`Home`/`End` keys
- `#184` — `Rating`: uncontrolled `<Rating />` cannot be selected when clicked and renders all stars filled
- `#185` — `Slider`: strips focus outline with no focus ring in Chrome, Edge, or Safari
- `#187` — `DatePicker`: ignores `disabled` and `readOnly` on the calendar toggle and popover
- `#188` — `DatePicker`: commits typed text on blur before calendar day clicks complete, losing clicks
- `#192` — `TimePicker`: 12-hour mode with afternoon-only `min` disables all hours/minutes and traps keyboard users
- `#193` — `TimePicker`: keeps disabled option selected under `min`/`max` so `Enter`/`Space` on focused valid option does nothing
- `#194` — `TimePicker`: ignores `readOnly` on the popover and clock button
- `#197` — `Picker`: `PageDown`/`PageUp` get stuck on disabled options and compute out-of-bounds indices
- `#201` — `Tooltip`: swallows subsequent keyboard or mouse activation after a touch long-press without click
- `#206` — `Tabs`: disabled `Tab` breaks arrow-key navigation in `TabList`
- `#207` — `ResponsiveSidebarAppLayout`: leaves background content interactive (not `inert`) while mobile menu is open

### Phase 2: Medium-severity bugs (38 issues)

- **Forms & Numeric**: `#178` (`Button as="a"`), `#179` (`SearchInput` `readOnly`), `#180` (`FileInput` disabled drag & `accept="*/*"`), `#181` (`Form`/`Switch` error CSS), `#186` (`Slider` form reset & `min === max`)
- **Calendar & TimePicker**: `#189` (`DateRangeCalendar` `autoFocus` & stale day nav), `#190` (`Calendar` clear-and-restore), `#195` (`TimePicker` `Enter` form submit & `preventDefault`), `#196` (`TimePicker` `min`/`max` seconds & invalid `step`)
- **Picker, Combobox & DropdownMenu**: `#198` (`Picker` sheet `aria-labelledby`), `#199` (`DropdownMenu` portal, text color & `--colors-danger-text`), `#200` (`Combobox` empty listbox & duplicate Create)
- **Overlays & Gestures**: `#202` (`Toast` stuck paused on outside release), `#203` (`Modal` close button `:focus-visible`), `#204` (`usePopoverPosition` left-edge clamp), `#205` (`useSwipeToClose` cross-axis timer & `pointerCancel`)
- **Layout & Shells**: `#208` (`ResponsiveSidebarAppLayout` Escape `defaultPrevented`), `#209` (`Stack` shorthand `padding`/`margin` order), `#210` (`Spacer` drops props/ref), `#211` (`Accordion` Fragments/wrappers)
- **Media & Feedback**: `#212` (`ShareButton` outer form submit), `#213` (`CircularProgress`/`ProgressBar` clamping & `NaN`), `#214` (`Avatar` `fit="cover"` & `onError` initials), `#215` (`ImageLightbox` dialog accessible name)
- **Table**: `#217` (`PaginationControls` `page <= 0` / `limit <= 0`), `#218` (`SmartTable` null/undefined `id` keys), `#219` (`Table` `numColumns` with `colSpan`/multi-row headers), `#220` (`useTableRowSelection` duplicates/unavailable IDs)
- **Spreadsheet**: `#222` (formula click-to-insert after space), `#223` (name box scroll past `columnCount`), `#224` (`VLOOKUP` error needle & fractional col index)
- **Theme**: `#226` (`ThemeProvider` `color-scheme`/`data-mode` for dark themes), `#227` (`selection.text` contrast on light primaries), `#228` (unitless `0` on border/form length tokens)
- **Hooks**: `#231` (`useQuery` `refetch` with repeating `performance.now()`), `#232` (`useCycle` empty array & shrink), `#233` (`useThrottle` early timeout drop), `#234` (`useInterval` `null` type & `NaN`/`Infinity` loop)

### Phase 3: Low-severity polish (5 issues)

- `#191` (`Calendar` outside-month text color cascade)
- `#221` (`createCompare` `Infinity` tie-breaker)
- `#225` (`Spreadsheet` controlled rejected undo & status bar unmount jump)
- `#229` (`ThemeProvider` `meta[name="theme-color"]` for `oklch()`)
- `#235` (`useCopyableText` restart timeout on consecutive copies)

_(Plus `#166`–`#172` for remaining locale and RTL support; `#164` and `#165`
landed on `main` after `41455e1`.)_
