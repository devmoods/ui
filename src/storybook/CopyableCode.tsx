import { useState } from 'react';
import { LuCopy } from 'react-icons/lu';

import { CodeBlock, type CodeLanguage } from './StorySource';

import { Button, type ButtonProps } from '../Button';
import { Stack } from '../Layout';
import { useCopyableText } from '../useCopyableText';

/** The source of an example in this repo, with the imports an app uses. */
export function toAppSource(source: string) {
  return source
    .replace(/'(\.\.\/)+index'/g, "'@devmoods/ui'")
    .replace(/'(\.\.\/)+format'/g, "'@devmoods/ui/format'");
}

/** Code with a title, like its file name, and a button that copies it. */
export function CopyableCode({
  title,
  code,
  language,
  buttonVariant = 'outlined',
}: {
  title: string;
  code: string;
  language?: CodeLanguage;
  /** `contained` when copying is the main thing to do. */
  buttonVariant?: ButtonProps['variant'];
}) {
  const { isCopied, onCopy } = useCopyableText(code);
  const [failed, setFailed] = useState(false);

  return (
    <Stack spacing="m">
      <Stack
        horizontal
        alignItems="center"
        justifyContent="space-between"
        spacing="s"
      >
        <strong>{title}</strong>
        <Button
          variant={buttonVariant}
          startIcon={<LuCopy />}
          onClick={async () => setFailed(!(await onCopy()))}
        >
          {isCopied ? 'Copied' : 'Copy code'}
        </Button>
      </Stack>
      {failed && (
        <p role="alert">Select the code below and copy it manually.</p>
      )}
      <CodeBlock code={code} language={language} />
    </Stack>
  );
}
