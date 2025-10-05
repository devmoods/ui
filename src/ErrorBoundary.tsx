import { Component, useState, type ReactNode, isValidElement } from 'react';

import { Alert } from './Alert';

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

export class ErrorBoundary extends Component<ErrorBoundaryProps, State> {
  state: State = {
    error: null,
  };

  static defaultProps = {
    fallback: (
      <div className="dmk-padding-m">
        <Alert intent="error" title="Error">
          <p>An error occurred</p>
        </Alert>
      </div>
    ),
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
      if (isValidElement(this.props.fallback)) {
        return this.props.fallback;
      }

      if (typeof this.props.fallback === 'function') {
        return this.props.fallback({
          error: this.state.error,
          resetErrorBoundary: this.resetErrorBoundary,
        });
      }

      return null;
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
