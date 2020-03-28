import React, { Component, ReactNode } from 'react';

type Props = {
  fallback?: ReactNode;
  onError?: (error: Error, info: any) => void;
};

export class ErrorBoundary extends Component<Props> {
  state = {
    error: false
  };

  static defaultProps = {
    fallback: (
      <div>
        <h1>Error</h1>
        <p>An error occurred</p>
      </div>
    ),
    onError: (error: Error, info: any) => console.error(error, info)
  };

  static getDerivedStateFromError() {
    return {
      error: true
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
