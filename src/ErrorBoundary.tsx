import {
  Component,
  type ComponentType,
  createElement,
  isValidElement,
  type ReactNode,
  useState,
} from 'react';

import { Alert } from './Alert';
import { useText } from './useText';

export interface ErrorBoundaryProps {
  /**
   * Shown instead of the children after an error. An element, or a
   * component that gets the error and `resetErrorBoundary`, which shows the
   * children again. Define the component outside your own, like
   * `fallback={Fallback}`, so it keeps its state when the page renders
   * again. It can use hooks, and can be wrapped in `memo`.
   */
  fallback?: ReactNode | ComponentType<ErrorBoundaryFallbackProps>;
  /**
   * Called with each caught error, for example to send it to an error
   * service. React logs it to the console already.
   */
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

const memoType = Symbol.for('react.memo');
const forwardRefType = Symbol.for('react.forward_ref');

// A function, or a component made with `memo` or `forwardRef`. These are
// objects, but not nodes React can show.
function isComponent(
  fallback: ErrorBoundaryProps['fallback'],
): fallback is ComponentType<ErrorBoundaryFallbackProps> {
  if (typeof fallback === 'function') {
    return true;
  }
  if (
    fallback == null ||
    typeof fallback !== 'object' ||
    isValidElement(fallback)
  ) {
    return false;
  }
  const type = (fallback as { $$typeof?: symbol }).$$typeof;
  return type === memoType || type === forwardRefType;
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

  componentDidCatch(error: Error, info: any) {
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
      const { fallback } = this.props;
      // Rendered as a component, so hooks in it work, and another fallback
      // starts with its own state.
      if (isComponent(fallback)) {
        return createElement(fallback, {
          error: this.state.error as Error,
          resetErrorBoundary: this.resetErrorBoundary,
        });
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
