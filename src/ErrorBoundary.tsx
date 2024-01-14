import { Component, useState, type ReactNode } from 'react';

import { Alert } from './Alert';

export interface ErrorBoundaryProps {
  fallback?: ReactNode;
  onError?: (error: Error, info: any) => void;
  children?: ReactNode;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps> {
  state = {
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

  render() {
    if (this.state.error) {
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
