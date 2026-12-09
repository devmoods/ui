import '../global.scss';
// eslint-disable-next-line import/order
import styles from './storybook.module.scss';

import {
  useRef,
  type ComponentType,
  createContext,
  type SubmitEventHandler,
  type ChangeEventHandler,
  type HTMLProps,
  type ReactNode,
  useReducer,
  useDeferredValue,
  use,
  startTransition,
  useId,
  useSyncExternalStore,
} from 'react';
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineComputerDesktop,
  HiOutlineDevicePhoneMobile,
  HiOutlineUserCircle,
} from 'react-icons/hi2';
import {
  IoIosArrowBack,
  IoIosDesktop,
  IoIosEye,
  IoIosEyeOff,
  IoIosPhoneLandscape,
  IoIosTabletLandscape,
  IoIosRefresh,
} from 'react-icons/io';
import { Panel, Group, Separator } from 'react-resizable-panels';
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router';

import { useAuth, useEmailPasswordLoginMutation } from './auth';
import {
  DefaultThemeStore,
  GroupByCategoryStore,
  LayoutStore,
  LocaleStore,
  locales,
} from './store';
import { orderStories } from './storyOrder';
import {
  getStoryDescription,
  StoryDescription,
  StorySource,
} from './StorySource';
import { ThemeGallery } from './ThemeGallery';
import {
  getDarkTheme,
  themeLabel,
  themes,
  toThemeKey,
  type ThemeKey,
} from './themes';

import { Alert } from '../Alert';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { DarkModeSwitch } from '../DarkModeSwitch';
import { Divider } from '../Divider';
import { DropdownMenu } from '../DropdownMenu';
import { Input, useInputState } from '../Input';
import { Spacer, Stack } from '../Layout';
import { Loader } from '../Loader';
import { Logo } from '../Logo';
import { Panel as Paper } from '../Panel';
import { Picker, type PickerOption } from '../Picker';
import { Popover } from '../Popover';
import { Radio, RadioGroup } from '../RadioGroup';
import {
  ResponsiveMobileAppHeader,
  ResponsiveMobileAppLayout,
} from '../ResponsiveMobileApp';
import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarSection,
  ResponsiveSidebarAppSidebarMenuItem,
} from '../ResponsiveSidebarApp';
import { SearchInput } from '../SearchInput';
import { Select } from '../Select';
import { ShareButton } from '../ShareButton';
import { Switch } from '../Switch';
import { Tabs, Tab, TabList, TabPanel } from '../Tabs';
import { convertToDarkTheme, useBreakpoints, useDarkMode } from '../theme';
import { useToast } from '../Toast';
import { Tooltip } from '../Tooltip';
import { useBoolean } from '../useBoolean';
import { useQuery } from '../useQuery';
import { useResponsiveValue } from '../useResponsiveValue';
import { ScrollToTop } from '../useScrollToTop';
import { cx, groupBy } from '../utils';

export interface StoryProps {
  action: (...args: any[]) => () => void;
}

export type Story = ComponentType<StoryProps>;

async function getStories() {
  // @ts-expect-error: vite glob import
  const modules = import.meta.glob('../**/*.stories.tsx');

  const getModule = async (
    fn: () => Promise<Record<string, any>>,
    key: string,
  ) => {
    const mod = await fn();

    const normalize = (value: string) => {
      const segments = value
        .replace('.stories.tsx', '')
        .replace(/[.]/g, '')
        .slice(1)
        .split('/');

      return segments[segments.length - 1];
    };

    const {
      default: _default,
      category,
      controls: _controls,
      // Added by `storySourcePlugin` in vite.config.ts.
      storySources = {},
      ...storyExports
    } = mod;

    const sources: Record<string, string> = storySources;
    const stories: Record<string, ComponentType<StoryProps>> = orderStories(
      storyExports,
      sources,
    );

    return [
      `${normalize(key)}Stories`,
      { category, stories, sources },
    ] as const;
  };

  return Object.fromEntries(
    await Promise.all(
      Object.keys(modules)
        .sort()
        .map((moduleKey) => getModule(modules[moduleKey], moduleKey)),
    ),
  );
}

