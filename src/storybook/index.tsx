import '../global.scss';

import * as React from 'react';
import { render } from 'react-dom';
import {
  Link,
  Route,
  BrowserRouter as Router,
  Routes,
  useParams
} from 'react-router-dom';

import { Accordion, AccordionRow } from '../Accordion';
import { Alert } from '../Alert';
import * as AlertStories from '../Alert.stories';
import { Badge } from '../Badge';
import * as BadgeStories from '../Badge.stories';
import { Button } from '../Button';
import * as ButtonStories from '../Button.stories';
import { Checkbox } from '../Checkbox';
import * as CheckboxStories from '../Checkbox.stories';
import { CheckboxGroup, useCheckboxGroupState } from '../CheckboxGroup';
import * as CheckboxGroupStories from '../CheckboxGroup.stories';
import { CircularProgress } from '../CircularProgress';
import * as CircularProgressStories from '../CircularProgress.stories';
import { Counter } from '../Counter';
import * as DialogStories from '../Dialog.stories';
import * as DropdownMenuStories from '../DropdownMenu.stories';
import { ErrorBoundary } from '../ErrorBoundary';
import * as FormsStories from '../Forms.stories';
import HamburgerButton from '../HamburgerButton';
import { Input } from '../Input';
import * as InputStories from '../Input.stories';
import { Spacer, Stack } from '../Layout';
import * as LayoutStories from '../Layout.stories';
import * as LoaderStories from '../Loader.stories';
import { Modal, useModalState } from '../Modal';
import * as ProgressBarStories from '../ProgressBar.stories';
import { Radio, RadioGroup, useRadioGroupState } from '../RadioGroup';
import * as RadioGroupStories from '../RadioGroup.stories';
import * as RatingStories from '../Rating.stories';
import { Select, SelectOption } from '../Select';
import * as SelectStories from '../Select.stories';
import * as TableStories from '../Table/Table.stories';
import * as TextStories from '../Text.stories';
import { ThemeProvider, createTheme, useBreakpoints, useTheme } from '../theme';
import * as ThemeStories from '../theme.stories';
import { useBoolean } from '../useBoolean';
import { useResponsiveValue } from '../useResponsiveValue';
import { cx } from '../utils';
import styles from './storybook.module.scss';

const STORIES = {
  AlertStories,
  BadgeStories,
  ButtonStories,
  CheckboxStories,
  CheckboxGroupStories,
  CircularProgressStories,
  DialogStories,
  DropdownMenuStories,
  FormsStories,
  InputStories,
  LayoutStories,
  LoaderStories,
  ProgressBarStories,
  RadioGroupStories,
  RatingStories,
  SelectStories,
  TableStories,
  TextStories,
  ThemeStories
};

