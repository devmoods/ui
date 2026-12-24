/**
 * Turns transitions off until the stylesheets in the page have loaded, or
 * have failed. Call it before the first render.
 *
 * Safari can run the script of the page before that, and uses none of the
 * CSS until all of it is there. When a component reads a style in between,
 * the page without styles counts as the start of every transition. Then the
 * borders, colors and icons animate into place each time the page loads.
 *
 * The render does not wait for the CSS instead. Then Safari could show the
 * empty page first.
 */
export function holdTransitions() {
  const links = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="stylesheet"]',
  );
  const pending = [...links].filter((link) => !link.sheet);

  if (pending.length === 0 || document.readyState === 'complete') {
    return;
  }

  const style = document.createElement('style');
  style.textContent = '*, ::before, ::after { transition: none !important; }';
  document.head.append(style);

  const release = () => {
    // Use the CSS once without transitions, so they have nothing to start
    // from when they are back.
    void document.body.offsetHeight;
    style.remove();
  };

  void Promise.race([
    Promise.all(pending.map((link) => nextEvent(link, ['load', 'error']))),
    // A stylesheet that failed before this has no sheet, and sends no more
    // events. The page still loads.
    nextEvent(window, ['load']),
  ]).then(release);
}

function nextEvent(target: EventTarget, types: string[]) {
  return new Promise<void>((resolve) => {
    for (const type of types) {
      target.addEventListener(type, () => resolve(), { once: true });
    }
  });
}
