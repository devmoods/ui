function checkIsBrowser() {
  return typeof window !== 'undefined' && !!window.document?.createElement;
}

export const canUseDOM = checkIsBrowser();
