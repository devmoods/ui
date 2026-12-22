import styles from './storybook.module.scss';

import { useState } from 'react';
import { LuCodeXml, LuCopy, LuGithub } from 'react-icons/lu';
import { Link } from 'react-router';

import { Shop } from './Shop';
import shopSource from './Shop.tsx?raw';
import { CodeBlock } from './StorySource';
import { ThemeGallery } from './ThemeGallery';

import { Button } from '../Button';
import { Hero } from '../Hero';
import { Stack } from '../Layout';
import { Modal, useModal } from '../Modal';
import { useCopyableText } from '../useCopyableText';

// Show the same shop that runs here, with the imports and providers an app needs.
const example = `'use client';

import '@devmoods/ui/global.css';
import '@devmoods/ui/styles.css';
import { ThemeProvider, ToastProvider } from '@devmoods/ui';
${shopSource
  .replace("'../index'", "'@devmoods/ui'")
  .replace("'../format'", "'@devmoods/ui/format'")}
export default function App() {
  return (
    <ThemeProvider allowDarkMode respectDefaultDarkMode>
      <ToastProvider>
        <Shop />
      </ToastProvider>
    </ThemeProvider>
  );
}`;

function ShopCode() {
  const { isCopied, onCopy } = useCopyableText(example);
  const [failed, setFailed] = useState(false);
  return (
    <Stack spacing="m">
      <p>Install the package in a React 19.2 or newer app.</p>
      <code>pnpm add @devmoods/ui react-icons</code>
      <Stack
        horizontal
        alignItems="center"
        justifyContent="space-between"
        spacing="s"
      >
        <strong>App.tsx</strong>
        <Button
          startIcon={<LuCopy />}
          onClick={async () => setFailed(!(await onCopy()))}
        >
          {isCopied ? 'Copied' : 'Copy code'}
        </Button>
      </Stack>
      {failed && (
        <p role="alert">Select the code below and copy it manually.</p>
      )}
      <CodeBlock code={example} />
    </Stack>
  );
}

export function Home() {
  const code = useModal();
  // Render the highlighted code on first use and reset copy feedback on
  // each new visit. Keep it in the sheet until it has slid out of view.
  const [codeVisit, setCodeVisit] = useState(0);
  return (
    <Stack spacing="xl">
      <Hero
        tinted
        title="A UI kit for React"
        description={
          <p className={styles.intro}>
            Build <Link to="/components/Forms">forms</Link>,{' '}
            <Link to="/components/Table">tables</Link> and{' '}
            <Link to="/components/Layout">responsive layouts</Link> that work
            with touch and keyboard. In the sample shop, search for a product
            and select it to edit its price.
          </p>
        }
        actions={
          <>
            <Button
              onClick={() => {
                setCodeVisit((visit) => visit + 1);
                code.open();
              }}
              startIcon={<LuCodeXml />}
            >
              Get the code
            </Button>
            <Button
              as="a"
              href="https://github.com/devmoods/ui"
              variant="outlined"
              intent="neutral"
              startIcon={<LuGithub />}
            >
              GitHub
            </Button>
          </>
        }
        media={<Shop />}
      />
      <Modal
        title="Build this shop"
        isOpen={code.isOpen}
        onDismiss={code.dismiss}
        sheet={[true, false, false]}
      >
        {codeVisit > 0 && <ShopCode key={codeVisit} />}
      </Modal>
      <ThemeGallery />
    </Stack>
  );
}