export function LoginForm() {
  const showPassword = useBoolean();
  const auth = useAuth();

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const mutation = useEmailPasswordLoginMutation();

  const handleSubmit: SubmitEventHandler = async (e) => {
    e.preventDefault();
    await mutation.mutate({
      email: emailRef.current?.value || '',
      password: passwordRef.current?.value || '',
    });
  };

  if (auth.currentUser) {
    const name = auth.currentUser.name;
    return (
      <Stack spacing="m">
        <Stack horizontal alignItems="center">
          <Avatar name={name} aria-hidden />
          <div>
            Hello, <strong>{auth.currentUser?.name}!</strong>
          </div>
        </Stack>
        <div>
          <Button onClick={auth.logout} variant="outlined">
            Sign out
          </Button>
        </div>
      </Stack>
    );
  }

  return (
    <Stack
      as="form"
      onSubmit={handleSubmit}
      style={{ maxWidth: 400, margin: '0 auto' }}
    >
      <div>
        <h1 className="dmk-text-title2 dmk-text-semibold">Sign in</h1>
        <p className="dmk-margin-top-xs dmk-text-muted">
          This is a demo. Use any email and a password with at least 4
          characters.
        </p>
      </div>
      {mutation.error && (
        <Alert
          intent="error"
          title="Could not sign in"
          onClose={mutation.reset}
        >
          Check that the email and password are correct.
        </Alert>
      )}
      <Input
        ref={emailRef}
        id="email"
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
      />

      <Input
        ref={passwordRef}
        id="password"
        name="password"
        label="Password"
        type={showPassword.value ? 'text' : 'password'}
        autoComplete="current-password"
        required
        minLength={4}
        endAdornment={
          <Button
            variant="text"
            className={styles.passwordToggle}
            aria-label="Show password"
            aria-pressed={showPassword.value}
            onClick={showPassword.toggle}
          >
            {showPassword.value ? (
              <IoIosEyeOff aria-hidden />
            ) : (
              <IoIosEye aria-hidden />
            )}
          </Button>
        }
      />

      <Switch>Remember me</Switch>
      <Button
        type="submit"
        disabled={mutation.loading}
        isPending={mutation.loading}
      >
        Sign in
      </Button>
    </Stack>
  );
}

function LanguageSelect() {
  return (
    <Select label="Preferred language" placeholder="Select language">
      <option value="en">English</option>
      <option value="nb">Norsk bokmål</option>
      <option value="sv">Svenska</option>
      <option value="da">Dansk</option>
    </Select>
  );
}

function useSaveSettings(): SubmitEventHandler<HTMLFormElement> {
  const toast = useToast();
  return (e) => {
    e.preventDefault();
    toast({
      intent: 'success',
      title: 'Changes saved',
      description: 'Your settings are updated.',
    });
  };
}

export function AccountSettings() {
  const auth = useAuth();
  const handleSubmit = useSaveSettings();
  return (
    <Stack>
      <Stack as="form" spacing="l" onSubmit={handleSubmit}>
        <Input
          label="Username"
          hint="This cannot be changed"
          disabled
          value={auth.currentUser?.name}
        />
        <Input
          hint="Your date of birth is used to calculate your age."
          label="Date of birth"
          type="date"
        />
        <LanguageSelect />

        <div className="dmk-margin-top-l">
          <Button type="submit">Save changes</Button>
        </div>
      </Stack>
    </Stack>
  );
}

