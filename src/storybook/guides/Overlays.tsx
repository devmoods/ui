import { ProjectActions } from './examples/ProjectActions';
import projectActionsSource from './examples/ProjectActions.tsx?raw';
import {
  Choices,
  ComponentLink,
  Example,
  Points,
  Prose,
  Section,
} from './Guide';

import { ConfirmProvider } from '../../Confirm';

export function Content() {
  return (
    <>
      <Section title="Pick the right one">
        <Choices
          items={[
            {
              need: 'A short task, like an edit form',
              use: ['Modal'],
              why: 'It can be a sheet on phones, or a drawer from the side.',
            },
            {
              need: 'Are you sure?',
              use: ['Confirm', 'Dialog'],
              why: 'Both can wait for the server. Dialog has room for fields.',
            },
            {
              need: 'One line of text, like a new name',
              use: ['Prompt'],
              why: 'It takes the place of window.prompt().',
            },
            {
              need: 'A list of actions',
              use: ['DropdownMenu', 'ActionSheet'],
              why: 'ActionSheet has room for descriptions and search.',
            },
            {
              need: 'A little more next to a button',
              use: ['Popover'],
              why: 'For help, or a few filters.',
            },
            {
              need: 'The name of an icon',
              use: ['Tooltip'],
              why: 'Not for what the user must read.',
            },
            { need: 'It worked', use: ['Toast'] },
            {
              need: 'Something is wrong',
              use: ['Alert'],
              why: 'It stays on the page, so it is not an overlay.',
            },
            { need: 'Go to any page', use: ['CommandPalette'] },
          ]}
        />
      </Section>

      <Section title="Use them together">
        <Prose>
          A menu, a modal, a question and a toast. The modal and the question
          are sheets on phones, and can be swiped away.
        </Prose>
        {/* An app has this at the root. See Getting started. */}
        <ConfirmProvider>
          <Example file="ProjectActions.tsx" source={projectActionsSource}>
            <ProjectActions />
          </Example>
        </ConfirmProvider>
      </Section>

      <Section title="What you get">
        <Points>
          <li>
            Focus moves into what opens, and goes back to the button when it
            closes.
          </li>
          <li>Escape closes only the one on top.</li>
          <li>
            On Android, Back asks the top modal or sheet to close when the
            browser supports <code>CloseWatcher</code>. The page stays in place.
          </li>
          <li>
            A <code>Panel</code> or <code>Card</code> does not cut them off.
          </li>
        </Points>
      </Section>

      <Section title="What to remember">
        <Points>
          <li>
            <code>useConfirm</code>, <code>usePrompt</code>,{' '}
            <code>useToast</code> and <code>useActionSheet</code> need{' '}
            <code>ConfirmProvider</code>, <code>PromptProvider</code>,{' '}
            <code>ToastProvider</code> and <code>ActionSheetProvider</code> at
            the root of the app.
          </li>
          <li>Let the button say what it does: “Leave project”, not “OK”.</li>
          <li>
            For something that can be undone, do it at once and offer Undo in a{' '}
            <ComponentLink name="Toast" />. Do not ask first.
          </li>
          <li>Do not open a modal when the page loads.</li>
          <li>
            When each row opens the same <ComponentLink name="Modal" />, keep it
            mounted. With <code>useModalFor&lt;Person&gt;()</code>, call{' '}
            <code>open(person)</code> to show a row. Use <code>isOpen</code> for
            visibility. Calling <code>dismiss()</code> keeps the person in{' '}
            <code>value</code> while the modal slides away.
          </li>
        </Points>
      </Section>
    </>
  );
}
