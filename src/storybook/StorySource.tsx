import styles from './StorySource.module.scss';

import * as Prism from 'prismjs';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-tsx';
import { Fragment } from 'react';

export interface StorySourceProps {
  /** Source code of the story, from `storySourcePlugin`. */
  source: string;
}

export function StorySource({ source }: StorySourceProps) {
  return (
    <details className={styles.root}>
      <summary>View source</summary>
      <pre className={styles.source}>
        <Tokens tokens={Prism.tokenize(source, Prism.languages['tsx'])} />
      </pre>
    </details>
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
