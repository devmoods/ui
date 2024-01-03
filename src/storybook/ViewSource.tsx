import { type ReactElement } from 'react';
import reactElementToJSXString from 'react-element-to-jsx-string';

export interface ViewSourceProps {
  children: ReactElement;
}

export function ViewSource({ children }: ViewSourceProps) {
  return (
    <>
      <details>
        <summary>View source</summary>
        <pre className="dmk-margin-top-m">
          {reactElementToJSXString(children)}
        </pre>
      </details>
      {children}
    </>
  );
}
