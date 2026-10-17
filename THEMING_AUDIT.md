# Theming audit

Date: 2026-10-17

## How it was tested

- Storybook (`pnpm start`) checked with the Chrome DevTools MCP.
- 58 pages (all components, form examples, home and login) in all 26 themes.
  Light themes were also checked in automatic dark mode. 47 runs in total.
- Popups opened and checked: DropdownMenu, DatePicker, TimePicker, Tooltip,
  Modal, Dialog, Toast.
- For each visible element the script checked:
  - background, text and border color is a theme variable value
  - light background inside a dark theme
  - text contrast against the background behind it (flag below 3:1)
- Screenshots were used to confirm each finding below.
- SCSS was searched for fixed colors and shadows.

Good news: no component has a stray white (or other off-theme) background in
the light themes or in the explicit dark themes (Tron Legacy, Terminal,
Synthwave, Blueprint, Noir).

## Findings

### 1. The `theme` page takes over the whole site

The `ExplicitDarkTheme` story in `src/theme.stories.tsx` renders its own
`ThemeProvider`. A nested `ThemeProvider` writes its variables to `:root`, so
the whole Storybook switches to the story theme on that page. With Tron Legacy
selected, the full site turns light.

### 2. Automatic dark mode (`convertToDarkTheme`) breaks colors

`src/theme.tsx`, `invertColor` and `convertToDarkTheme`.

- Only hex colors are converted. `oklch()`, `rgb()` and `hsl()` are left as
  they are. Aurora uses `oklch()`, so in dark mode the theme select and the
  sidebar filter input stay white on a black page.
- Hex colors inside shadows (Clay `formsShadow`, `shadows.*`) are not
  converted. Clay gets white glowing edges around inputs in dark mode.
- `on*` text colors (`onPrimary`, `onSuccess`, ...) are flipped, not computed
  again for the new background. Mid-tone colors stay mid-tone, so text and
  background get close:
  - SUCCESS badge in Brutalist dark: 1.02:1, Enterprise dark 1.38:1,
    Bubblegum dark 1.63:1.
  - Button text turns black on mid-blue primary in Default dark.
- Every color gets its lightness flipped. A light accent color becomes dark.
  Clay primary `#6c63ff` turns dark blue, links in tooltips get 1.4:1 to
  2.9:1 (Clay, Retro OS, Comic dark).
- Tooltip background `#303538` is flipped to light gray. The tooltip becomes a
  light box in dark mode.

### 3. `--colors-white` used as text on primary

`Calendar.module.scss` (selected day, range) and `TimePicker.module.scss`
(selected option) use `--colors-white` for text on `--colors-primary`.
`--colors-on-primary` exists for this. In Clay and Comic dark the selected
hour and minute are black on dark blue (1.37:1).

### 4. `--colors-white` used as surface

`Slider.module.scss` (thumb) and `RadioGroup.module.scss` (dot ring, segmented
control) use `--colors-white` as a surface color. It should be
`--colors-surface`, so themes that set a non-white surface work.

### 5. Low contrast text in all themes

- `dmk-text-muted` uses `gray-40`: about 2.5:1 on white. Seen on home page,
  DropdownMenu and more.
- Divider title (`gray-40`), Calendar days outside the month (`gray-40`).
- Input adornments use `formsTextPlaceholder`, which defaults to `gray-40`
  (2.43:1). Also placeholders and FileInput hints.

### 6. Rating stars hard to see

Empty stars use `gray-30`: 1.47:1 on white. Non-text UI needs 3:1.

### 7. Fixed shadows

Tooltip, DropdownMenu, Combobox, DatePicker, TimePicker and Modal use fixed
`rgba(...)` shadows. Themes can not change them, so for example Brutalist hard
shadows do not reach menus and popups. They should use `--shadows-elevation*`.

### 8. Storybook only: code highlight not themed

`src/storybook/form-examples/JSONPreview.tsx` imports the fixed Prism theme.
On dark themes some tokens are 2.2:1. Not part of the published package.

## Checked, no change needed