export function AppearanceSettings() {
  const handleSubmit = useSaveSettings();

  const groupByCategory = GroupByCategoryStore.useValue();
  const setGroupByCategory = GroupByCategoryStore.useDispatch();

  return (
    <Stack as="form" spacing="l" onSubmit={handleSubmit}>
      <Switch
        checked={groupByCategory}
        onChange={(e) => setGroupByCategory(e.currentTarget.checked)}
      >
        Group components by category in the menu
      </Switch>
      <Switch name="cursorPointer">
        Use <code>pointer</code> cursor
      </Switch>

      <div className="dmk-margin-top-l">
        <Button type="submit">Save changes</Button>
      </div>
    </Stack>
  );
}

function SettingsPage() {
  const { pathname } = useLocation();

  return (
    <div>
      <h1 className="dmk-text-large-title dmk-margin-top-xxl">Settings</h1>

      <Tabs active={pathname}>
        <TabList aria-label="Navigation" className="dmk-margin-top-xl">
          <Tab as={Link} to="/settings/profile">
            Profile
          </Tab>
          <Tab as={Link} to="/settings/appearance">
            Appearance
          </Tab>
        </TabList>

        <div className="dmk-margin-top-xl">
          <TabPanel>
            <Outlet />
          </TabPanel>
        </div>
      </Tabs>
    </div>
  );
}

function Sidebar() {
  const stories = useStories();
  const search = useInputState('');
  const searchValue = useDeferredValue(search.value);

  const groupByCategory = GroupByCategoryStore.useValue();

  const storyKeys = Object.keys(stories).filter((story) =>
    story.toLocaleLowerCase().includes(search.value.toLocaleLowerCase()),
  );

  const storiesByCategory = groupByCategory
    ? groupBy(storyKeys, (storyKey) => {
        return stories[storyKey].category ?? 'uncategorized';
      })
    : { default: storyKeys };

  return (
    <>
      <BreakpointTester />
      <ResponsiveSidebarAppSidebarSection
        title="Guide"
        className="dmk-margin-top-m"
      >
        <ul className="dmk-margin-top-s">
          <li>
            <ResponsiveSidebarAppSidebarMenuItem as={NavLink} to="/">
              Home
            </ResponsiveSidebarAppSidebarMenuItem>
          </li>
        </ul>
      </ResponsiveSidebarAppSidebarSection>

      <ResponsiveSidebarAppSidebarSection
        title="Components"
        className="dmk-margin-top-m"
      >
        <div className="dmk-margin-top-s">
          <SearchInput {...search} value={searchValue} placeholder="Filter" />
        </div>
        {Object.entries(storiesByCategory).map(([category, components]) => (
          <ul key={category} className="dmk-margin-top-s">
            {groupByCategory && (
              <li className="dmk-padding-left-m dmk-margin-bottom-xs">
                <span className="dmk-text-caption1 dmk-text-muted dmk-text-uppercase dmk-text-500">
                  {category}
                </span>
              </li>
            )}
            {components.map((component) => {
              const name = component.replace('Stories', '');
              return (
                <li key={component}>
                  <ResponsiveSidebarAppSidebarMenuItem
                    as={NavLink}
                    to={`/components/${name}`}
                  >
                    {name}
                  </ResponsiveSidebarAppSidebarMenuItem>
                </li>
              );
            })}
          </ul>
        ))}
      </ResponsiveSidebarAppSidebarSection>

      <Spacer height="xxl" />
    </>
  );
}

// A small dot in each theme's surface and primary color, in light or dark
// mode, like the theme gallery. Made once for each mode, when it is needed.
const themeOptionsCache: Partial<Record<'light' | 'dark', PickerOption[]>> = {};
function getThemeOptions(darkMode: boolean) {
  const mode = darkMode ? 'dark' : 'light';
  themeOptionsCache[mode] ??= (Object.keys(themes) as ThemeKey[]).map((key) => {
    const theme = darkMode
      ? (getDarkTheme(key) ?? convertToDarkTheme(themes[key]))
      : themes[key];
    const { colors } = theme.tokens;
    return {
      value: key,
      label: themeLabel(key),
      icon: (
        <span
          className={styles.themeSwatch}
          style={{
            background: `linear-gradient(135deg, ${colors.surface} 50%, ${colors.primary} 50%)`,
          }}
        />
      ),
    };
  });
  return themeOptionsCache[mode];
}

