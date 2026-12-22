import {
  createContext,
  type SetStateAction,
  type ReactNode,
  type Dispatch,
  use,
} from 'react';

import { useStorageState } from '../useStorageState';

export function createStore<T>(key: string, initialValue: T) {
  const ValueContext = createContext<T | null>(null);
  const DispatchContext = createContext<Dispatch<SetStateAction<T>> | null>(
    null,
  );

  function Provider({ children }: { children: ReactNode }) {
    const [state, setState] = useStorageState(key, initialValue);
    return (
      <DispatchContext value={setState}>
        <ValueContext value={state}>{children}</ValueContext>
      </DispatchContext>
    );
  }

  function useValue() {
    const value = use(ValueContext);
    if (value == null) {
      throw new Error();
    }
    return value;
  }

  function useDispatch() {
    const dispatch = use(DispatchContext);
    if (dispatch == null) {
      throw new Error();
    }
    return dispatch;
  }

  return { Provider, useValue, useDispatch };
}

export const GroupByCategoryStore = createStore('groupByCategory', false);
export const DefaultThemeStore = createStore('theme', 'default');
// An empty string is no locale, so the library defaults are shown.
export const LocaleStore = createStore('locale', '');
export const locales = [
  'nb-NO',
  'nn-NO',
  'en-US',
  'en-GB',
  'de-DE',
  'fr-FR',
  'ja-JP',
];
type Layout = 'ResponsiveMobileAppLayout' | 'ResponsiveSidebarAppLayout';
const LAYOUT_KEY = 'layout';
const DEFAULT_LAYOUT: Layout = 'ResponsiveSidebarAppLayout';

export const LayoutStore = createStore<Layout>(LAYOUT_KEY, DEFAULT_LAYOUT);

// The layout of the site, read without the provider, like `LayoutStore`
// does, so stories can read it in tests.
export function useLayout() {
  return useStorageState<Layout>(LAYOUT_KEY, DEFAULT_LAYOUT)[0];
}

// Whether the header of the sidebar layout hides on scroll on phones. Its
// story has the switch. No provider, so stories can read it in tests.
export function useHideHeaderOnScroll() {
  return useStorageState('hideHeaderOnScroll', true);
}
