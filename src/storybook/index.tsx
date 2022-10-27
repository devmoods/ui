import '../global.scss';

import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { IoIosArrowBack } from 'react-icons/io';
import {
  NavLink,
  Route,
  BrowserRouter as Router,
  Routes,
  useLocation,
  useParams
} from 'react-router-dom';

import * as AccordionStories from '../Accordion.stories';
import { Alert } from '../Alert';
import * as AlertStories from '../Alert.stories';
import * as BadgeStories from '../Badge.stories';
import { Button } from '../Button';
import * as ButtonStories from '../Button.stories';
import * as CheckboxStories from '../Checkbox.stories';
import * as CheckboxGroupStories from '../CheckboxGroup.stories';
import * as CircularProgressStories from '../CircularProgress.stories';
import * as DialogStories from '../Dialog.stories';
import * as DropdownMenuStories from '../DropdownMenu.stories';
import { ErrorBoundary } from '../ErrorBoundary';
import * as FormsStories from '../Forms.stories';
import { Input } from '../Input';
import * as InputStories from '../Input.stories';
import { Stack } from '../Layout';
import * as LayoutStories from '../Layout.stories';
import * as LoaderStories from '../Loader.stories';
import * as ModalStories from '../Modal.stories';
import * as ProgressBarStories from '../ProgressBar.stories';
import * as RadioGroupStories from '../RadioGroup.stories';
import * as RatingStories from '../Rating.stories';
import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  useResponsiveSidebarAppLayoutGlobalSidebar
} from '../ResponsiveSidebarApp';
import { Select } from '../Select';
import * as SelectStories from '../Select.stories';
import { ShareButton } from '../ShareButton';
import * as SwitchStories from '../Switch.stories';
import * as TableStories from '../Table/Table.stories';
import * as TextStories from '../Text.stories';
import { ThemeProvider, useBreakpoints, useTheme } from '../theme';
import * as ThemeStories from '../theme.stories';
import { useResponsiveValue } from '../useResponsiveValue';
import { ScrollToTop } from '../useScrollToTop';
import { cx } from '../utils';
import { AuthProvider, useAuth, useEmailPasswordLoginMutation } from './auth';
import styles from './storybook.module.scss';
import { themes } from './themes';

const ComingSoon = { Basic: () => <>Coming Soon</> };

const AvatarStories = ComingSoon;
const BreadcrumbsStories = ComingSoon;
const DateInputStories = ComingSoon;
const PopoverStories = ComingSoon;

interface StoryProps {
  action?: (event: string) => () => void;
}

type Story = React.ComponentType<StoryProps>;

const STORIES: Record<string, Record<string, Story>> = {
  AccordionStories,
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
  ModalStories,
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

function LoginForm() {
  const auth = useAuth();

  const emailRef = React.useRef<HTMLInputElement>();
  const passwordRef = React.useRef<HTMLInputElement>();
  const [mutation, login] = useEmailPasswordLoginMutation();

  const handleSubmit: React.FormEventHandler = async e => {
    e.preventDefault();
    login({
      email: emailRef.current?.value || '',
      password: passwordRef.current?.value || ''
    });
  };

  if (auth.currentUser) {
    return (
      <Stack spacing="s">
        <div>
          Logged in as <strong>{auth.currentUser?.name}</strong>
        </div>
        <Button onClick={auth.logout} variant="outlined">
          Logout
        </Button>
      </Stack>
    );
  }

  return (
    <Stack as="form" onSubmit={handleSubmit}>
      {mutation.error && (
        <Alert intent="error" title="Failed to login">
          Make sure the email and password is correct
        </Alert>
      )}
      <Input ref={emailRef} placeholder="Email" />
      <Input ref={passwordRef} placeholder="Password" type="password" />
      <Button type="submit">Login</Button>
    </Stack>
  );
}

function Sidebar() {
  const menu = useResponsiveSidebarAppLayoutGlobalSidebar();
  const isMobile = useResponsiveValue([true, false, false]);

  return (
    <>
      <BreakpointTester />
      <LoginForm />
      <nav aria-labelledby="sidebar-header-guide" className="dmk-margin-top-l">
        <h3
          className="dmk-text-subhead dmk-text-semibold dmk-margin-top-m dmk-margin-bottom-s"
          id="sidebar-header-guide"
          style={{ textTransform: 'uppercase' }}
        >
          Guide
        </h3>
        <ul>
          <li>
            <NavLink
              to="/"
              className={({ isActive }) =>
                cx(styles.sidebarLink, isActive && styles.sidebarLinkActive)
              }
            >
              Home
            </NavLink>
          </li>
        </ul>
      </nav>

      <nav aria-labelledby="sidebar-header-components">
        <h3
          className="dmk-text-subhead dmk-text-semibold dmk-margin-top-m dmk-margin-bottom-s"
          id="sidebar-header-components"
          style={{ textTransform: 'uppercase' }}
        >
          Components
        </h3>
        <ul>
          {Object.keys(STORIES).map(story => {
            const component = story.replace('Stories', '');
            return (
              <li key={component}>
                <NavLink
                  to={`/components/${component}`}
                  className={({ isActive }) =>
                    cx(styles.sidebarLink, isActive && styles.sidebarLinkActive)
                  }
                  onClick={() => {
                    if (isMobile) {
                      menu.disable();
                    }
                  }}
                >
                  {component}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function ThemePicker() {
  const { setTheme } = useTheme();
  const options = Object.keys(themes).map(theme => [theme, theme] as const);
  const handleChange: React.ChangeEventHandler<HTMLSelectElement> = e => {
    setTheme(themes[e.currentTarget.value as keyof typeof themes]);
  };

  return (
    <Select onChange={handleChange}>
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </Select>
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

function Viewport(
  props: React.HTMLProps<HTMLDivElement> & { className?: string }
) {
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
      <ScrollToTop key={storyName} />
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
                  <Story action={event => () => console.log(event)} />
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
      className="tx-fade-in"
    >
      @devmoods/ui
    </div>
  );
}

export function App() {
  const location = useLocation();
  return (
    <ResponsiveSidebarAppLayout
      header={
        <ResponsiveSidebarAppHeader logo={<Logo />}>
          <Stack horizontal style={{ maxWidth: 400 }}>
            <ThemePicker />
            <ShareButton
              title="@devmoods/ui"
              url={`${window.location.origin}${location.pathname}`}
            />
          </Stack>
        </ResponsiveSidebarAppHeader>
      }
      sidebar={<Sidebar />}
      maxWidth="1000px"
    >
      <Routes>
        <Route path="/components/:component" element={<StoryComponent />} />
        <Route path="/" element={<InitialContent />} />
      </Routes>
    </ResponsiveSidebarAppLayout>
  );
}

function Root() {
  return (
    <React.StrictMode>
      <ErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <Router>
              <App />
            </Router>
          </AuthProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </React.StrictMode>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
