function checkIsBrowser() {
  return (
    typeof window !== 'undefined' && typeof window.document !== 'undefined'
  );
}

export const canUseDOM = checkIsBrowser();
