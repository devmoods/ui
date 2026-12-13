# Would I build an app with @devmoods/ui?

**I'd shortlist it for a React 19.2 admin app.** The invoice list convinced
me. I'd try an edit form with our validation code before adopting it across
the app. I'd pass on it for a product that needs right-to-left navigation,
which the [guide](llms.txt) explicitly rules out.

## First impression

The [README](README.md) opens with “All of the lights” and instructions
for an AI agent. The demo opens with a component count, lines of code and
a sign-in prompt. Neither showed me the best reason to pick this library.

I found it by combining **Setup**, **App shell** and **Tables** from the
guide. With 42 sample invoices I had a sortable, paginated screen with a
collapsing sidebar, Norwegian pagination and system dark mode. At 390px I
could sort by amount with a tap. In the [product list](src/Table/Table.stories.tsx)
I could search by SKU, get an empty state, filter to items in stock and
press Escape to return focus to the filter button. Those are details I
normally have to wire up myself.

The default look is quiet enough to put my own brand on. The dark text,
white fields and generous spacing made the flight search easy to scan.
Switching the same form to Retro OS, Tron Legacy and Wall Street showed
how much the theme controls, down to the field edges and density. I'd
keep that live switcher.

**My first change would be to put one working screen on the front page.**
Link to it from the README above the agent instructions. Let me search
the products, open Edit, change a price, save and see the row update.
Today the Edit button has no handler. At 390px the sticky name column
took 200 of the table's 318 visible pixels, with Edit at the far end.
Make the product name open the editor too. That one example would show
how tables, forms, dialogs, feedback and phone navigation fit together.

## What I'd fix before adopting it

### 1. Make the number field safe for shared form handlers

I passed the same `ChangeEventHandler<HTMLInputElement>` to `Input` and
`NumberInput`. Both compiled. Calling `event.currentTarget.checkValidity()`
worked for the customer name and threw a TypeError when I entered the
amount. [NumberInput](src/NumberInput.tsx) constructs a target with only
`name` and `value` and casts the event to a React change event.

The conversion itself is useful. In `nb-NO`, entering `1,5` gave me
`"1.5"` in the callback and `"1,5"` in `FormData`, as documented. Keep
that behavior for existing callers. Document the limited event now. A
narrower callback type could break shared handlers at compile time, so
include a migration example when changing it. Today I'd use the input ref
for DOM validation and the callback value for the API.

### 2. Check the quick start against the package as shipped

I copied the README's signup example into a plain TypeScript 7.0.2 React
project using bundler resolution, `noUncheckedSideEffectImports` and no
ambient CSS declarations. Both CSS imports failed with TS2882. The app
bundled and ran, and declaring just `@devmoods/ui/global.css` and
`@devmoods/ui/styles.css` made the type check pass.

The [docs check](scripts/check-docs.mjs) strips these imports and checks
against source. Ship declarations for both [CSS exports](package.json)
and compile this example unchanged against the tarball. Put the React
and React DOM 19.2 minimum, the `react-icons` peer and a note about
loading the demo fonts alongside the install command.

I'd also show the cost of that first screen. I bundled the signup module
with esbuild, enabled minification and excluded peer dependencies. After
gzip I measured 21 KiB of JavaScript and 23.5 KiB of CSS. The
[bundle checks](scripts/check-tree-shaking.mjs) cover individual JavaScript
imports. The two shared stylesheets matter just as much for a small app.

## Where the demo lost me

| What I tried                                                                                                                                                     | What I'd change                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I searched for `SmartTable`, `TableFilterPanel` and `DateRangeCalendar`. All three returned an empty list.                                                       | Index the public names alongside the [story filenames](src/storybook/App.tsx). Route the first two to Table and the third to Calendar.                                   |
| I chose **Phone layout**. The component menu disappeared even after a reload.                                                                                    | Keep a component picker in both layouts. Today I have to switch back to **Desktop layout** to browse.                                                                    |
| I opened **View source** on ProductList. The [snippet](src/storybook/storySourcePlugin.ts) omits imports, `products` and `productSorting`.                       | Offer a complete, checked example using public imports next to the story source. Start with the invoice example from the guide.                                          |
| I picked a look from the 45 gallery cards. Home says everything is in the npm package, but the [preset definitions](src/storybook/themes.tsx) live in Storybook. | Label them as examples and let me copy the `createTheme` settings and font names for the selected look.                                                                  |
| I blocked the Spreadsheet story chunk and opened Button. The page stayed blank.                                                                                  | [The demo](src/storybook/App.tsx) requested all 68 story modules and waited for them together. Load the selected page independently and show a retry action if it fails. |

## Two checks I'd keep for the pilot

- **Touch.** In the [booking cards](src/Calendar.stories.tsx), days were
  about 40.6px wide. A point 21px right of the selected day's center hit
  the next day. Reduce nested padding to give the grid 308px for seven
  44px targets. This is already in the [known problems](e2e/storybook/known-problems.json).
- **Dark mode.** The [browser test](e2e/storybook/tests/helpers.ts)
  emulates a dark system. In a fresh context the default theme still had
  `data-mode="light"` and a white surface. [Storybook](src/storybook/Root.tsx)
  enables switching but omits `respectDefaultDarkMode`. Activate the switch
  and assert the mode before scanning. The guide's provider followed the
  system correctly.

Reviewed commit `8a1470b` using a local package build and Chromium at
1280px and 390px with touch emulation on the latter. External fonts were
blocked. Targeted axe scans of ten story pages in both light and verified
dark mode found no violations. This sample didn't include a screen reader
or a physical phone.
