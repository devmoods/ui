import '../global.scss';
// eslint-disable-next-line import/order
import styles from './storybook.module.scss';

import {
  Suspense,
  useRef,
  useEffect,
  type ComponentType,
  type SubmitEventHandler,
  type ChangeEventHandler,
  type HTMLProps,
  type PointerEvent,
  type ReactNode,
  useReducer,
  useDeferredValue,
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
import categories from 'virtual:story-categories';

import { useAuth, useEmailPasswordLoginMutation } from './auth';
import { guides } from './guides';
import { GuidePage } from './guides/GuidePage';
import { Home } from './Home';
import {
  DefaultThemeStore,
  GroupByCategoryStore,
  LayoutStore,
  LocaleStore,
  locales,
  useHideHeaderOnScroll,
} from './store';
import {
  type StoryLoader,
  type StoryLoadResult,
  type StoryModule,
  type StoryModuleLoader,
} from './storyLoader';
import { orderStories } from './storyOrder';
import {
  PageLoadError,
  StoryRouteView,
  useStoryNavigation,
  useStoryPending,
} from './storyRoute';
import {
  getStoryDescription,
  StoryDescription,
  StorySource,
} from './StorySource';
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
import { useResponsiveValue } from '../useResponsiveValue';
import { ScrollToTop } from '../useScrollToTop';
import { useText } from '../useText';
import { cx, groupBy } from '../utils';

export interface StoryProps {
  action: (...args: unknown[]) => () => void;
}

export type Story = ComponentType<StoryProps>;

// Keep navigation available even if an individual story fails to download.
const modules = import.meta.glob<StoryModule>('/src/**/*.stories.tsx');
const storyPages = new Map(
  Object.keys(modules)
    .sort()
    .map((file) => {
      const name = file
        .split('/')
        .pop()!
        .replace(/\.stories\.tsx$/, '');
      return [
        name,
        { category: categories[file], load: modules[file] },
      ] as const;
    }),
);

// Start to download a page, a story or a guide, when the pointer or focus
// stays on its link, or the link is pressed with a mouse or pen. The click
// comes a moment later, and the page is often ready by then. The browser
// keeps the module, so the page gets it from there. A failed download is
// tried again when the page opens, and shows the error there.
function preloadPage(load: StoryModuleLoader) {
  load().catch(() => {});
}

// How long the pointer or focus must stay on a link before its page loads.
// Moving over the list or tabbing through it loads nothing on the way.
// Tabbing is slower than moving the mouse, so focus waits longer.
const PRELOAD_HOVER_DELAY = 100;
const PRELOAD_FOCUS_DELAY = 300;

// One timer for the whole list: a new link replaces the one before.
function usePreloadPage() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);

  const later = (load: StoryModuleLoader, delay: number) => {
    cancel();
    timer.current = setTimeout(() => preloadPage(load), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (load: StoryModuleLoader) => ({
    onPointerEnter: (e: PointerEvent) => {
      if (e.pointerType !== 'touch') {
        later(load, PRELOAD_HOVER_DELAY);
      }
    },
    onPointerLeave: cancel,
    onFocus: () => later(load, PRELOAD_FOCUS_DELAY),
    onBlur: cancel,
    // A mouse or pen press is sure: load at once. A finger on the list may
    // start a scroll, and the browser only knows after pointerdown, so
    // touch waits for the click.
    onPointerDown: (e: PointerEvent) => {
      cancel();
      if (e.pointerType !== 'touch') {
        preloadPage(load);
      }
    },
  });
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
  const search = useInputState('');
  const searchValue = useDeferredValue(search.value);
  const preloadProps = usePreloadPage();

  const groupByCategory = GroupByCategoryStore.useValue();

  const storyKeys = [...storyPages.keys()].filter((story) =>
    story.toLocaleLowerCase().includes(search.value.toLocaleLowerCase()),
  );

  const storiesByCategory = groupByCategory
    ? groupBy(storyKeys, (storyKey) => {
        return storyPages.get(storyKey)?.category ?? 'uncategorized';
      })
    : { default: storyKeys };

  return (
    <>
      <BreakpointTester />
      <ResponsiveSidebarAppSidebarSection
        title="Guides"
        className="dmk-margin-top-m"
      >
        <ul className="dmk-margin-top-s">
          <li>
            <ResponsiveSidebarAppSidebarMenuItem as={NavLink} to="/">
              Home
            </ResponsiveSidebarAppSidebarMenuItem>
          </li>
          {guides.map(({ slug, title, load }) => (
            <li key={slug}>
              <ResponsiveSidebarAppSidebarMenuItem
                as={NavLink}
                to={`/guides/${slug}`}
                {...preloadProps(load)}
              >
                {title}
              </ResponsiveSidebarAppSidebarMenuItem>
            </li>
          ))}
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
                <span className="dmk-text-caption1 dmk-text-uppercase dmk-text-500">
                  {category}
                </span>
              </li>
            )}
            {components.map((name) => (
              <li key={name}>
                <ResponsiveSidebarAppSidebarMenuItem
                  as={NavLink}
                  to={`/components/${name}`}
                  {...preloadProps(storyPages.get(name)!.load)}
                >
                  {name}
                </ResponsiveSidebarAppSidebarMenuItem>
              </li>
            ))}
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
    startTransition(() => setLayout(e.currentTarget.value as typeof layout));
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
  // Hide the resize handle on phones, but keep the story in the same
  // panel so rotating the phone doesn't remount it and close an open sheet.
  const resizable = useResponsiveValue([false, true, true]);
  const content = (
    <div {...props} className={cx(styles.viewport, props.className)} />
  );

  return (
    <Group orientation="horizontal" disabled={!resizable}>
      <Panel
        defaultSize="100%"
        style={{ padding: 16, overflowX: resizable ? 'scroll' : 'auto' }}
      >
        {content}
      </Panel>
      {resizable && (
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
      )}
      {resizable && <Panel defaultSize="0%" />}
    </Group>
  );
}

