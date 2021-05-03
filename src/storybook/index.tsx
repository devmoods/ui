import '../global.scss';

import * as React from 'react';
import { render } from 'react-dom';
import { IoIosArrowBack } from 'react-icons/io';
import {
  Link,
  Route,
  BrowserRouter as Router,
  Routes,
  useParams
} from 'react-router-dom';

import * as AlertStories from '../Alert.stories';
import * as BadgeStories from '../Badge.stories';
import * as ButtonStories from '../Button.stories';
import * as CheckboxStories from '../Checkbox.stories';
import * as CheckboxGroupStories from '../CheckboxGroup.stories';
import * as CircularProgressStories from '../CircularProgress.stories';
import * as DialogStories from '../Dialog.stories';
import * as DropdownMenuStories from '../DropdownMenu.stories';
import { ErrorBoundary } from '../ErrorBoundary';
import * as FormsStories from '../Forms.stories';
import HamburgerButton from '../HamburgerButton';
import * as InputStories from '../Input.stories';
import { Stack } from '../Layout';
import * as LayoutStories from '../Layout.stories';
import * as LoaderStories from '../Loader.stories';
import * as ProgressBarStories from '../ProgressBar.stories';
import * as RadioGroupStories from '../RadioGroup.stories';
import * as RatingStories from '../Rating.stories';
import { Select, SelectOption } from '../Select';
import * as SelectStories from '../Select.stories';
import * as SwitchStories from '../Switch.stories';
import * as TableStories from '../Table/Table.stories';
import * as TextStories from '../Text.stories';
import { ThemeProvider, createTheme, useBreakpoints, useTheme } from '../theme';
import * as ThemeStories from '../theme.stories';
import { UseBoolean, useBoolean } from '../useBoolean';
import { useResponsiveValue } from '../useResponsiveValue';
import { cx } from '../utils';
import styles from './storybook.module.scss';

const GlobalMenuContext = React.createContext<UseBoolean | null>(null);

function useGlobalMenu() {
  const context = React.useContext(GlobalMenuContext);
  if (context == null) {
    throw new Error('MenuOpenContext not available');
  }
  return context;
}

const ComingSoon = { Basic: () => <>Coming Soon</> };

const AvatarStories = ComingSoon;
const BreadcrumbsStories = ComingSoon;
const DateInputStories = ComingSoon;
const PopoverStories = ComingSoon;

const STORIES = {
  AlertStories,
  AvatarStories,
  BadgeStories,
  BreadcrumbsStories,
  ButtonStories,
  CheckboxStories,
  CheckboxGroupStories,
  CircularProgressStories,
  DateInputStories,
  DialogStories,
  DropdownMenuStories,
  FormsStories,
  InputStories,
  LayoutStories,
  LoaderStories,
  PopoverStories,
  ProgressBarStories,
  RadioGroupStories,
  RatingStories,
  SelectStories,
  SwitchStories,
  TableStories,
  TextStories,
  ThemeStories
};

function Sidebar() {
  const menu = useGlobalMenu();
  const isMobile = useResponsiveValue([true, false, false]);

  return (
    <div
      className={cx(
        styles.sidebar,
        isMobile && styles.mobile,
        menu.value && styles.open
      )}
    >
      <BreakpointTester />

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
              <Link
                to={`/components/${component}`}
                onClick={() => {
                  if (isMobile) {
                    menu.disable();
                  }
                }}
              >
                {component}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const exampleColors = ['#0074d9', '#9c27b0', '#546e7a', '#c2185b', '#444444'];

const THEMES = {
  default: createTheme({}),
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

  const alignSelf = useResponsiveValue(['stretch', 'center', 'center']);

  const handleChange: React.ChangeEventHandler<HTMLSelectElement> = e => {
    setTheme(THEMES[e.currentTarget.value as keyof typeof THEMES]);
  };

  return (
    <div style={{ alignSelf, minWidth: 200 }}>
      <Select options={options} onChange={handleChange} />
    </div>
  );
}

function BreakpointTester() {
  const breakpoints = useBreakpoints();
  return (
    <div
      style={{ fontSize: 14, background: '#eee', borderRadius: 4 }}
      className="dmk-text-500 dmk-margin-bottom-m dmk-padding-s"
    >
      Breakpoints <code>{JSON.stringify(breakpoints)}</code>
    </div>
  );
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
    <div className="dmk-padding-top-xl">
      <h1
        className="dmk-text-large-title z-2"
        style={{
          position: 'sticky',
          top: 0,
          background: 'white',
          paddingTop: 20,
          paddingBottom: 30
        }}
      >
        {component}
      </h1>
      <Stack className="dmk-margin-top-l" spacing="xxl">
        {stories.map(([name, Story]) => {
          return (
            <div key={name}>
              <h2
                className="dmk-text-title3 dmk-text-semibold dmk-padding-bottom-s"
                style={{ borderBottom: '1px solid #eee' }}
              >
                {name}
              </h2>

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
  const menu = useGlobalMenu();
  const isMobile = useResponsiveValue([true, false, false]);

  return (
    <Stack
      horizontal={[false, true, true]}
      justifyContent="space-between"
      alignItems="center"
      className={cx(styles.header, isMobile && styles.mobile)}
    >
      <Stack horizontal alignItems="center" justifyContent="space-between">
        {isMobile && (
          <HamburgerButton open={menu.value} onClick={menu.toggle} />
        )}
        <Logo />
      </Stack>
      <ThemePicker />
    </Stack>
  );
}

export function App() {
  const menuOpen = useBoolean(true);
  const isMobile = useResponsiveValue([true, false, false]);

  React.useLayoutEffect(() => {
    if (!isMobile) {
      menuOpen.enable();
    } else if (isMobile) {
      menuOpen.disable();
    }
  }, [isMobile]);

  return (
    <GlobalMenuContext.Provider value={menuOpen}>
      <div className={cx(styles.root, isMobile && styles.mobile)}>
        <Header />
        <div className={cx(styles.contentContainer, isMobile && styles.mobile)}>
          <Sidebar />
          <div className={styles.content}>
            <Routes>
              <Route
                path="/components/:component"
                element={<StoryComponent />}
              />
              <Route path="/" element={<InitialContent />} />
            </Routes>
          </div>
        </div>
      </div>
    </GlobalMenuContext.Provider>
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
