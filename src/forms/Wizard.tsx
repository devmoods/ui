import {
  Children,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type EventHandler,
  type ReactElement,
  type ReactNode,
  type SetStateAction,
  type SyntheticEvent,
} from 'react';

import { useFormConfig, type Texts } from './context';

type OnNext = (e: { preventDefault: () => void; canContinue: boolean }) => void;
type OnPrev = (e: { preventDefault: () => void }) => void;

type RenderStep =
  | ReactNode
  | ((props: {
      setSubmitCount: Dispatch<SetStateAction<number>>;
      canContinue: boolean;
    }) => ReactNode);

export interface WizardStepProps {
  hideNextNavigation?: boolean;
  hidePrevNavigation?: boolean;
  canContinue?: boolean;
  onNext?: OnNext;
  onPrev?: OnPrev;
  children: RenderStep;
}

interface StepRouteProps extends Omit<WizardStepProps, 'onNext'> {
  onNext: EventHandler<SyntheticEvent<HTMLFormElement>>;
  texts: Texts;
  path: string;
  renderNavigation?: RenderNavigation;
}

export interface WizardNavigationProps extends Pick<
  StepRouteProps,
  | 'hideNextNavigation'
  | 'hidePrevNavigation'
  | 'canContinue'
  | 'onPrev'
  | 'texts'
> {
  submitCount: number;
}

export function WizardNavigation({
  hideNextNavigation,
  hidePrevNavigation,
  canContinue,
  submitCount,
  onPrev,
  texts,
}: WizardNavigationProps) {
  const showNavigation = !hidePrevNavigation || !hideNextNavigation;
  if (!showNavigation) {
    return null;
  }

  return (
    <div data-bitiforms-wizard-navigation>
      {!hideNextNavigation && (
        <button
          type="submit"
          disabled={!canContinue && submitCount > 0}
          title={canContinue ? '' : texts['wizard.fixErrorsBeforeContinue']}
        >
          {texts['wizard.next']}
        </button>
      )}

      {!hidePrevNavigation && (
        <button type="button" data-bitiforms-wizard-go-back onClick={onPrev}>
          {texts['wizard.prev']}
        </button>
      )}
    </div>
  );
}

function StepRoute({
  hideNextNavigation = false,
  hidePrevNavigation = false,
  canContinue = true,
  onNext,
  onPrev,
  texts,
  children,
  renderNavigation,
}: StepRouteProps) {
  const [submitCount, setSubmitCount] = useState(0);

  useScrollToTop();

  const handleNext: EventHandler<SyntheticEvent<HTMLFormElement>> = (e) => {
    e.preventDefault();

    if (submitCount === 0) {
      setSubmitCount((prevSubmitCount) => prevSubmitCount + 1);
    }

    onNext(e);
  };

  return (
    <form onSubmit={handleNext} noValidate>
      {typeof children === 'function'
        ? children({
            canContinue,
            setSubmitCount,
          })
        : children}

      {renderNavigation?.({
        hideNextNavigation,
        hidePrevNavigation,
        submitCount,
        canContinue,
        onPrev,
        texts,
      })}
    </form>
  );
}

function getStepPath(index: number) {
  return `${index + 1}`;
}

type RenderNavigation = (props: WizardNavigationProps) => ReactNode;

export interface BaseWizardProps {
  onSubmit: EventHandler<SyntheticEvent<HTMLFormElement>>;
  onNext?: OnNext;
  onPrev?: OnPrev;
  children?: ReactNode;
  currentStep: string;
  changeStep: (to: string) => void;
  renderNavigation?: RenderNavigation;
}

export interface WizardProps extends Omit<
  BaseWizardProps,
  'currentStep' | 'changeStep'
> {
  initialStep?: string;
}

export function Wizard({ initialStep = '1', ...props }: WizardProps) {
  const [currentStep, setCurrentStep] = useState(initialStep);
  const changeStep = (step: string) => setCurrentStep(step);

  return (
    <BaseWizard {...props} currentStep={currentStep} changeStep={changeStep} />
  );
}

const defaultRenderNavigation: RenderNavigation = (props) => (
  <WizardNavigation {...props} />
);

export function BaseWizard({
  currentStep,
  changeStep,
  children,
  onNext: onNextFromProps,
  onPrev: onPrevFromProps,
  onSubmit,
  renderNavigation = defaultRenderNavigation,
}: BaseWizardProps) {
  const { texts } = useFormConfig();

  const childrenArray = Children.toArray(children);

  const header = childrenArray.find(
    (child: any) => child.type === WizardHeader,
  ) as ReactElement<WizardHeaderProps> | undefined;

  const steps = childrenArray.filter(
    (child: any) => child.type === WizardStep,
  ) as ReactElement<WizardStepProps>[];

  const stepCount = steps.length;

  const routes = steps.map((child, index) => {
    const { children: routeChildren, ...routeProps } = child.props;

    const next = index < stepCount - 1 ? getStepPath(index + 1) : null;
    const prev = index > 0 ? getStepPath(index - 1) : null;

    const onNext = () => {
      const canContinue = routeProps.canContinue ?? true;
      let defaultPrevented = false;
      const preventDefault = () => {
        defaultPrevented = true;
      };

      routeProps.onNext?.({ canContinue, preventDefault });
      onNextFromProps?.({ canContinue, preventDefault });

      if (!defaultPrevented && next && canContinue) {
        changeStep(next);
      }
    };

    const onPrev = () => {
      let defaultPrevented = false;
      const preventDefault = () => {
        defaultPrevented = true;
      };

      routeProps.onPrev?.({ preventDefault });
      onPrevFromProps?.({ preventDefault });

      if (prev && !defaultPrevented) {
        changeStep(prev);
      }
    };

    return (
      <StepRoute
        key={child.key}
        hideNextNavigation={!next}
        hidePrevNavigation={!prev}
        {...routeProps}
        onNext={next == null ? onSubmit : onNext}
        onPrev={onPrev}
        texts={texts}
        children={routeChildren}
        path={getStepPath(index)}
        renderNavigation={renderNavigation}
      />
    );
  });

  const route = routes.find((r) => r.props.path === currentStep);

  const value = useMemo(
    () => ({ routes, current: currentStep }),
    [routes, currentStep],
  );

  if (routes.length === 0) {
    return null;
  }

  return (
    <WizardContext.Provider value={value}>
      {header}
      {route}
    </WizardContext.Provider>
  );
}

/* v8 ignore next 1 */
export const WizardStep = ({}: WizardStepProps) => null;

Wizard.Step = WizardStep;

export interface WizardHeaderProps {
  children?: ReactNode;
}

export function WizardHeader({ children }: WizardHeaderProps) {
  return <>{children}</>;
}

Wizard.Header = WizardHeader;

/**
 * Note: Never put actual form values in the WizardContext.
 */
const WizardContext = createContext<{
  routes: ReactElement<StepRouteProps>[];
  current: string;
}>({ routes: [], current: '' });
WizardContext.displayName = 'WizardContext';

/**
 * Exposes the progress as computed from the internal state of a `<Wizard />`.
 */
export function useWizardProgress() {
  const { routes, current } = useContext(WizardContext);

  const currentRouteIndex = routes.findIndex((route) =>
    current.endsWith(route.props.path),
  );

  return {
    total: routes.length,
    current: currentRouteIndex + 1,
    progress:
      (Math.max(0, currentRouteIndex) / Math.max(1, routes.length - 1)) * 100,
  };
}

function useScrollToTop() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
}
