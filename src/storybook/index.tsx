import '../global.scss';

import * as React from 'react';
import { render } from 'react-dom';
import { IoIosArrowBack, IoIosArrowDropleft } from 'react-icons/io';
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

const exampleColors = ['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'];

const THEMES = {
  default: createTheme({ colors: {} }),
  snittfart: createTheme({
    colors: {
      primary: '#d75648',
      formsBorderRadius: '6px',
      formsBorderWidth: '1px',
      formsBorder: '#e4e4e4',
      formsBorderBackground: '#f1f2f3'
    },
    focusRing: {
      color: '#e9958c'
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
  }),
  untzuntz: createTheme({
    colors: {
      primary: '#603e72',
      formsBorderRadius: '6px',
      formsBorderWidth: '2px',
      formsBorder: '#e1e1e1'
    },
    focusRing: {
      color: '#b076cf',
      width: '3px'
    }
  }),
  ...exampleColors.reduce<{ [key: string]: any }>((acc, color) => {
    acc[`color-${color}`] = createTheme({
      colors: { primary: color }
    });
    return acc;
  }, {})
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
  return (
    <div>
      <h2 className="dmk-text-title2 dmk-text-semibold">
        Welcome to <Logo size={20} />
      </h2>
      <p className="dmk-margin-top-m">
        {' '}
        <IoIosArrowBack className="dmk-animate-bounce-x" />
        Start browsing the component library
      </p>
    </div>
  );
}

function Logo({ size = 40 }: any) {
  return (
    <div
      style={{
        display: 'inline-block',
        background: '#282828',
        color: 'white',
        fontSize: size,
        padding: size / 4,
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
