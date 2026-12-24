import { type Plugin } from 'vite';

const entryScript = /<script(?=[^>]*\stype="module")(?=[^>]*\ssrc=)[^>]*/;

/**
 * Keeps `blocking="render"` on the entry script of index.html. The build of
 * Vite writes a new tag for that script, without the attribute.
 */
export function blockingEntryPlugin(): Plugin {
  return {
    name: 'storybook-blocking-entry',
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: addBlocking },
  };
}

export function addBlocking(html: string) {
  const tag = entryScript.exec(html)?.[0];

  // Without it the page flashes on reload, and nothing else would tell.
  if (tag == null) {
    throw new Error('Found no entry script in index.html');
  }

  return tag.includes(' blocking=')
    ? html
    : html.replace(tag, () => `${tag} blocking="render"`);
}
