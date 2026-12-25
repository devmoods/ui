import { Link } from 'react-router';

import providersSource from './examples/Providers.tsx?raw';
import { Signup } from './examples/Signup';
import signupSource from './examples/Signup.tsx?raw';
import { Example, Points, Prose, Section } from './Guide';

import { CopyableCode, toAppSource } from '../CopyableCode';

const providers = `'use client'; // needed in Next.js, harmless elsewhere

import '@devmoods/ui/global.css'; // reset, text and spacing classes
import '@devmoods/ui/styles.css'; // component styles
${toAppSource(providersSource)}`;

const agentRules = `## UI

Build the UI with \`@devmoods/ui\`. Before writing UI code, read
\`node_modules/@devmoods/ui/llms.txt\` and follow its rules and examples.`;

export function Content() {
  return (
    <>
      <Section title="Install">
        <Prose>You need React 19.2 or newer.</Prose>
        <CopyableCode
          title="Terminal"
          language="text"
          code="pnpm add @devmoods/ui react-icons"
        />
      </Section>

      <Section title="Add styles and providers">
        <Prose>
          Put this around your app, once. It sets the theme, dark mode and
          language, and lets you show toasts, questions and action sheets.
        </Prose>
        <CopyableCode title="Providers.tsx" code={providers} />
        <Prose>
          The default font is Inter, with Plus Jakarta Sans for headings. The
          library does not load fonts, so load them yourself, or set your own in{' '}
          <Link to="/guides/theming">the theme</Link>.
        </Prose>
      </Section>

      <Section title="Make your first form">
        <Prose>
          The email field has a label and is checked by the browser. The toast
          tells the user that it worked.
        </Prose>
        <Example file="Signup.tsx" source={signupSource}>
          <Signup />
        </Example>
      </Section>

      <Section title="Next.js">
        <Points>
          <li>A Server Component can render the components.</li>
          <li>
            Start the file with <code>&apos;use client&apos;</code> when it uses
            hooks, <code>createTheme</code>, or event handlers like{' '}
            <code>onClick</code>.
          </li>
          <li>
            <code>as={'{Link}'}</code> also needs{' '}
            <code>&apos;use client&apos;</code>.
          </li>
        </Points>
      </Section>

      <Section title="Build with an AI agent">
        <Prose>
          The package has a full guide for agents,{' '}
          <a href="https://github.com/devmoods/ui/blob/main/llms.txt">
            llms.txt
          </a>
          . Add this to the <code>AGENTS.md</code> or <code>CLAUDE.md</code> of
          your app.
        </Prose>
        <CopyableCode title="AGENTS.md" language="text" code={agentRules} />
      </Section>
    </>
  );
}
