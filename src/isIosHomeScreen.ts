/**
 * Whether the app runs from the home screen of an iPhone or iPad. For the
 * `singleEntry` of `createStackHistory`. False on the server and in a browser
 * tab, and in an app that is installed on Android or a computer.
 */
export function isIosHomeScreen(): boolean {
  const nav = globalThis.window?.navigator;
  // Safari on a Mac has `standalone` too, but a Mac has no touch screen.
  return (
    nav != null &&
    'standalone' in nav &&
    nav.standalone === true &&
    nav.maxTouchPoints > 0
  );
}
