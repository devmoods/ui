import { defineConfig, devices } from '@playwright/test';

// The server runs far from the browser's default time zone, so date bugs
// show up (#20). scripts/test.sh builds with the same TZ, since static
// pages are rendered by `next build`.
export const serverTimeZone = 'Pacific/Kiritimati';

const port = Number(process.env.SSR_PORT ?? 4310);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : 'list',
  use: {
    baseURL,
    // The same time zone as the server, except in the tests about time zones.
    timezoneId: serverTimeZone,
    locale: 'nb-NO',
    colorScheme: 'light',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Keys and modifiers differ between browsers (useHotkeys).
    // The Spreadsheet uses focus, pointer events and the clipboard, the
    // toast uses pointer events, and the top layer test uses a modal
    // <dialog>, [popover] and inert. These differ between browsers.
    // Input checks caret visibility and page and panel scrolling. The
    // bars for iOS Safari under the sidebar menu and popups are checked in
    // WebKit, which picks them by hit-testing. Browsers give
    // ResizeObserver's box sizes in different ways (WebKit has no
    // screen-pixel box), so useElementSize runs in all three. Safari does
    // not focus scroll
    // areas with Tab, so the drawer tests run in WebKit too (the touch
    // ones skip there). Safari focuses a Picker option on a tap, so the
    // Picker and mobile menu tests run in WebKit too. The header that slides
    // away on scroll is for phones, so it runs in WebKit too. Firefox skips the
    // label of a checkbox on Shift+click, so row selection runs in all three. A
    // LinkOverlay in a table cell needs a positioned table row, so row
    // links run in all three. Table cards are made in CSS only, so they
    // run in all three. Safari shows a focus ring when script focuses a
    // view after a tap, so the navigation stack focus test runs in WebKit
    // too. Safari can leave focus in a field when a button is tapped, so
    // the DateTimePicker tests run in WebKit too. Browsers differ in when
    // they empty the files of an input, so the FileInput test runs in all
    // three. So does the form with values, as it needs the browser to reset,
    // check and send it. Browsers differ in what they do when the element
    // with focus is removed, so the UploadList test runs in all three.
    // Focus on a button and `inert` differ between browsers, so the modal
    // stack tests run in all three.
    // Safari opens the keyboard only for a field that gets focus in the tap,
    // so the prompt tests run in WebKit too.
    // Safari scrolls sticky bars and reports the end of a scroll area in its
    // own way, so the MobilePage tests run in WebKit too.
    // Sticky elements and focus after a tap differ between browsers, so the
    // floating bar, the tab bar and the message field run in all three.
    // Browsers differ in their events and state for Back and Forward, so the
    // stack history test runs in all three.
    // Safari waits for every stylesheet before it uses any, so the test with
    // CSS that loads late runs in WebKit too.
    // The useQuery tests use each engine's native ImageBitmap and AudioBuffer.
    // The remaining tests run in Chromium only.
    {
      name: 'firefox',
      testMatch: [
        'audio-buffer.spec.ts',
        'bitmap.spec.ts',
        'hotkeys.spec.ts',
        'input.spec.ts',
        'spreadsheet.spec.ts',
        'toast.spec.ts',
        'toast-overlays.spec.ts',
        'top-layer.spec.ts',
        'modal-stack.spec.ts',
        'element-size.spec.ts',
        'table-selection.spec.ts',
        'table-row-links.spec.ts',
        'table-cards.spec.ts',
        'file-input.spec.ts',
        'upload-list.spec.ts',
        'form-values.spec.ts',
        'floating.spec.ts',
        'mobile-tab-bar.spec.ts',
        'message-input.spec.ts',
        'stack-history.spec.ts',
      ],
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testMatch: [
        'audio-buffer.spec.ts',
        'bitmap.spec.ts',
        'hotkeys.spec.ts',
        'input.spec.ts',
        'spreadsheet.spec.ts',
        'toast.spec.ts',
        'toast-overlays.spec.ts',
        'top-layer.spec.ts',
        'modal-stack.spec.ts',
        'sidebar-safari-bars.spec.ts',
        'popup-safari-bars.spec.ts',
        'popup-late-styles.spec.ts',
        'element-size.spec.ts',
        'drawer.spec.ts',
        'picker.spec.ts',
        'mobile-menu.spec.ts',
        'header-scroll.spec.ts',
        'table-selection.spec.ts',
        'table-row-links.spec.ts',
        'table-cards.spec.ts',
        'file-input.spec.ts',
        'upload-list.spec.ts',
        'form-values.spec.ts',
        'floating.spec.ts',
        'mobile-tab-bar.spec.ts',
        'message-input.spec.ts',
        'stack-history.spec.ts',
        'navigation-stack-focus.spec.ts',
        'date-time.spec.ts',
        'prompt.spec.ts',
        'mobile-page.spec.ts',
      ],
      use: { ...devices['Desktop Safari'] },
    },
  ],
  webServer: {
    command: `pnpm exec next start -p ${port}`,
    url: baseURL,
    env: { TZ: serverTimeZone, NEXT_TELEMETRY_DISABLED: '1' },
  },
});
