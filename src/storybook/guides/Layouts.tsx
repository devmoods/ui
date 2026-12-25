import { Plans } from './examples/Plans';
import plansSource from './examples/Plans.tsx?raw';
import { Steps } from './examples/Steps';
import stepsSource from './examples/Steps.tsx?raw';
import { Toolbar } from './examples/Toolbar';
import toolbarSource from './examples/Toolbar.tsx?raw';
import { ComponentLink, Example, Points, Prose, Section } from './Guide';

export function Content() {
  return (
    <>
      <Section title="Rows and columns">
        <Prose>
          Use <ComponentLink name="Stack" /> and not your own flexbox CSS. It is
          a column, or a row with <code>horizontal</code>. <code>spacing</code>{' '}
          is the gap between the items, from <code>none</code> to{' '}
          <code>xxl</code>.
        </Prose>
        <Example file="Toolbar.tsx" source={toolbarSource}>
          <Toolbar />
        </Example>
        <Prose>
          A Stack takes the full width. <code>inline</code> on the inner one
          keeps the buttons together.
        </Prose>
      </Section>

      <Section title="Change it on bigger screens">
        <Prose>
          Give a prop a list of three values: phone, tablet and desktop. This
          one is a column on phones, and a row from tablets up. Turn the phone
          or resize the window to see it.
        </Prose>
        <Example file="Steps.tsx" source={stepsSource}>
          <Steps />
        </Example>
        <Prose>
          Tablet starts at 600px and desktop at 1200px, if the theme does not
          change it.
        </Prose>
      </Section>

      <Section title="Cards in a grid">
        <Prose>
          <ComponentLink name="Grid" /> fits as many columns as there is room
          for, so you do not need breakpoints.
        </Prose>
        <Example file="Plans.tsx" source={plansSource}>
          <Plans />
        </Example>
      </Section>

      <Section title="The frame of the app">
        <Points>
          <li>
            <ComponentLink name="ResponsiveSidebarApp" /> has a header and a
            sidebar. On phones the sidebar is a menu. This site uses it.
          </li>
          <li>
            <ComponentLink name="Hero" /> and <ComponentLink name="Footer" />{' '}
            are the top and bottom of a front page.
          </li>
          <li>
            <ComponentLink name="MobileNavigationStack" /> keeps the draft and
            the scroll position when the user goes back.
          </li>
        </Points>
      </Section>
    </>
  );
}
