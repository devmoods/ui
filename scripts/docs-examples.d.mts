export function exampleBlocks(text: string): string[];
export function isRootLayout(code: string): boolean;
export function hasDefaultExport(code: string): boolean;

export function exportedComponents(
  code: string,
): Array<{ name: string; hasProps: boolean }>;