// The value of the "Default" option. An empty value means nothing is chosen
// in a Picker, so the store's empty string can not be the value.
const DEFAULT_LOCALE = 'default';
const localeOptions: PickerOption[] = [
  { value: DEFAULT_LOCALE, label: 'Default' },
  ...locales.map((code) => ({ value: code, label: code })),
];

function ThemePicker({ tooltip = true }: { tooltip?: boolean }) {
  const setTheme = DefaultThemeStore.useDispatch();
  const theme = toThemeKey(DefaultThemeStore.useValue());
  const [darkMode] = useDarkMode();

  const picker = (
    <Picker
      aria-label="Theme"
      className={styles.themePicker}
      options={getThemeOptions(darkMode)}
      value={theme}
      onChange={(value) => {
        if (value) {
          startTransition(() => setTheme(value));
        }
      }}
    />
  );

  return tooltip ? (
    <Tooltip title="Change color theme">{picker}</Tooltip>
  ) : (
    picker
  );
}

function LocalePicker({ tooltip = true }: { tooltip?: boolean }) {
  const locale = LocaleStore.useValue();
  const setLocale = LocaleStore.useDispatch();

  const picker = (
    <Picker
      aria-label="Locale"
      className={styles.localePicker}
      options={localeOptions}
      value={locales.includes(locale) ? locale : DEFAULT_LOCALE}
      onChange={(value) => {
        startTransition(() =>
          setLocale(!value || value === DEFAULT_LOCALE ? '' : value),
        );
      }}
    />
  );

  return tooltip ? <Tooltip title="Change locale">{picker}</Tooltip> : picker;
}

function LayoutPicker({ tooltip = true }: { tooltip?: boolean }) {
  const name = useId();
  const layout = LayoutStore.useValue();
  const setLayout = LayoutStore.useDispatch();

  const options = ['ResponsiveMobileAppLayout', 'ResponsiveSidebarAppLayout'];
  const icons = [
    <HiOutlineDevicePhoneMobile key="phone" />,
    <HiOutlineComputerDesktop key="desktop" />,
  ] as const;
  const labels = ['Phone layout', 'Desktop layout'];

  const selectedLayout = options.includes(layout) ? layout : options[0];

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    startTransition(() => setLayout(e.currentTarget.value as any));
  };

  const picker = (
    <RadioGroup
      as={Stack}
      variant="toggleGroup"
      horizontal
      // From useId: the popover and the header row can both have a picker.
      name={name}
      aria-label="Layout"
      value={selectedLayout}
      onChange={handleChange}
      style={{ flex: 0, minWidth: 120 }}
      wrap={false}
    >
      {options.map((option, i) => (
        <Radio key={option} value={option} aria-label={labels[i]}>
          {icons[i]}
        </Radio>
      ))}
    </RadioGroup>
  );

  return tooltip ? <Tooltip title="Change layout">{picker}</Tooltip> : picker;
}

// Shows which breakpoints the screen is at. Keyboard users reach each icon
// to see its tooltip, so it needs a name too.
export function BreakpointTester() {
  const breakpoints = useBreakpoints();

  const icons = [
    { Icon: IoIosPhoneLandscape, label: 'Phone' },
    { Icon: IoIosTabletLandscape, label: 'Tablet' },
    { Icon: IoIosDesktop, label: 'Desktop' },
  ] as const;

  return (
    <Stack horizontal spacing="xs" className="dmk-padding-xs">
      {breakpoints.map((active, i) => {
        // A theme can have more breakpoints than there are icons.
        const { Icon, label } = icons[i] ?? {
          Icon: IoIosDesktop,
          label: `Number ${i + 1}`,
        };
        const title = `${label} breakpoint: ${active ? 'on' : 'off'}`;
        return (
          // A breakpoint is its place in the list.
          // oxlint-disable-next-line react/no-array-index-key
          <Tooltip key={i} title={title}>
            <Icon
              role="img"
              aria-label={title}
              style={{ opacity: active ? 1 : 0.2 }}
              size={32}
            />
          </Tooltip>
        );
      })}
    </Stack>
  );
}

