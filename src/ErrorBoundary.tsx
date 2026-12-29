import {
  Component,
  type ComponentType,
  createElement,
  type ErrorInfo,
  isValidElement,
  type ReactNode,
  useState,
} from 'react';

import { Alert } from './Alert';
import { useText } from './useText';

export interface ErrorBoundaryProps {
  /**
   * Shown instead of the children after an error. A function gets the
   * error and `resetErrorBoundary`, which shows the children again. What it
   * returns keeps its state when the page renders again. A component made
   * with `memo`, `forwardRef` or `lazy` is rendered like `FallbackComponent`.
   */
  fallback?: ReactNode | ((props: ErrorBoundaryFallbackProps) => ReactNode);
  /**
   * A component to show instead of the children after an error. It gets
   * the error and `resetErrorBoundary`. Wins over `fallback`. Define it
   * outside your own component. It can use hooks, and can be made with
   * `memo` or `lazy`.
   */
  FallbackComponent?: ComponentType<ErrorBoundaryFallbackProps>;
  /**
   * Called with each caught error, for example to send it to an error
   * service. React logs it to the console already.
   */
  // oxlint-disable-next-line typescript/no-explicit-any -- `ErrorInfo` breaks apps with a type of their own here
  onError?: (error: Error, info: any) => void;
  children?: ReactNode;
  /** Called by `resetErrorBoundary`, before the children show again. */
  onReset?: () => void;
}

export interface ErrorBoundaryFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
}

interface State {
  // Apart from the error, as any value can be thrown, also `''`, `0` and
  // `null`.
  hasError: boolean;
  error: Error | null;
}

function DefaultFallback() {
  const t = useText();
  return (
    <div className="dmk-padding-m">
      <Alert intent="error" title={t('errorBoundary.title')}>
        <p>{t('errorBoundary.message')}</p>
      </Alert>
    </div>
  );
}

const exoticTypes = new Set([
  Symbol.for('react.memo'),
  Symbol.for('react.forward_ref'),
  Symbol.for('react.lazy'),
]);

// A component made with `memo`, `forwardRef` or `lazy`. These are objects,
// not nodes React can show, but the type of a render function lets them in.
function isExoticComponent(
  fallback: unknown,
): fallback is ComponentType<ErrorBoundaryFallbackProps> {
  return (
    typeof fallback === 'object' &&
    fallback !== null &&
    !isValidElement(fallback) &&
    exoticTypes.has((fallback as { $$typeof?: symbol }).$$typeof!)
  );
}

// Hooks can not run in the render of a class. A function fallback is
// called here, so a hook in it does not throw.
function RenderFallback({
  render,
  ...props
}: ErrorBoundaryFallbackProps & {
  render: (props: ErrorBoundaryFallbackProps) => ReactNode;
}) {
  return render(props);
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  state: State = {
    hasError: false,
    error: null,
  };

  // React already logs caught errors, so there is no default `onError`.
  static defaultProps = {
    fallback: <DefaultFallback />,
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (this.props.onError) {
      this.props.onError(error, info);
    }
  }

  resetErrorBoundary = () => {
    this.props.onReset?.();
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const { fallback, FallbackComponent } = this.props;
      const props = {
        error: this.state.error as Error,
        resetErrorBoundary: this.resetErrorBoundary,
      };
      // Rendered by React, so hooks work, and another component starts with
      // its own state.
      if (FallbackComponent != null) {
        return createElement(FallbackComponent, props);
      }
      if (isExoticComponent(fallback)) {
        return createElement(fallback, props);
      }
      // Called, not a component of its own: a new inline function on each
      // render keeps the state of what it returns.
      if (typeof fallback === 'function') {
        return <RenderFallback render={fallback} {...props} />;
      }

      // Any other node, also text and numbers.
      return fallback;
    }

    return this.props.children;
  }
}

/**
 * Gives a function that throws an error to the nearest `ErrorBoundary`. Any
 * value but `null` and `undefined` is an error, also `''` and `0`.
 */
export function useErrorHandler(givenError?: Error) {
  const [error, setError] = useState<Error | null>(null);
  if (givenError != null) {
    throw givenError;
  }

  if (error != null) {
    throw error;
  }

  return setError;
}
