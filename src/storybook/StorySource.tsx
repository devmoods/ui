import styles from './StorySource.module.scss';

import * as Prism from 'prismjs';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-tsx';
import { Fragment } from 'react';

import { cx } from '../utils';

export interface StorySourceProps {
  /** Source code of the story, from `storySourcePlugin`. */
  source: string;
}

export function StorySource({ source }: StorySourceProps) {
  return (
    <details className={styles.root}>
      <summary>View source</summary>
      <CodeBlock code={source} />
    </details>
  );
}

/** TSX code with syntax highlighting in the theme colors. */
export function CodeBlock({
  code,
  className,
}: {
  code: string;
  className?: string;
}) {
  return (
    <pre className={cx(styles.source, className)}>
      <Tokens tokens={Prism.tokenize(code, Prism.languages['tsx'])} />
    </pre>
  );
}

type Token = string | Prism.Token;

// Keeps nested tokens inside their parent, so `.token.tag .token.punctuation`
// can be styled differently from the tag name.
function Tokens({ tokens }: { tokens: Token | Token[] }) {
  if (Array.isArray(tokens)) {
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