function Sidebar() {
  return (
    <div className={styles.sidebar}>
      <ul>
        <li>
          <Link to="/">Home</Link>
        </li>
      </ul>

      <h3 className="dmk-text-headline dmk-text-semibold dmk-margin-top-m dmk-margin-bottom-s">
        Components
      </h3>
      <ul>
        {Object.keys(STORIES).map(story => {
          const component = story.replace('Stories', '');
          return (
            <li key={component}>
              <Link to={`/components/${component}`}>{component}</Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Section({ component, children }: any) {
  return (
    <div>
      <h3
        style={{
          marginBottom: 24,
          padding: '12px 0',
          borderBottom: '2px dashed #eee'
        }}
      >
        <code>{`<${component}/>`}</code>
      </h3>
      {children}
    </div>
  );
}

function createThemeFromPrimaryColor(color: string) {
  return createTheme({
    colors: { primary: color }
  });
}

const exampleColors = ['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'];

const THEMES = {
  default: createTheme({ colors: {} }),
  snittfart: createTheme({
    colors: {
      primary: '#d75648',
      focusRing: '#7EB1F6',
      formsBorderRadius: '6px',
      formsBorderWidth: '1px',
      formsBorder: '#e4e4e4',
      formsBorderBackground: '#f1f2f3'
    }
  }),
  stonks: createTheme({
    colors: {
      primary: '#454545',
      formsBorderRadius: '6px',
      formsBorderWidth: '0px',
      formsBackground: '#f2f2f2',
      formsBackgroundHover: '#f0f0f0'
    }
  }),
  groceries: createTheme({
    colors: {
      primary: '#2c313b',
      formsBorderRadius: '6px',
      formsBorderWidth: '0px',
      formsBackground: '#f2f2f2',
      formsBackgroundHover: '#f0f0f0'
    },
    focusRing: {
      color: 'rgba(0, 0, 0, .7)',
      width: '2px'
    }
  })
};

function ThemePicker() {
  const { setTheme } = useTheme();
  const options = Object.keys(THEMES).map(
    theme => [theme, theme] as SelectOption
  );

  const handleChange: React.ChangeEventHandler<HTMLSelectElement> = e => {
    setTheme(THEMES[e.currentTarget.value as keyof typeof THEMES]);
  };
  return (
    <div style={{ width: 200 }}>
      <Select options={options} onChange={handleChange} />
    </div>
  );
}

function BreakpointTester() {
  const breakpoints = useBreakpoints();
  return <pre>{JSON.stringify(breakpoints)}</pre>;
}

function Viewport(props: React.HTMLProps<HTMLDivElement>) {
  return <div {...props} className={cx(styles.viewport, props.className)} />;
}

function StoryComponent() {
  const { component } = useParams();
  const storyName = `${component}Stories`;

  if (!(storyName in STORIES)) {
    throw new Error(`Unknown story ${storyName}`);
  }

  const stories = Object.entries(STORIES[storyName as keyof typeof STORIES]);

  return (
    <div>
      <h1 className="dmk-text-large-title">{component}</h1>
      <Stack className="dmk-margin-top-l" spacing="l">
        {stories.map(([name, Story]) => {
          return (
            <div key={name}>
              <h2 className="dmk-text-title3 dmk-text-semibold">{name}</h2>

              <div className="dmk-margin-top-m">
                <Viewport>
                  <Story action={() => {}} />
                </Viewport>
              </div>
            </div>
          );
        })}
      </Stack>
    </div>
  );
}

function InitialContent() {
  const [checked, setChecked] = React.useState(false);
  const radioGroupState = useRadioGroupState();
  const checkboxGroupState = useCheckboxGroupState(['two']);
  const [toggleModal, modalProps] = useModalState();
  const [selectedValue, setSelectedValue] = React.useState<string>('');

  return (
    <Stack spacing="xxl">
      <Section component="Badge">
        <Stack horizontal spacing="m">
          <Badge>Hello World</Badge>
          <Badge intent="danger">1st</Badge>
          <Badge intent="none">2nd</Badge>
          <Badge>Great choice</Badge>
        </Stack>
      </Section>
      <Section component="Input">
        <Input
          label="Username"
          hint="A short memorable name"
          placeholder="james"
        />
      </Section>

      <Section component="Checkbox">
        <Checkbox
          checked={checked}
          onChange={e => setChecked(e.target.checked)}
        >
          I understand
        </Checkbox>

        <Spacer />

        <CheckboxGroup name="numbers" {...checkboxGroupState}>
          <Checkbox value="one">One</Checkbox>
          <Checkbox value="two">Two</Checkbox>
          <Checkbox value="three">Three</Checkbox>
        </CheckboxGroup>
      </Section>

      <Section component="RadioGroup">
        <RadioGroup name="test" {...radioGroupState}>
          <Radio value="foo">Foo</Radio>
          <Radio value="bar">Bar</Radio>
        </RadioGroup>
      </Section>

      <Section component="Counter">
        <Counter id="" name="" value={0} onChange={() => {}} />
      </Section>

      <Section component="Select">
        <Select
          onChange={e => setSelectedValue(e.target.value)}
          value={selectedValue}
          options={[
            ['', ''],
            ['A', 'Label A'],
            ['B', 'Label B']
          ]}
        />
      </Section>

      <Section component="CircularProgress">
        <Stack horizontal>
          <CircularProgress />
          <CircularProgress size={32} thickness={2} />
        </Stack>
      </Section>

      <Section component="Button">
        <Stack alignItems="flex-start">
          <Stack horizontal>
            <Button>Submit</Button>
            <Button variant="text">Go back</Button>
          </Stack>

          <Button color="#343434">Continue with Google</Button>
        </Stack>
      </Section>

      <Section component="Alert">
        <Alert title="Error" intent="error" onClose={() => {}}>
          Something happened.
        </Alert>
      </Section>

      <Section component="Accordion">
        <Accordion>
          <AccordionRow title="Question A">Yes, we can!</AccordionRow>
          <AccordionRow title="Question B">
            Just press this button <Button>Submit</Button>
          </AccordionRow>
        </Accordion>
      </Section>

      <Section component="Modal">
        <Button onClick={toggleModal}>Toggle</Button>
        <Modal {...modalProps}>Hello World</Modal>
      </Section>
    </Stack>
  );
}

function Logo() {
  return (
    <div
      style={{
        background: '#282828',
        color: 'white',
        fontSize: 40,
        padding: 16,
        fontWeight: 600,
        letterSpacing: -2,
        transform: 'rotate(1deg)',
        userSelect: 'none'
      }}
    >
      @devmoods/ui
    </div>
  );
}

function Header() {
  const menuOpen = useBoolean();
  const hamburgerMenu = useResponsiveValue([true, false, false]);

  return (
    <Stack
      horizontal={[false, true, true]}
      justifyContent="space-between"
      alignItems="center"
      className={styles.header}
    >
      <Stack horizontal alignItems="center" justifyContent="space-between">
        {hamburgerMenu && (
          <HamburgerButton open={menuOpen.value} onClick={menuOpen.toggle} />
        )}
        <Logo />
      </Stack>
      <ThemePicker />
      <BreakpointTester />
    </Stack>
  );
}

export function App() {
  return (
    <div className={styles.root}>
      <Header />
      <div className={styles.contentContainer}>
        <Sidebar />
        <div className={styles.content}>
          <Routes>
            <Route path="/components/:component" element={<StoryComponent />} />
            <Route path="/" element={<InitialContent />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}

function Root() {
  return (
    <React.StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <Router>
            <App />
          </Router>
        </ThemeProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}

render(<Root />, document.getElementById('root'));
