import styles from './JSONPreview.module.scss';

import * as Prism from 'prismjs';
import { Fragment, memo } from 'react';

interface JSONPreviewProps {
  data: { [key: string]: any };
}

export const JSONPreview = memo(function JSONPreview({
  data,
}: JSONPreviewProps) {
  const tokens = Prism.tokenize(
    JSON.stringify(data, null, 2),
    Prism.languages['javascript'],
  );

  return (
    <pre className={styles.preview}>
      <Tokens tokens={tokens} />
    </pre>
  );
});

function Tokens({ tokens }: { tokens: ReturnType<typeof Prism.tokenize> }) {
  return (
    <>
      {tokens.map((item, i) => {
        if (typeof item === 'string') {
          return <Fragment key={i}>{item}</Fragment>;
        }

        const { content, type } = item;

        if (Array.isArray(content)) {
          return <Tokens key={i} tokens={content} />;
        }

        return (
          <span key={i} className={`token ${type}`}>
            {`${content}`}
          </span>
        );
      })}
    </>
  );
}
