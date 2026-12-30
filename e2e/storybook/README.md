# Storybook tests

Playwright opens the built Storybook in Chromium, on a desktop (1280px)
and on a phone (390px, with touch). `pnpm test:e2e:storybook` builds it and
runs the tests. Arguments go to `playwright test`, like
`pnpm test:e2e:storybook -g Button`. A full run takes about 8 minutes.

- `tests/home.spec.ts` checks that the AI prompt fits on a phone and beside
  the sidebar at 600px, and that its link opens Getting started. In Noir
  the link's arrow must fit even with room reserved for a scrollbar.
  It picks iOS in the gallery and checks that action sheets
  follow the theme until the caller groups the actions. It blocks a story
  download and checks that the demo and other components still work and
  the failed page can be reloaded. During a slow navigation it checks that
  the previous page stays visible, the delayed top loading bar appears
  and no blank loading state flashes.
- `tests/button.spec.ts` checks that a neutral outlined button has a
  visible border and spinner in default and Clay, where the field border
  is transparent, and the opacity of a pending and a disabled button.
- `tests/input.spec.ts` checks how multiline fields grow, scroll and
  shrink with native `field-sizing` and the fallback, that a growing field
  has no resize handle, and that a plain one can be resized on desktop.
- `tests/playground.spec.ts` checks that named choices update the example
  and its code and that Layout spacing and Avatar names fit. It checks
  focus and arrow keys when segments switch to chips and back, including
  a desktop column that measures a fraction less than 260px.
- `tests/dev.spec.ts` checks Home, the grouped sidebar and Forms with
  the same story blocked on the Vite development server.
- `tests/sidebar.spec.ts` checks that the sidebar and current page darken
  with the system in Brutalist, Comic and Aurora. It checks contrast for
  the current page's focus outline and the pressed TimePicker Clear button,
  which share a background color, for the Steps progress ring in Brutalist,
  and for category labels in Enterprise and Solarized. It also checks that
  the selected rating star has at least 3:1 contrast against the review
  card in both iOS modes.
- `tests/storySource.spec.ts` checks that a text fragment link opens a
  "View source" block and its marked text stays (the code stays plain),
  and that Enter on the summary shows highlighted code. The test holds the
  page load until the story chunk is there: Chromium looks for the text at
  load, so a chunk that comes after load is not searched.
- `tests/sparkline.spec.ts` checks that a narrow Sparkline fits all its bars,
  and shows the day under the pointer or finger.
- `tests/nativeApp.spec.ts` uses the made-up app at `/native-app` with touch.
  It fakes the home screen of an iPhone, where the app has the swipe back:
  swipes back from a row, a filter that scrolls and the chat, sheets over a
  page, and the colors and corners of `nativeLook`, also in the menu of a
  row, light and dark. It also fakes the status bar over the app, and checks
  the pixels where the dim and the shadow of a slide or a swipe start.
- `tests/mobilePage.spec.ts` checks that the button in the navigation story
  scrolls only that page, that the Close cross looks as big as the Back
  arrow, and that the subtitle in the see-through bar has
  4.5:1 contrast over black and white content.
- `tests/segmentedControl.spec.ts` checks the `segmentedControl` theme
  tokens in the browser: the look they set, and that a control without
  them keeps the default look. It checks 4.5:1 contrast for counts with an
  intent, chosen or not, in the `Intents` story (default and iOS in light
  and dark mode, and with a see-through `danger`) and in the themed
  `ThemedLook` controls.
  It checks that `height` can make a control smaller with a 44px tap area
  on a phone, that large text and large counts are not cut, and that taps
  on two stacked controls with a `12px`, `0.75em` or `75%` font size land
  in their own control.
- `tests/shop.spec.ts` captures the shop's Copy code action and compiles
  the app against the freshly packed library, which has its own CSS types.
  It also compiles and runs the app with the published release pinned in
  this project and Vite's CSS types. The test checks that the app rejects
  an out-of-range price and saves a grouped one.
- `tests/themes.spec.ts` opens Home, every guide and every story in the
  canary themes from AGENTS.md (`default`, `retro-os`, `tron-legacy`,
  `wall-street`, and `default` in dark mode). It checks the system color
  scheme takes effect on a first visit before axe-core checks accessibility
  and color contrast (WCAG 2.1 A and AA), and on a phone the page must not
  scroll sideways. On the Forms page, the fields in a row have the same height.
- `tests/toggleGroup.spec.ts` checks that the icon-only `LayoutPicker` keeps
  a selection stroke of at least 3:1 with hover and focus elsewhere (Default
  light and GitHub dark), that pressing a checked toggle or an unchecked
  segment keeps text contrast at least 4.5:1 in Blueprint light, and that
  keyboard focus on a checked option uses `CanvasText` in
  Windows forced colors mode (Wall Street). It also checks selection and
  text contrast in playground segments and chips in Bubblegum and Anthropic
  and in the drawer side and speed unit choices after focus leaves.
