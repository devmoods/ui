import styles from './ViewSource.module.scss';

import * as Prism from 'prismjs';
import 'prismjs/components/prism-jsx';
import { Fragment, type ReactElement } from 'react';
import reactElementToJSXStringImport from 'react-element-to-jsx-string';

type ReactElementToJSXString = typeof reactElementToJSXStringImport;

// Vite may resolve this package's browser entry to CommonJS, wrapping its
// declared default export in another `default` property.
const reactElementToJSXString =
  typeof reactElementToJSXStringImport === 'function'
    ? reactElementToJSXStringImport
    : (
        reactElementToJSXStringImport as unknown as {
          default: ReactElementToJSXString;
        }
      ).default;

export interface ViewSourceProps {
  children: ReactElement;
}

export function ViewSource({ children }: ViewSourceProps) {
  return (
    <>
      <details>
        <summary>View source</summary>
        <pre className={styles.source}>
          <Tokens
            tokens={Prism.tokenize(
              reactElementToJSXString(children),
              Prism.languages['jsx'],
            )}
          />
        </pre>
      </details>
      {children}
    </>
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
