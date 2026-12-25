import {
  type ReactNode,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { useLocation } from 'react-router';

import {
  createStoryLoader,
  type StoryLoader,
  type StoryLoadResult,
  type StoryModuleLoader,
} from './storyLoader';

import { Alert } from '../Alert';
import { Button } from '../Button';

export function useStoryPending(loader: StoryLoader) {
  return useSyncExternalStore(
    loader.subscribePending,
    loader.isPending,
    () => false,
  );
}

export function useStoryNavigation() {
  const { key: locationKey } = useLocation();
  const [loader] = useState(createStoryLoader);
  const [initialLocationKey] = useState(locationKey);
  const [hasNavigated, setHasNavigated] = useState(false);
  const suspend = hasNavigated || locationKey !== initialLocationKey;

  useEffect(() => {
    loader.pruneFailures(locationKey);
    if (locationKey !== initialLocationKey) {
      setHasNavigated(true);
    }
  }, [loader, locationKey, initialLocationKey]);

  return { loader, locationKey, suspend };
}

/** Shown when the code of a page could not be downloaded. */
export function PageLoadError({ name }: { name: string }) {
  return (
    <Alert intent="error" title={`Could not load ${name}`}>
      <Button onClick={() => window.location.reload()}>Reload page</Button>
    </Alert>
  );
}

export interface StoryRouteViewProps {
  load: StoryModuleLoader;
  loader: StoryLoader;
  attemptKey: string;
  suspend: boolean;
  fallback: ReactNode;
  render: (result: StoryLoadResult) => ReactNode;
}

// On a direct visit there is no previous route to hold, so subscribing with
// ordinary state lets fast downloads paint immediately instead of hitting
// React's ~300ms Suspense fallback throttle. Capture the strategy per mounted
// story page so in-story URL changes (such as ?page=profile) never swap wrapper
// types, remount stories, reset local state, or re-run ScrollToTop.
export function StoryRouteView({
  load,
  loader,
  attemptKey,
  suspend,
  fallback,
  render,
}: StoryRouteViewProps) {
  const [useSuspense] = useState(suspend);
  const promise = loader.get(load, attemptKey, { trackPending: useSuspense });
  const cached = loader.peek(load, attemptKey);
  const [settled, setSettled] = useState<{
    promise: Promise<StoryLoadResult>;
    result: StoryLoadResult;
  } | null>(null);

  useEffect(() => {
    if (useSuspense || cached) {
      return;
    }
    let active = true;
    void promise.then((result) => {
      if (active) {
        setSettled({ promise, result });
      }
    });
    return () => {
      active = false;
    };
  }, [useSuspense, cached, promise]);

  const result = useSuspense
    ? use(promise)
    : (cached ?? (settled?.promise === promise ? settled.result : null));
  return result ? render(result) : fallback;
}