function Viewport(props: HTMLProps<HTMLDivElement> & { className?: string }) {
  // A phone has no room for the resize handle, and nothing to gain from it.
  const resizable = useResponsiveValue([false, true, true]);
  const content = (
    <div {...props} className={cx(styles.viewport, props.className)} />
  );

  if (!resizable) {
    return <div style={{ padding: 16, overflowX: 'auto' }}>{content}</div>;
  }

  return (
    <Group orientation="horizontal">
      <Panel defaultSize="100%" style={{ padding: 16, overflowX: 'scroll' }}>
        {content}
      </Panel>
      <Separator>
        <div
          style={{
            padding: '0 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            height: '100%',
            marginLeft: 10,
          }}
        >
          <div
            style={{
              width: 4,
              height: 40,
              borderRadius: 4,
              background: 'var(--colors-gray-30)',
            }}
          />
        </div>
      </Separator>
      <Panel defaultSize="0%" />
    </Group>
  );
}

function useActions() {
  const toast = useToast();
  // oxlint-disable-next-line react/display-name
  const action =
    (...args: any[]) =>
    () => {
      // eslint-disable-next-line no-console
      console.log(args);
      toast({
        intent: 'none',
        title: 'Action',
        description: <pre>{JSON.stringify(args, null, 2)}</pre>,
      });
    };

  return { action };
}

function ComponentStories() {
  const { component } = useParams();
  const storyName = `${component}Stories`;
  const storiesByFile = useStories();
  const { action } = useActions();

  if (!(storyName in storiesByFile)) {
    throw new Error(`Unknown story ${storyName}`);
  }

  const { stories, sources } = storiesByFile[storyName];

  return (
    <div className="dmk-padding-top-xl">
      <title>{`${component} · @devmoods/ui`}</title>
      <ScrollToTop key={storyName} />
      <h1 className="dmk-text-large-title">{component}</h1>
      <Stack className="dmk-margin-top-xxl" spacing="xxl">
        {Object.entries(stories).map(([name, Story]) => {
          return (
            <StoryComponent key={name} name={name} source={sources[name]}>
              <Story action={action} />
            </StoryComponent>
          );
        })}
      </Stack>
    </div>
  );
}

function StoryComponent({
  name,
  source,
  children,
}: {
  name: string;
  source?: string;
  children: ReactNode;
}) {
  const [version, setVersion] = useReducer((s: number) => s + 1, 0);
  const description = source && getStoryDescription(source);
  return (
    <div key={version}>
      <Stack
        as="h2"
        horizontal
        justifyContent="space-between"
        className="dmk-text-title3 dmk-text-semibold dmk-padding-bottom-s"
        style={{ borderBottom: '1px solid var(--colors-gray-20)' }}
      >
        {name}
        <Tooltip title="Reset state">
          <Button
            onClick={setVersion}
            size="s"
            variant="text"
            tabIndex={-1}
            aria-label="Reset state"
          >
            <IoIosRefresh aria-hidden />
          </Button>
        </Tooltip>
      </Stack>

      {description && <StoryDescription text={description} />}

      <div className="dmk-margin-top-m">
        <Viewport>{children}</Viewport>
      </div>

      {source && <StorySource source={source} />}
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
        <span className="dmk-text-with-icon">
          <IoIosArrowBack className="dmk-animate-bounce-x" />
          Start browsing the component library
        </span>
      </p>

      <Stack horizontal className="dmk-margin-top-xl">
        <Paper>
          <span className="dmk-text-title2 dmk-text-600">
            {__STORYBOOK_STATS__.components}
          </span>
          <p className="dmk-text-caption1 dmk-text-muted">components</p>
        </Paper>
        <Paper>
          <span className="dmk-text-title2 dmk-text-600">
            {__STORYBOOK_STATS__.linesOfCode.toLocaleString('en')}
          </span>
          <p className="dmk-text-caption1 dmk-text-muted">lines of code</p>
        </Paper>
      </Stack>

      <Alert
        title={
          <>
            <code>@devmoods/ui</code>{' '}
            <span className="dmk-margin-left-xs">demo website</span>
          </>
        }
        intent="info"
        className="dmk-margin-top-l"
      >
        This website <strong>solely</strong> uses components available in the
        component library. It serves as a full display of its capabilities.
        Everything you see here is available in the npm package.
        <br />
        <br /> Sign in with <strong>any</strong> email and password to see the
        pages for signed in users.
      </Alert>

      <div className="dmk-margin-top-xxl">
        <ThemeGallery />
      </div>
    </div>
  );
}

