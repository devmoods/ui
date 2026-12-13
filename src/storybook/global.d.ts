/// <reference types="vite/types/importMeta.d.ts" />

declare module '*.tsx?raw' {
  const source: string;
  export default source;
}
