import { useState } from 'react';

import { InviteForm } from './examples/InviteForm';
import inviteFormSource from './examples/InviteForm.tsx?raw';
import { wait } from './fakeServer';
import {
  Choices,
  ComponentLink,
  Example,
  Points,
  Prose,
  Section,
} from './Guide';

import { Switch } from '../../Switch';
import { CopyableCode } from '../CopyableCode';

const members = ['kari@example.com'];

function Invite() {
  const [offline, setOffline] = useState(false);

  return (
    <>
      <Switch
        checked={offline}
        onChange={(e) => setOffline(e.currentTarget.checked)}
      >
        Let the server fail
      </Switch>
      <Example file="InviteForm.tsx" source={inviteFormSource}>
        <InviteForm
          members={members}
          sendInvite={async () => {
            await wait(1000);
            if (offline) {
              throw new Error('The server is down');
            }
          }}
        />
      </Example>
    </>
  );
}

export function Content() {
  return (
    <>
      <Section title="A form from start to end">
        <Prose>
          Send an invite and see the button wait. Then try{' '}
          <code>kari@example.com</code>, who is already a member.
        </Prose>
        <Invite />
      </Section>

      <Section title="What to remember">
        <Points>
          <li>
            Every field has a <code>label</code>. A placeholder is not a label.
          </li>
          <li>
            <code>hint</code> helps before the user types. <code>error</code>{' '}
            says what is wrong and marks the field.
          </li>
          <li>
            <code>isPending</code> on the button stops a second submit.
          </li>
          <li>
            Show an error from the server in an <ComponentLink name="Alert" />{' '}
            in the form, and keep what the user wrote.
          </li>
          <li>
            Show that it worked with a <ComponentLink name="Toast" />.
          </li>
        </Points>
      </Section>

      <Section title="Pick the right field">
        <Choices
          items={[
            { need: 'Text', use: ['Input'] },
            { need: 'A number', use: ['NumberInput', 'Counter'] },
            { need: 'One of a few', use: ['RadioGroup', 'SegmentedControl'] },
            {
              need: 'One of many',
              use: ['Select', 'Picker'],
              why: 'Picker has search and icons, and can take more than one.',
            },
            { need: 'Free text with suggestions', use: ['Combobox'] },
            { need: 'Some of a few', use: ['CheckboxGroup'] },
            {
              need: 'On or off',
              use: ['Switch', 'Checkbox'],
              why: 'Use Switch when it works at once, without a save button.',
            },
            { need: 'A date or time', use: ['DatePicker', 'TimePicker'] },
            { need: 'Files', use: ['FileInput'] },
            { need: 'A code from SMS', use: ['OtpInput'] },
          ]}
        />
        <Prose>
          <ComponentLink name="Forms" /> shows them all together.
        </Prose>
      </Section>

      <Section title="Make the form from a schema">
        <Prose>
          For a big form, use our library{' '}
          <a href="https://www.npmjs.com/package/@devmoods/forms">
            @devmoods/forms
          </a>
          . You write one JSON Schema, and it gives you the fields, the
          validation and the type of the values.{' '}
          <a href="https://www.npmjs.com/package/@devmoods/forms-ui">
            @devmoods/forms-ui
          </a>{' '}
          has widgets made with the components here.
        </Prose>
        <CopyableCode
          title="Terminal"
          language="text"
          code="pnpm add @devmoods/forms @devmoods/forms-ui"
        />
        <Prose>It is a good choice when:</Prose>
        <Points>
          <li>the form has many fields, or fields that only show sometimes</li>
          <li>the form has steps, like a wizard</li>
          <li>the schema comes from a server</li>
        </Points>
        <Prose>
          For a few fields, like the invite form, the components alone are
          simpler.
        </Prose>
        <Prose>Before you start:</Prose>
        <Points>
          <li>The two packages need React 19.3 or newer.</li>
          <li>
            In Next.js, use <code>Form</code> in a file that starts with{' '}
            <code>&apos;use client&apos;</code>, as it takes functions as props.
          </li>
          <li>
            Their license is GPL-3.0, not MIT like this library. Check that your
            app can use them.
          </li>
        </Points>
      </Section>
    </>
  );
}