const StoriesContext = createContext<Awaited<ReturnType<typeof getStories>>>(
  {},
);

function useStories() {
  return use(StoriesContext);
}

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const auth = useAuth();

  // Wait for the saved user to load, or a reload sends a signed in user away.
  if (auth.isPending) {
    return <Loader delay={300} />;
  }

  if (!auth.currentUser) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export function App() {
  const { data: stories } = useQuery(getStories, []);
  const layout = LayoutStore.useValue();

  if (stories == null) {
    return null;
  }

  return (
    <StoriesContext value={stories}>
      <WithLayout layout={layout}>
        <Routes>
          <Route path="/components/:component" element={<ComponentStories />} />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          >
            <Route path="profile" element={<AccountSettings />} />
            <Route path="appearance" element={<AppearanceSettings />} />
          </Route>
          <Route path="/login" element={<LoginForm />} />
          <Route path="/" element={<InitialContent />} />
        </Routes>
      </WithLayout>
    </StoriesContext>
  );
}

export function WithLayout({
  children,
  layout = 'ResponsiveSidebarAppLayout',
}: {
  children: ReactNode;
  layout?: 'ResponsiveMobileAppLayout' | 'ResponsiveSidebarAppLayout';
}) {
  const shareUrl = useShareUrl();

  const divider =
    layout === 'ResponsiveMobileAppLayout' ? (
      <Divider color="var(--colors-base-text)" />
    ) : (
      <Divider />
    );

  // Both rows are rendered, and CSS shows one of them. So the server HTML is
  // right on every screen, and phones do not jump after hydration. A row
  // with `display: none` is not in the tab order or read by screen readers.
  const buttons = (
    <Stack
      horizontal
      alignItems="center"
      justifyContent="flex-end"
      // The phone layout has less room in its toolbar.
      spacing={layout === 'ResponsiveMobileAppLayout' ? 'xs' : 'm'}
      display={['none', 'flex', 'flex']}
    >
      <DarkModeSwitch />
      <ThemePicker />
      <LocalePicker />
      <LayoutPicker />
      <ShareButton key="share" title="@devmoods/ui" url={shareUrl} />
      {divider}
      <div className="dmk-margin-right-s">
        <HeaderAuthBar />
      </div>
    </Stack>
  );

  // All the buttons do not fit on a phone. The pickers are behind a
  // settings button, so the header fits on one row.
  const phoneButtons = (
    <Stack
      horizontal
      alignItems="center"
      justifyContent="flex-end"
      spacing="xs"
      display={['flex', 'none', 'none']}
    >
      <SettingsPopover />
      <HeaderAuthBar compact />
    </Stack>
  );

  if (layout === 'ResponsiveMobileAppLayout') {
    return (
      <ResponsiveMobileAppLayout
        header={
          <ResponsiveMobileAppHeader title={<Logo size={24} />}>
            {phoneButtons}
            {buttons}
          </ResponsiveMobileAppHeader>
        }
      >
        {children}
      </ResponsiveMobileAppLayout>
    );
  }

  if (layout === 'ResponsiveSidebarAppLayout') {
    return (
      <ResponsiveSidebarAppLayout
        headerHeight={['72px', '120px', '120px']}
        header={
          <ResponsiveSidebarAppHeader
            // The header stacks on phones. Here it fits on one row.
            style={{ flexDirection: 'row' }}
            logo={
              <Link to="/" draggable={false}>
                {/* The size is set in CSS, so it is right before hydration. */}
                <span className={styles.logo}>
                  <Logo />
                </span>
              </Link>
            }
          >
            {phoneButtons}
            {buttons}
          </ResponsiveSidebarAppHeader>
        }
        sidebar={<Sidebar />}
        maxWidth="1200px"
      >
        {children}
      </ResponsiveSidebarAppLayout>
    );
  }

  return children;
}

