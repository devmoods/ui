import { Component, useState, type ReactNode } from 'react';

import { Alert } from './Alert';
import { useText } from './useText';

export interface ErrorBoundaryProps {
  /**
   * Shown instead of the children after an error. A function gets the
   * error and `resetErrorBoundary`, which shows the children again.
   */
  fallback?: ReactNode | ((props: ErrorBoundaryFallbackProps) => ReactNode);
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
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback({
          error: this.state.error as Error,
          resetErrorBoundary: this.resetErrorBoundary,
        });
      }

      // Any other node, also text and numbers.
      return this.props.fallback;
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
