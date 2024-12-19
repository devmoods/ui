import { startTransition, useCallback, useOptimistic } from 'react';

export function useCopyableText(value: string) {
  const [isCopied, setIsCopied] = useOptimistic(false);

  const onCopy = useCallback(() => {
    startTransition(async () => {
      setIsCopied(true);
      await navigator.clipboard.writeText(value);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    });
  }, [value, setIsCopied]);

  return { isCopied, onCopy };
}
