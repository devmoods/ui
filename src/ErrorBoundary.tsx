import { Component, useState, type ReactNode } from 'react';

import { Alert } from './Alert';
import { useText } from './useText';

export interface ErrorBoundaryProps {
  fallback?: ReactNode | ((props: ErrorBoundaryFallbackProps) => ReactNode);
  onError?: (error: Error, info: any) => void;
  children?: ReactNode;
  onReset?: () => void;
}

export interface ErrorBoundaryFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
}

interface State {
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
    error: null,
  };

  static defaultProps = {
    fallback: <DefaultFallback />,
    // eslint-disable-next-line no-console
    onError: (error: Error, info: any) => console.error(error, info),
  };

  static getDerivedStateFromError(error: Error) {
    return {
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
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      if (typeof this.props.fallback === 'function') {
        return this.props.fallback({
          error: this.state.error,
          resetErrorBoundary: this.resetErrorBoundary,
        });
      }

      // Any other node, also text and numbers.
      return this.props.fallback;
    }

    return this.props.children;
  }
}

export function useErrorHandler(givenError?: Error) {
  const [error, setError] = useState<Error | null>(null);
  if (givenError) {
    throw givenError;
  }

  if (error) {
    throw error;
  }

  return setError;
}
