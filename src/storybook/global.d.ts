/// <reference types="vite/types/importMeta.d.ts" />

declare module 'virtual:story-categories' {
  const categories: Record<string, string | null>;
  export default categories;
}

declare module '*.tsx?raw' {
  const source: string;
  export default source;
}

declare module '*.scss?raw' {
  const source: string;
  export default source;
}

declare module '*.ts?raw' {
  const source: string;
  export default source;
}