function SettingsPopover() {
  const shareUrl = useShareUrl();
  // The visible names match the aria-labels of the pickers. They say what
  // the tooltips say, so the pickers have none here. A tooltip would show
  // when focus moves into the popover, and Escape would close it first.
  const rows = [
    ['Theme', <ThemePicker key="theme" tooltip={false} />],
    ['Locale', <LocalePicker key="locale" tooltip={false} />],
    ['Layout', <LayoutPicker key="layout" tooltip={false} />],
    ['Dark mode', <DarkModeSwitch key="dark-mode" />],
    ['Share', <ShareButton key="share" title="@devmoods/ui" url={shareUrl} />],
  ] as const;
  return (
    <Popover
      placement="bottom-end"
      // Names the dialog that gets focus when it opens.
      title="Settings"
      className={styles.settingsPopover}
      content={
        <Stack spacing="s" className={styles.settings}>
          {rows.map(([label, control]) => (
            <Stack
              key={label}
              horizontal
              alignItems="center"
              justifyContent="space-between"
            >
              <span>{label}</span>
              {control}
            </Stack>
          ))}
        </Stack>
      }
    >
      <Button
        variant="text"
        icon={<HiOutlineAdjustmentsHorizontal />}
        aria-label="Settings"
      />
    </Popover>
  );
}

const subscribeToNothing = () => () => {};

// The link to this page. There is no window on the server, so the server
// and the first render in the browser use the path alone. The origin is
// added right after hydration.
function useShareUrl() {
  const location = useLocation();
  const origin = useSyncExternalStore(
    subscribeToNothing,
    () => window.location.origin,
    () => '',
  );
  return `${origin}${location.pathname}`;
}

function HeaderAuthBar({ compact = false }: { compact?: boolean }) {
  const auth = useAuth();
  const navigate = useNavigate();

  if (!auth.currentUser) {
    // An icon on phones, where the words do not fit next to the logo.
    return compact ? (
      <Tooltip title="Sign in">
        <Button
          variant="text"
          as={Link}
          to="/login"
          icon={<HiOutlineUserCircle />}
          aria-label="Sign in"
        />
      </Tooltip>
    ) : (
      <Button variant="text" as={Link} to="/login">
        Sign in
      </Button>
    );
  }

  return (
    <DropdownMenu
      label={<Avatar name={auth.currentUser.name} />}
      arrow={false}
      buttonProps={{
        variant: 'text',
        style: { ['--Button-padding' as any]: 0, textDecoration: 'none' },
      }}
      items={[
        {
          label: (
            <span className="dmk-text-semibold">{auth.currentUser.email}</span>
          ),
        },
        { label: null, separator: true },
        { label: 'View profile', action: () => navigate('/settings/profile') },
        { label: 'Settings', action: () => navigate('/settings/appearance') },
        { label: null, separator: true },
        {
          label: (
            <span style={{ color: 'var(--colors-red-60)' }}>Sign out</span>
          ),
          action: auth.logout,
        },
      ]}
    />
  );
}
