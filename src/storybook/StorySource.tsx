import styles from './StorySource.module.scss';

import * as Prism from 'prismjs';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-tsx';
import { Fragment, useState } from 'react';

import { cx } from '../utils';

export interface StorySourceProps {
  /** Source code of the story, from `storySourcePlugin`. */
  source: string;
}

// A story page has a closed source block under each story. Highlighted, they
// are most of the elements on the page and make every navigation slow. So
// the code is plain text until the summary is clicked (Enter and Space on it
// click too). The click comes before the block paints open, so there is no
// flash. Find in page and text fragment links open the block without a
// click. The text stays plain then, as highlighting would replace the text
// the browser just marked.
export function StorySource({ source }: StorySourceProps) {
  const [highlighted, setHighlighted] = useState(false);
  return (
    <details className={styles.root}>
      <summary onClick={() => setHighlighted(true)}>View source</summary>
      {highlighted ? (
        <CodeBlock code={source} />
      ) : (
        // Scrollable code blocks must be keyboard focusable (WCAG 2.1.1).
        // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
        <pre tabIndex={0} className={styles.source}>
          {source}
        </pre>
      )}
    </details>
  );
}

/**
 * The JSDoc comment at the start of a story's source, as one line of text.
 * It says what the story shows, so it goes under the story title.
 */
export function getStoryDescription(source: string) {
  const comment = /^\/\*\*([\s\S]*?)\*\//.exec(source)?.[1];
  if (!comment) {
    return undefined;
  }

  const text = comment
    .split('\n')
    .map((line) => line.replace(/^\s*\*?/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return text || undefined;
}

/** A story description. Text in `backticks` is shown as code. */
export function StoryDescription({ text }: { text: string }) {
  return (
    <p className={styles.description}>
      {text.split('`').map((part, i) =>
        // The parts of the text are in a fixed order.
        // oxlint-disable-next-line react/no-array-index-key
        i % 2 === 1 ? <code key={i}>{part}</code> : part || null,
      )}
    </p>
  );
}

/** `text` is for what is not TSX, like a shell command. */
export type CodeLanguage = 'tsx' | 'text';

/** Code in the theme colors. TSX gets syntax highlighting. */
export function CodeBlock({
  code,
  language = 'tsx',
  className,
}: {
  code: string;
  language?: CodeLanguage;
  className?: string;
}) {
  return (
    // Scrollable code blocks must be keyboard focusable (WCAG 2.1.1).
    // oxlint-disable-next-line jsx_a11y/no-noninteractive-tabindex
    <pre tabIndex={0} className={cx(styles.source, className)}>
      {language === 'tsx' ? (
        <Tokens tokens={Prism.tokenize(code, Prism.languages['tsx'])} />
      ) : (
        code
      )}
    </pre>
  );
}

type Token = string | Prism.Token;

// Keeps nested tokens inside their parent, so `.token.tag .token.punctuation`
// can be styled differently from the tag name.
function Tokens({ tokens }: { tokens: Token | Token[] }) {
  if (Array.isArray(tokens)) {
    // Tokens have no id. They are in a fixed order.
    // oxlint-disable-next-line react/no-array-index-key
    return tokens.map((token, i) => <Tokens key={i} tokens={token} />);
  }

  if (typeof tokens === 'string') {
    return <Fragment>{tokens}</Fragment>;
  }

  return (
    <span className={`token ${tokens.type}`}>
      <Tokens tokens={tokens.content as Token | Token[]} />
    </span>
  );
}
