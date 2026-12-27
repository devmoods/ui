import styles from './ScrollToEndButton.stories.module.scss';

import { useRef, useState } from 'react';

import { ScrollToEndButton } from './ScrollToEndButton';
import { Intro } from './storybook/Playground';

export const category = 'layout';

const lines = Array.from(
  { length: 60 },
  (_, index) =>
    `${String(index + 1).padStart(2, '0')}  Built page ${index + 1}`,
).join('\n');

/**
 * The button fades in when you scroll up in the log, and goes back to the
 * last line. The box around the log has `position: relative`, so the button
 * stays over the log and does not scroll with it.
 */
export function Log() {
  const logRef = useRef<HTMLPreElement>(null);
  const [atEnd, setAtEnd] = useState(false);

  return (
    <>
      <Intro>
        <code>ScrollToEndButton</code> only shows and hides itself. The app
        knows where the user is in the list, and scrolls.
      </Intro>
      <div className={styles.place}>
        <pre
          ref={logRef}
          className={styles.log}
          // So the keyboard can scroll it.
          // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
          tabIndex={0}
          role="log"
          aria-label="Build"
          onScroll={({ currentTarget: log }) =>
            setAtEnd(log.scrollHeight - log.scrollTop - log.clientHeight < 40)
          }
        >
          {lines}
        </pre>
        <ScrollToEndButton
          isVisible={!atEnd}
          onClick={() =>
            logRef.current?.scrollTo({ top: logRef.current.scrollHeight })
          }
        />
      </div>
    </>
  );
}