- **Gray scale used directly in components** (Tabs, Avatar, Badge, Table,
  Modal, ...). The gray scale means "05 is near the surface, 95 is near the
  text". Dark themes like Tron reverse it on purpose, and dark mode does the
  same. So this works.
- **Logo** uses `gray-80` and `white`. It is an inverse block on purpose, so it
  is light in dark themes.
- **Backdrops** in Modal, ImageLightbox and ResponsiveSidebarApp are fixed dark
  overlays. That is correct in both light and dark mode.
- **Low contrast input text** in Enterprise, Synthwave and Fjord is disabled
  inputs. Disabled controls do not need to meet contrast rules.
- **Alert, Toast and form error colors** use `color-mix()` with theme
  variables. They follow the theme.

## Not covered

- Combobox popup (did not open from the script).
- Hover and focus states.

## Status

| #   | Finding                          | Status |
| --- | -------------------------------- | ------ |
| 1   | `theme` page takes over the site | Fixed  |
| 2   | Automatic dark mode              | Fixed  |
| 3   | White text on primary            | Fixed  |
| 4   | White as surface                 | Fixed  |
| 5   | Low contrast muted text          | Fixed  |
| 6   | Rating stars                     | Fixed  |
| 7   | Fixed shadows                    | Fixed  |
| 8   | Storybook code highlight         | Fixed  |

## Fixes

1. `ExplicitDarkTheme` story sets the theme variables on the preview element,
   not with a nested `ThemeProvider`.
2. `convertToDarkTheme`:
   - reads hex, `rgb()`, `hsl()` and `oklch()` colors, and the colors inside
     `color-mix()`. Output is hex.
   - in shadows and gradients, dark colors stay and light colors become dark.
   - saturated colors (accents) never get darker, and get lighter until they
     are readable on a dark surface (luminance 0.175 or more). Light tints
     (lightness over 75%) and grays are still flipped.
   - `on*` colors, `baseText` and `selection.text` are picked again for the
     new background.
   - a dark tooltip and a dark header (`base`) are kept as they are.

   `createTheme` also reads `rgb()`, `hsl()` and `oklch()` colors when it
   picks text colors (`onPrimary`, ...) and checks for a dark surface. Before,
   only hex was read, so for example Aurora's `oklch()` success badge got white
   text (2.66:1).

3. Calendar and TimePicker use `--colors-on-primary` on primary.
4. Slider thumb and RadioGroup toggle group use `--colors-surface`. The radio
   dot ring uses `--colors-forms-background`.
5. `dmk-text-muted`, Divider title and Calendar outside days use `gray-50`.
   Default `formsTextPlaceholder` is `gray-50` on light surfaces (was
   `gray-40`).
6. Rating empty stars use `gray-50`.
7. Tooltip, DropdownMenu and Combobox use `--shadows-elevation1`. DatePicker,
   TimePicker and Modal use `--shadows-elevation2`. The default theme looks
   a little different, since these values are not the same as the old ones.
8. `JSONPreview` colors come from the theme. The Prism CSS is no longer
   imported.

Found in the second run:

- Alert text mixed 50% theme text into the alert color. With a bright yellow
  warning (Retro OS) that gave 2.5:1. It is now 70%.

Tests for the new dark mode code are in `src/theme.spec.tsx`.

## After the fixes

The full audit was run again (47 runs). The `theme` page keeps the selected
theme, and no component has a light background in a dark theme. What is left
comes from color values in the Storybook themes in
`src/storybook/themes.tsx`, not from components:

| Theme                            | Colors                                            | Contrast  |
| -------------------------------- | ------------------------------------------------- | --------- |
| Editorial, Bubblegum, Enterprise | `formsTextPlaceholder` (placeholders, adornments) | 2.2–2.6   |
| Retro OS, Clay                   | `gray-50` on their gray surface (muted text)      | 2.97–2.99 |
| Clay                             | `danger` on surface (text button)                 | 2.82      |
| Retro OS dark                    | `linkText` on the gray code block                 | 2.29      |

These can be fixed by changing those theme values, if wanted.
