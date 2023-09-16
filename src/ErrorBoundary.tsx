import * as React from 'react';

import { Alert } from './Alert';

export interface ErrorBoundaryProps {
  fallback?: React.ReactNode;
  onError?: (error: Error, info: any) => void;
  children?: React.ReactNode;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps> {
  state = {
    error: false,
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

  static getDerivedStateFromError() {
    return {
      error: true,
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
  const [error, setError] = React.useState<Error | null>(null);
  if (givenError) {
    throw givenError;
  }

  if (error) {
    throw error;
  }

  return setError;
}