function useActions() {
  const toast = useToast();
  // oxlint-disable-next-line react/display-name
  const action =
    (...args: unknown[]) =>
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

function ComponentStories({
  loader,
  suspend,
}: {
  loader: StoryLoader;
  suspend: boolean;
}) {
  const { component } = useParams();
  const { key: locationKey } = useLocation();
  const page = component && storyPages.get(component);
  if (!page) {
    return (
      <Alert intent="error" title="Unknown component">
        <Link to="/">Back to Home</Link>
      </Alert>
    );
  }
  // Keep a fresh component instance per story page so local story state
  // and ScrollToTop reset on navigation.
  return (
    <StoryPage
      key={component}
      component={component}
      load={page.load}
      loader={loader}
      attemptKey={locationKey}
      suspend={suspend}
    />
  );
}

function StoryPage({
  component,
  load,
  loader,
  attemptKey,
  suspend,
}: {
  component: string;
  load: () => Promise<StoryModule>;
  loader: StoryLoader;
  attemptKey: string;
  suspend: boolean;
}) {
  return (
    <StoryRouteView
      load={load}
      loader={loader}
      attemptKey={attemptKey}
      suspend={suspend}
      fallback={<Loader delay={300} />}
      render={(result) => (
        <StoryPageContent component={component} result={result} />
      )}
    />
  );
}

function StoryPageContent({
  component,
  result,
}: {
  component: string;
  result: StoryLoadResult;
}) {
  const { action } = useActions();
  if (!result.ok) {
    return <PageLoadError name={component} />;
  }

  const {
    default: _default,
    category: _category,
    controls: _controls,
    storySources: sources = {},
    ...storyExports
  } = result.data;
  const stories = orderStories<Story>(storyExports, sources);

  return (
    <div className="dmk-padding-top-xl">
      <title>{`${component} · @devmoods/ui`}</title>
      <ScrollToTop />
      <h1 className="dmk-text-large-title">
        {/* Let long component names wrap on phones without adding spaces when copied. */}
        {component
          .split(/(?=[A-Z][a-z])/)
          .map((word, index) => [index > 0 && <wbr key="break" />, word])}
      </h1>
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

function NavigationPendingBar({ loader }: { loader: StoryLoader }) {
  const isPending = useStoryPending(loader);
  const t = useText();

  if (!isPending) {
    return null;
  }

  return (
    <div
      className={styles.navigationProgress}
      role="progressbar"
      aria-label={t('loading')}
    >
      <div className={styles.navigationProgressBar} />
    </div>
  );
}

export function App() {
  const layout = LayoutStore.useValue();
  const { loader, suspend } = useStoryNavigation();

  return (
    <>
      <NavigationPendingBar loader={loader} />
      <WithLayout layout={layout}>
        {/* Keep the Suspense boundary above Routes so React Router's route
            transitions hold the previous page on screen until the next story
            chunk is ready instead of flashing a blank loading state. */}
        <Suspense fallback={<Loader delay={300} />}>
          <Routes>
            <Route
              path="/components/:component"
              element={<ComponentStories loader={loader} suspend={suspend} />}
            />
            <Route
              path="/guides/:guide"
              element={<GuidePage loader={loader} suspend={suspend} />}
            />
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
            <Route path="/" element={<Home />} />
          </Routes>
        </Suspense>
      </WithLayout>
    </>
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
  const [hideHeaderOnScroll] = useHideHeaderOnScroll();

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
      className={styles.fullButtons}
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

  // All the buttons do not fit next to the logo below 1024px. The pickers
  // are behind a settings button there, so the header fits on one row.
  const compactButtons = (
    <Stack
      horizontal
      alignItems="center"
      justifyContent="flex-end"
      spacing="xs"
      className={styles.compactButtons}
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
            {compactButtons}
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
        hideHeaderOnScroll={hideHeaderOnScroll}
        header={
          <ResponsiveSidebarAppHeader
            logo={
              // The size is set in CSS, so it is right before hydration.
              <Link to="/" draggable={false} className={styles.logo}>
                <Logo />
              </Link>
            }
            // On the row with the logo, also on phones.
            actions={
              <>
                {compactButtons}
                {buttons}
              </>
            }
          />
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
    // An icon on phones and tablets, in the row with the settings button.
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
        style: { ['--Button-padding' as string]: 0, textDecoration: 'none' },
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