- `tests/actionSheet.spec.ts` checks that the grouped action sheet on a
  laptop is a popover centered next to its button, also after a late font
  moves the button or content moves it, and centered when the button is
  hidden. The page is
  not dimmed, and a click outside cancels and gives focus back to the
  button. In a window too short for its title and Search, the wheel
  scrolls the card until a pointer can pick the last action.
- `tests/listGroup.spec.ts` checks the actions of a `ListGroup` row. On a
  phone a swipe shows them, their labels are not cut, and a tap, a scroll,
  another row or a swipe back closes them. A long swipe runs its action, and
  a long press opens the menu but not the link. A row that opened a page is
  gray until the user is back. On a desktop the menu opens at the mouse, and
  its button shows with focus from the keyboard, and a flush list with a
  header reaches the edges of its panel.
- `tests/touch.spec.ts` checks that the shop sheets keep their height while
  closing on a phone. The price sheet focuses the field on each open and
  shows USD to the right of the amount. The team sheet keeps the selected
  member and edited email as it slides out and reopens with the saved email.
  The tests resize and pan the visual
  viewport to check the focused field and sticky footer in Modal, the
  placement of Dialog and Picker sheets, and the return to normal padding
  after the keyboard closes. They check a 34px bottom safe area in a short
  window without a keyboard and when the window gets another size. There is
  none when the keyboard makes the page lower in a web view of the same size.
  Saving in Modal and swiping down in Picker keep the sheet's
  layout and slide it off screen even if the keyboard closes mid-slide.
  Scrolling the sidebar with a finger downloads no story, and a tap opens
  one. A link in it does not look pressed at once when a finger lands, nor
  while the finger scrolls or swipes. The same goes for the items in the
  lists of Picker, DropdownMenu, Combobox, CommandPalette, TimePicker and
  ActionSheet. A Button, a ListGroup row and a table row on a page are
  pressed at once, but not while the page scrolls. A tap on the theme list
  while it moves only stops it, and the next tap picks the theme under the
  finger.
  A sheet closes when swiped down and
  opens again at once. A sheet with sizes grows before its content scrolls,
  shrinks before it closes, and fits above the keyboard. A prompt focuses its
  field in the same tap, and the native look of an action sheet has a
  close button of at least 44px. A long press on a link shows its tooltip without
  following the link, pull to refresh loads new items, and everything that
  can be tapped in a story or a guide is at least 44px. The check
  measures what the finger hits: the visible box of a text field, and the
  labels of a small or hidden checkbox, radio or file input. It leaves out
  what can not be tapped: visually hidden elements, like a skip link, and elements off the page.
  A test page with a 32px button checks the check itself.
  MobileNavigationStack moves the list along under the page in both
  directions, handles interrupted slides, and restores focus, drafts and list scrolling.
  Only exposed rows accept taps during a pop. Reopening the same view
  mid-slide keeps the draft, and reopening after it finishes starts fresh.
  A tap on an inactive view cannot click a control that slides under
  the finger. Swipe-back waits for a push or pop to finish. Escape in
  the note keeps it open.
  Reduced motion and the animation switch skip the slides. A tap or swipe
  hides the view's focus ring until the next key, even when the view
  already has keyboard focus. The test simulates Safari on iOS, where
  tapping a button leaves focus in place. A field that gets focus back
  keeps its ring. A touch at the edge can peek, cancel or go back one view.
  React Router handles browser Back with no extra slide. With swipe-back
  enabled the profile stays off screen until the router renders the next
  location.
  Search and Cancel stay visible in an action sheet over a modal. Swiping
  an action cancels the sheet, which can open again at once. The grouped
  action sheet has two cards on a see-through panel, above a 34px safe
  area, and a swipe cancels it. In a short window its list scrolls and
  keeps Search and Cancel in view, also with the keyboard open. On a
  tablet the grouped popover stays above the keyboard, and the last
  action can be picked. A
  CommandPalette moves down with the visible area when the keyboard pans
  it, goes back to the top when the keyboard closes, highlights the first
  enabled match and keeps focus in the search field on Backspace in touch
  Safari, and shows a 44px Close button on phones.

## Known problems

The stories had problems before these tests came. They are in
`known-problems.json`: the number of each problem per page, theme and
screen. A test fails when a page has more of a problem than the list says.
So new problems fail, and the old ones can be fixed one at a time.

When you fixed some, make the list shorter:

```sh
UPDATE_KNOWN_PROBLEMS=1 pnpm test:e2e:storybook
```

Only the pages that ran are changed, so `-g` works too. Never add to the
list to make a test pass, unless the problem is real and can not be fixed
now. Say why in the commit message.
