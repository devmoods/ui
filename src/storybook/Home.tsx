import styles from './storybook.module.scss';

import { useId, useState } from 'react';
import {
  LuArrowRight,
  LuCheck,
  LuCodeXml,
  LuCopy,
  LuGithub,
} from 'react-icons/lu';
import { Link } from 'react-router';

import { CopyableCode, toAppSource } from './CopyableCode';
import { Shop } from './Shop';
import shopSource from './Shop.tsx?raw';
import { ThemeGallery } from './ThemeGallery';

import { Button } from '../Button';
import { Hero } from '../Hero';
import { Stack } from '../Layout';
import { Modal, useModal } from '../Modal';
import { Panel } from '../Panel';
import { useCopyFeedback } from '../useCopyFeedback';

// Show the same shop that runs here, with the imports and providers an app needs.
const example = `'use client';

import '@devmoods/ui/global.css';
import '@devmoods/ui/styles.css';
import { ThemeProvider, ToastProvider } from '@devmoods/ui';
${toAppSource(shopSource)}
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
  return (
    <Stack spacing="m">
      <p>Install the package in a React 19.2 or newer app.</p>
      <code>pnpm add @devmoods/ui react-icons</code>
      <CopyableCode title="App.tsx" code={example} buttonVariant="contained" />
    </Stack>
  );
}

const shopPrompt =
  'Build a searchable product list in React with sample data. ' +
  'Let me edit prices in a dialog on desktop and a bottom sheet on phones. ' +
  'Install @devmoods/ui and react-icons, then read and follow ' +
  'node_modules/@devmoods/ui/llms.txt before writing code.';

function AgentPrompt() {
  const titleId = useId();
  const { isCopied, onCopy, failed } = useCopyFeedback(shopPrompt);

  // At 600px the sidebar leaves less room for the buttons than on a phone.
  return (
    <Panel
      as="section"
      aria-labelledby={titleId}
      className={styles.agentPanel}
      padding={['m', 's', 'l']}
    >
      <div className={styles.agentLayout}>
        <Stack spacing="s">
          <h2 id={titleId} className="dmk-text-title2 dmk-text-semibold">
            Build with an AI agent
          </h2>
          <q className={styles.agentPrompt}>{shopPrompt}</q>
          {failed && (
            <p role="alert">Select the prompt and copy it manually.</p>
          )}
        </Stack>
        <Stack spacing="s">
          <Button
            onClick={onCopy}
            startIcon={isCopied ? <LuCheck /> : <LuCopy />}
          >
            <span aria-live="polite">
              {isCopied ? 'Copied' : 'Copy prompt'}
            </span>
          </Button>
          <Button
            as={Link}
            to="/guides/getting-started"
            variant="outlined"
            intent="neutral"
            endIcon={<LuArrowRight />}
          >
            Getting started
          </Button>
        </Stack>
      </div>
    </Panel>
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
            <Link to="/components/Layout">responsive layouts</Link> for touch
            and keyboard. Search the sample shop and select a product to edit
            its price.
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
      <AgentPrompt />
      <ThemeGallery />
    </Stack>
  );
}
