import { type ReactElement } from 'react';
import reactElementToJSXStringImport from 'react-element-to-jsx-string';

type ReactElementToJSXString = typeof reactElementToJSXStringImport;

// Vite may resolve this package's browser entry to CommonJS, wrapping its
// declared default export in another `default` property.
const reactElementToJSXString =
  typeof reactElementToJSXStringImport === 'function'
    ? reactElementToJSXStringImport
    : (
        reactElementToJSXStringImport as unknown as {
          default: ReactElementToJSXString;
        }
      ).default;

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
