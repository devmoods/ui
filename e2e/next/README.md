# Next.js and server rendering tests

A small Next.js app that uses `@devmoods/ui` the way an app does, and
Playwright tests that check server rendering (SSR) and hydration in
Chromium. Some of them also run in Firefox and WebKit: the lists are in
`playwright.config.ts`.
Background: issue #16.

```sh
pnpm test:e2e:next            # from the repo root: everything, in one command
pnpm test:e2e:next -g Image   # arguments go to `playwright test`
```

`scripts/test.sh`:

1. builds the library (`pnpm build`) and packs it (`pnpm pack`) into
   `.pack/`, so the app uses the real `exports`, `dist/` and the
   `'use client'` banners, not `src/`
2. installs the app (its own pnpm project, not part of the library)
3. makes one page per ` ```tsx ` example in `llms.txt`
   (`scripts/gen-docs.mjs`). A root layout example, which renders `<html>`,
   gets no page, but is still type-checked
4. runs `next build`, then the tests against `next start`

Run it when you change something that can behave differently on the server:
rendering during the first render, effects, `useMedia`, storage, dates,
images, the theme `<style>`, exports or the build.

CI splits the tests over some machines (`e2e-next-part` in
`.github/workflows/main.yml`). To run the same tests as part 2 of 4:
`pnpm test:e2e:next --shard=2/4`.

To run again without building the library: `cd e2e/next && pnpm build && pnpm test`
(with `TZ=Pacific/Kiritimati`, see below).

## What is tested

- `next build` passes, so every page prerenders. A Server Component page
  renders library components and calls `@devmoods/ui/format` (#17). The
  root layout is a Server Component that renders `ThemeProvider`.
- `tests/hydration.spec.ts`: each page hydrates with no console error or
  warning, and no uncaught error (like React error #418). This covers all
  `llms.txt` examples, also with the browser on another day than the
  server, a page with most components (`/kitchen`), a Suspense
  streaming page and a Pages Router page. `/links` is a Server Component
  that uses the `LinkButton` example (`as={Link}` in a `'use client'`
  file). The Pages Router page sets its title with `next/head`.
- `tests/no-js.spec.ts`: what the user sees before JavaScript, with
  JavaScript turned off: the theme in light and dark mode (#18), images
  (#30) and the phone layout at 390px (#22).
- `tests/storage.spec.ts`: values saved in `localStorage` (#19), a saved
  dark mode choice before hydration (#38).
- `tests/navigation-stack.spec.ts` covers edge swipes on a phone, including
  nested stacks, chart scrubbing, wide content, pending Back requests
  with and without motion, portaled dialogs and sheets covered mid-drag.
  Swiping the outer view hides the inner view's focus ring until the
  next key, even if the swipe is cancelled.
- `tests/navigation-stack-swipe.spec.ts`: a swipe back that can start anywhere
  on the page. The page under follows the finger and the curve in both
  directions, and half the width decides. A `ListGroupItem` with actions
  opens and closes further in, and goes back from the edge, also when it is
  open. Charts, carousels and text fields keep their own drags, and a finger
  that shakes still scrolls. The stack stays over the keyboard, also when it is held at
  the bottom, and the focused field stays over a sticky bar. Also when iOS
  has moved the page: then a chat that starts at its end scrolls, two fingers
  can zoom, and a drag that would move the page is stopped.
- `tests/stack-history.spec.ts`: `createStackHistory` in all three browsers.
  Back, Forward and reload keep the pages, a link has the pages above it,
  and a Back that is turned around slides in again. Forward shows the pages
  Back goes to, also when one below was replaced. On the home screen of an
  iPhone, which the test fakes, all pages are in one entry until a plain link
  makes another.
- `tests/navigation-stack-focus.spec.ts` checks focus in nested stacks in
  Chromium and WebKit. After tapping Back, the inner view shows a focus
  ring only when you press a key. Tapping the view hides the ring again.
  Tabbing into the stack from an iframe shows the ring immediately. A tap in
  a text puts the cursor there, also when iOS is asked to keep the page still.
- `tests/dates.spec.ts`: `Calendar` and `DateRangeCalendar` with the server
  in another time zone, and a prerendered page opened on a later day (#20).
  A month where summer time starts at midnight, in Cairo, has all its days,
  and the day that Samoa skipped has an empty place. The page follows the
  machine to a new time zone.
  The popups of `DatePicker` and `DateRangePicker` fit a 320px phone.
- `tests/images.spec.ts`: `Image` with a broken `src` (#31).
- `tests/bitmap.spec.ts` switches records in a query that returns an
  `ImageBitmap` and refetches a cached bitmap in all three browsers.
- `tests/audio-buffer.spec.ts` checks that a query returns the new
  `AudioBuffer` after switching records in all three browsers.
- `tests/input.spec.ts` checks that a growing reply keeps the caret visible
  and the page or panel in place in all three browsers. It also checks that
  an unlimited field starts at the requested number of rows, and that a
  growing field has no resize handle (no field has one on a touch screen).
- `tests/refetch-interval.spec.ts`: the `ImportStatus` example in
  `llms.txt` loads again until the job is done, keeps the data when a
  request fails, and loads at once when the network is back.
- `tests/relative-time.spec.ts`: a prerendered `RelativeTime` is
  corrected after hydration, also in another time zone than the server.
- `tests/times.spec.ts`: `TimePicker` in locales that write 12 hours in
  different ways. The server text is the same as in the browser (#165).
  It also checks picker widths, room for sheet controls, a time popup in a
  short visual viewport, and that the popups of `DatePicker` and
  `TimePicker` stay open while a finger scrolls the page. The focused time
  stays in view then, a time typed after such a scroll is saved, and the
  picker opens by the field when its element is replaced. The phone tests in
  `tests/picker.spec.ts` also resize the window with the time field focused
  in Chromium and WebKit.
- `tests/date-time.spec.ts`: `DateTimePicker` in Chromium and WebKit. The
  date and the time are side by side on a phone, and under each other on a
  320px one. A form sends the date and time that were tapped, and is not
  sent with only a date. The clear button drops typed text, and a form
  that is sent saves it first, also with focus in a popup. When the clocks
  change, a time that does not exist is refused, and one that comes twice is
  the one that `min` and `max` allow.
- `tests/form-values.spec.ts`: `DatePicker`, `TimePicker`,
  `DateRangePicker`, `NumberInput` and `Counter` in a search form without
  state, in all three browsers. The form sends dates, times and numbers in a
  fixed format, also before JavaScript has loaded, right after a reset, and
  with typed text that is not saved yet, or was typed while the page loaded.
  A one-time code and a search typed then are kept too.
  It also checks a canceled checkbox or switch click followed by a normal
  click or a synchronous form reset. If the app cancels the change and
  updates `checked`, the next click, accessible state and form follow it.
  For `Rating` and `ThemePicker` it checks a canceled label click that
  selects a third option, with and without stopping propagation, followed
  by an accepted click on the same label.
- `tests/field-layout.spec.ts` checks touch targets, slider feedback,
  multi-touch release, slow and fast pulls, native scroll handling, taps
  and fill drags in narrow spreadsheet columns, disabled checkmarks, RTL
  ratings and fields without `:has()`.
- `tests/file-input.spec.ts` picks and drops files over the limits of a
  `FileInput`, and checks that a form sends only the ones that fit. Runs in
  Chromium, Firefox and WebKit.
- `tests/upload-list.spec.ts` checks the pictures in an `UploadList`, where
  focus goes when a file is removed or tried again, the tap area on a photo,
  and that an empty list makes no gap. It also checks that focus stays
  on the file field when the app moves it there after removing the last
  file. Runs in Chromium, Firefox and WebKit.
- `tests/content-layout.spec.ts` checks footer buttons, nested lists and
  tables, dense alerts, long hero text and bars in forced colors.
- `tests/header-actions.spec.ts` keeps header actions on one row on a phone.
- `tests/header-scroll.spec.ts` checks that the sidebar layout header slides
  away on scroll down on a phone and comes back on scroll up, and that it
  stays with keyboard focus, with an open popup and on large screens, in
  Chromium and WebKit. A Modal that locks the page on iOS leaves it as it
  was, and brings it back when it made the page fit the screen. After a
  page lock, a smooth scroll back leaves it as it was, and a page that is
  not scrolled back shows it at the top. A header in a `<header>`, after a
  hidden element, moves too.
- `tests/mobile-menu.spec.ts` checks focus and theme styles in the mobile
  drawer in Chromium and WebKit. It covers mounted dialogs, also one beside
  the layout, confirmations, action sheets, late toast providers and changes
  to inert controls. It checks the styles that keep a finger from scrolling
  or bouncing the drawer sideways, and in Chromium that a swipe on an item that is too wide
  closes it. It also checks disabled commands in Chromium and resizing the
  command list as the highlighted option disappears. A section heading is
  not pressed at once when a finger lands, nor during a swipe, and Space
  presses it after.
- `tests/sidebar-safari-bars.spec.ts` checks the colors behind Safari's bars
  during a menu slide and swipe. It also checks that the menu slides when the
  user opens it, and not on page load when the CSS comes late, and that the
  spinner for pull to refresh does not show then.
- `tests/popup-safari-bars.spec.ts` checks in WebKit the colors Safari finds
  for the notch and the toolbar while a popup dims the page: a sheet, a
  modal, a drawer, a `Picker`, a popup on a popup, one opened from the menu
  and one in a native `<dialog>`, also in a web component. Also when the
  header is changed, hidden or replaced or the width of the screen changes
  under an open popup, with headers that Safari finds in other ways (no
  clicks, 8px tall, a gradient), and with a fixed and a sticky header on a
  scrolled page that is locked like on an iPhone. A popup must read few
  styles of a long page. Other browsers get no bars.
- `tests/toggle-group.spec.ts` checks wrapping on phones and the contrast of
  a pressed option in automatic dark mode.
- `tests/tables.spec.ts`: the `Orders` example in `llms.txt` with data and
  with an API error, where "Try again" keeps its place and focus until the
  orders are here, sorted tables hydrate in the server's order, a
  `SmartTable` with a search from the start finds the same rows in a
  Turkish browser as on the server, and sort buttons in forced colors and
  in a plain table.
- `tests/table-selection.spec.ts`: row selection in `SmartTable`, also in
  Firefox and WebKit. Shift and a click on the box of a row selects or
  unselects the rows between (Firefox does not pass a click on a label
  with Shift held on to the checkbox), and selecting a row does not tint
  the rows of a table inside it.
- `tests/table-row-links.spec.ts`: a `LinkOverlay` in a table cell, in
  Chromium, Firefox and WebKit. A click anywhere on the row opens the
  link, also on a plain `Avatar` and on a sticky row header after a
  sideways scroll, and in a `Table` with your own markup. Checkboxes,
  buttons, an `Avatar` button, a `SegmentedControl`, a focused `Select`
  and a `Picker` keep their clicks and their own layout, also in a table
  inside a plain `Card`. A linked `Card` in a linked row opens its own
  link, and a row whose only link is in a `Card` keeps its own clicks.
  On a phone (not in Firefox), rows with only text are 44px high.
  The focus ring goes around the row (not in WebKit, which does not Tab
  to links).
- `tests/table-cards.spec.ts`: `layout` on `Table` and `SmartTable`, also
  in Firefox and WebKit. On a phone each row is a card with a title and
  labeled values, a long row header wraps, the headers are sort buttons
  (a long one wraps), a button or field in a header without a sort and a
  focusable header can be seen and used (also without `:has()`), a long
  empty state wraps, and screen readers do not read the labels. A tap on a card does
  not sort, and on touch a card with a link keeps its height and is at
  least 44px. On a desktop the same table has normal rows, and sticky
  headers stick with their cells.
- `tests/chips.spec.ts`: the colors of chips with an error and in forced
  colors, and of partly checked chips, which jsdom can not see.
- `tests/error-styles.spec.ts`: styles that win by the order of their CSS
  rules: range days from another month (#191), and the error look of a
  checked `Switch` and a `Label` (#181). A `Select`, `Picker` and
  `OtpInput` keep the error look while focused or open. An `EmptyState` in
  a small `LoadError` keeps its own colors and sizes.
- `tests/touch-sizes.spec.ts`: on a phone with touch, buttons, fields in a
  dense theme and the `TimePicker` buttons have 44px tap areas, stacked
  buttons do not take each other's taps, and fields in a row keep one
  height. A button cuts a long label but not a `NotificationBadge`, also
  with a responsive size. In a `Card` on a 320px phone, `Calendar` and
  `DateRangeCalendar` days are 44px high, get narrower instead of being
  cut off, and take taps in the first and last column. A `LinkOverlay` in
  a plain `ListGroupItem` stays in its row, and a row with only text keeps
  its own height. Two small `SegmentedControl`s stacked in a dense theme
  do not take each other's taps, and long counts stay in their segments.
- `tests/segmented.spec.ts`: `SegmentedControl`: on a phone, taps near
  the gap between two small full width controls in a plain block go to
  the control they are meant for. A short count stays on the line of its
  label. The focused segment has a ring, and in a disabled `fieldset` it
  looks disabled, with no hover or pressed look.
- `tests/hover-rtl.spec.ts`: only the header of an open `Accordion` row
  shows the hover, and a `Slider` fills its track from the right in a
  right-to-left page.
- `tests/mobile-heading.spec.ts`: the big title of
  `ResponsiveMobileAppHeader` wraps on a narrow phone without running
  into the page.
- `tests/popup-styles.spec.ts`: a `Tooltip` in a `ThemeScope` keeps its
  own colors and size, whatever the order of the CSS rules.
- `tests/prompt.spec.ts`: on a phone in Chromium and WebKit, `usePrompt`
  focuses its field in the same tap, from a button and from a menu item,
  and the sheet follows `--safe-area-bottom`.
- `tests/global-css.spec.ts`: after the Next.js build, app CSS without a
  layer still wins over the defaults in `global.css`, the page background
  does not repeat on a long page (also in the phone layout), and `html`,
  `body` and `body::before` can be styled by the app.
- `tests/hotkeys.spec.ts`: `useHotkeys` with real keys: `mod` is ⌘ or
  Ctrl like the platform, `/` focuses search without typing it, keys in
  fields, a checkbox and radios are left alone, and shortcuts wait behind
  a `Modal`, a modal `<dialog>` (also for a `target` around it) and a
  modal in a shadow root, but not behind inert or hidden content. A
  `Tooltip` closes on Escape before a panel's own Escape runs.
- `tests/loader.spec.ts`: a `Loader` is a status from the start, and only
  its content waits for the delay.
- `tests/in-view.spec.ts`: `useInView` with the real
  `IntersectionObserver` after server rendering: the server says `false`,
  the hook follows scrolling, and with `once` it stays `true`. A box 70px
  of 100px in view counts at `threshold: 0.7`.
- `tests/element-size.spec.ts`: `useElementSize` with the real
  `ResizeObserver` after server rendering: the content box and the border
  box follow a change of size and `display: none`, vertical text keeps
  width and height, also for a shape in a vertical svg, a key from the
  writing mode measures a turned box again, and screen pixels are the content box times the
  device pixel ratio (2 in WebKit, which has no screen-pixel box, so the
  hook scales it).
- `tests/drawer.spec.ts`: a `Modal` drawer (`placement="right"`) by
  touch on a phone on its side: a swipe in a drawer opened from a drawer
  closes only that one, the focused field stays clear of the header and
  footer above a keyboard, also with a long title at 150px, wide content
  scrolls sideways and swipes close only at its edge, and a long title
  leaves the form in reach. In WebKit too: a long title takes focus with
  Tab and scrolls with End, and a short one is not in the tab order.
- `tests/picker.spec.ts`: a tap on an option in a scrolled `Picker` sheet
  on a phone chooses it, and does not move focus to the search field,
  which would open the keyboard on an iPhone. Runs in Chromium and
  WebKit, as Safari focuses the tapped option. In WebKit also as an
  iPhone (`navigator.maxTouchPoints` and `navigator.platform` set), as
  Ariakit turns off virtual focus in Safari on a touch screen, and
  Playwright's WebKit reports no touch points, and a Linux platform on
  CI. With and without reduced motion. A tap on a search result does
  not blur the search field first, and a hardware keyboard right after a
  tap types in the search field (also a capital letter after Shift, and
  Backspace), and Enter toggles the tapped option.
  While a list with groups scrolls, no option shows above the group
  heading, in the sheet and in the popup on desktop.
  With a function in `options`, the sheet keeps its height while it loads
  and when it fails, "Try again" has a 44px tap area, and Enter right after
  typing does not choose an older option.
- `tests/lightbox.spec.ts`: touch in `ImageLightbox`: the thumbnail strip
  scrolls with a swipe, a drag down closes it, and deleting photos while
  it is open shows the nearest one and gives focus back. With `zoom`, a
  pinch zooms the image and not the page, the finger left after a pinch
  does not swipe, and a double-tap goes back to fit size.
- `tests/spreadsheet.spec.ts`: `Spreadsheet` with a mouse (editing,
  formulas, selecting by dragging, copy, cut and paste), a grid taller
  than the window, and touch. It checks that `onPasteCapture` can cancel
  a keyboard paste, including when Firefox sends it to the body, and
  that the next paste applies once. The document sees each paste once.
  Runs in Chromium, Firefox and WebKit.
- `tests/toast.spec.ts`: a mouse press on a toast that is let go outside
  it. The toast still closes, and does not follow the mouse after (#202).
  Runs in Chromium, Firefox and WebKit, as pointer events differ.
- `tests/top-layer.spec.ts`: a `Modal` opened from a native `<dialog>`
  or `[popover]` is on top and can be clicked, and Escape closes only the
  `Modal`. A fixed modal protects its native parent even when the parent
  opens later or the focused button disappears. Escape still closes a
  second native dialog on top. Escape dismisses a hovered Sparkline value
  first in a Popover and in a shadow root inside a native modal dialog.
  An action sheet opens in the caller's native dialog, even
  when a new dialog replaces the first one. Dismissal returns focus to
  the trigger, including a button inside a shadow root. Search keeps
  focus across a resize and Enter leaves the surrounding form alone.
  Runs in Chromium, Firefox and WebKit.
- `tests/pull-to-refresh.spec.ts`: a pull in the app layouts refreshes, also
  on the empty space under a short page. A box that keeps its
  own scrolling and a drag in a multiline field do not. Touch, in Chromium.
- `tests/mobile-page.spec.ts`: `MobilePage` on a phone. The large title moves
  to the bar, a tap on it goes to the top, the toolbar never hides the end,
  also over the keyboard, and what gets focus is not behind the bars. A pull
  under a short page refreshes. A tap on the status bar leaves the page under
  a sheet alone. Content that scrolls itself keeps away from the notch, also
  in columns. A hidden page does not take the tap. In a stack with
  `avoidKeyboard` the toolbar is lifted only once, also when iOS moves the
  page. A `FloatingBar` is in the same place while the page scrolls, and what
  gets focus is not behind it. A component in `start` that renders nothing
  leaves no gap. `useStickToEnd` keeps a chat at its end, but not while the user reads
  further up, unfolds something or has a finger on it. Runs in Chromium and
  WebKit, the touch gestures only in Chromium.
- `tests/list-actions.spec.ts`: a swipe on a `ListGroup` row shows its
  actions and a scroll closes it, a long swipe runs its action, and a long
  press opens the menu and not the link. After `useConfirm` from the menu,
  focus goes back to its button. A narrow row has a More button for what it
  has no room for, link rows in a card line up, a footer that shows keeps
  what is typed, and focus never goes to a part that is swiped away. An open
  row stays open when Tab scrolls the page to one of its buttons, but not for
  a scroll after that. When the
  menu can not load, the buttons of a swipe are all there. In a `Modal` with
  `sizes`, a swipe moves only the row, a drag up or down only the sheet, and
  the finger that opened the menu moves neither. In a `PullToRefresh` that
  finger does not refresh. Touch and keys, in Chromium.
- `tests/mobile-tab-bar.spec.ts`: `MobileTabBar` stays at the bottom when the
  window or a view of `MobileNavigationStack` scrolls, also on a short page, over
  a 34px home indicator. It does not cover the last row or a link with focus,
  and a page that opens covers it. `FloatingButton` and the toolbar of a
  `MobilePage` are right over it. It is away while a text field has focus, and
  the toolbar, or a `FloatingBar` with the field in it, is then right over the
  keyboard. A `Modal` gets no room for it, also when the bar is right in the
  body. It makes no room on screens where it does
  not show. In all three browsers.
- `tests/floating.spec.ts`: `FloatingBar` and `FloatingButton` stay on one
  line at the bottom, when the window, a view of `MobileNavigationStack` or an
  element with a fixed height scrolls, on a page with padding, also when it
  changes, at its end and on a short page. They keep over a 34px home
  indicator, follow the direction of the part of the page they are in, and do
  not cover the last row or a link with focus. A long text does not make the
  page scroll sideways, and a long button does not push another one under
  `FloatingButton`. They are away while a text field in the same view has
  focus, and Tab does not reach them while they fade, but not for a checkbox or
  a field in the bar, and come back when the keyboard has closed. Focus goes
  back to them from a field in a sheet, a modal and a drawer. A bar and a field
  only count together in the same page, view or dialog. The bar is
  solid for a user who asked for less transparency (Chromium).
- `tests/message-input.spec.ts`: `MessageInput` grows to its limit and shrinks
  when the text is sent, and a low limit has room for one line. Its buttons
  keep focus in the field, also with a tap at the edge of the send button,
  which is at the end of the line in both directions. Enter that is held down
  on that button sends once. A promise that fails
  keeps the text, and the app sees the error. `ScrollToEndButton` can only be
  reached while it shows, a tinted `Badge` keeps the case, and the chat in the
  guide follows new messages.
- `tests/slider.spec.ts`: the colored track of a `Slider` without a `value`
  follows the value when new limits or a new step move it.
- `tests/popup-late-styles.spec.ts`: the backdrop of a popup covers the header
  of the page, also when the CSS loads after the page has hydrated, and never
  the popup itself: a modal or a `Picker` that is open before the CSS loads,
  a modal with `z-index: auto`, and a `Picker` in an app that sets the z-index
  of every dialog, can be used. Runs in Chromium and WebKit.
- `tests/modal-stack.spec.ts`: a `Dialog` or `CommandPalette` beside an
  open `Modal`, not inside it, is on top and can be clicked. Escape, Cancel
  and a click on the backdrop close only the one on top, and focus goes
  back, also when both close at once, the `Modal` is removed or one modal
  is swapped for another. After `useConfirm` from a menu, focus goes to the
  button of the menu. The same in a shadow root, and with a modal that opens
  again under another one. In browsers with `CloseWatcher`, a platform
  close request dismisses one dialog at a time without changing history.
  A field can stop Escape and keep the editor open for the next Back.
  Runs in Chromium, Firefox and WebKit.
- `tests/toast-overlays.spec.ts`: toasts shown while a `Modal`, a native
  `<dialog>` or `ImageLightbox` is open can be clicked, popups opened from
  a toast and `useConfirm` show on top, and a toast that fades out lets
  clicks through. Runs in Chromium, Firefox and WebKit.

The server runs with `TZ=Pacific/Kiritimati` (UTC+14), at build time too.
The browser uses the same time zone, except in the date tests.

React in production does not report attributes that differ between server
and browser. So some tests check behavior instead, like arrow keys in the
calendar.

## Open bugs

Tests for bugs that are not fixed yet call `knownBug(<issue>)`, which marks
them as expected to fail. CI stays green. When you fix the bug, the test
passes, Playwright reports "Expected to fail, but passed", and you remove
the `knownBug` call in the same commit.

See how the open bugs fail: `SHOW_KNOWN_BUGS=1 pnpm test:e2e:next`.

## Adding things

- A new page: add it under `app/` and to the list in `app/pageList.ts`, and
  write a test. `pnpm test --run src/e2eNextPages.spec.ts`, from the repo
  root and without a build, fails when a page is not in the list.
  `hydration.spec.ts` checks that the index page links to all of them.
- To use an `llms.txt` example in a page, import it by name:
  `import { LinkButton } from '../../examples/LinkButton'`.
- A new `llms.txt` example with props: add the props to `docs-props.tsx`.
  `next build` fails with a type error until you do.
- A new `llms.txt` example that fetches on mount: add a route under
  `app/api/` that returns data of the right shape, like
  `app/api/messages/route.ts`. Without it the page logs a 404 and the
  hydration test fails.
- The lockfile has the dependencies of the library. If it changes after
  `pnpm test:e2e:next`, commit it.
