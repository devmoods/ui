import { addBlocking, blockingEntryPlugin } from './blockingEntryPlugin';

test('addBlocking() makes the entry script block the first paint', () => {
  const html = [
    '<script>inline()</script>',
    '<script type="module">inline()</script>',
    '<script type="module" crossorigin src="/assets/index.js"></script>',
    '<script defer src="/analytics.js"></script>',
  ];

  expect(addBlocking(html.join('\n')).split('\n')).toEqual([
    html[0],
    html[1],
    '<script type="module" crossorigin src="/assets/index.js" blocking="render"></script>',
    html[3],
  ]);
});

test('addBlocking() leaves a script that has the attribute', () => {
  const html =
    '<script type="module" blocking="render" src="/index.js"></script>';

  expect(addBlocking(html)).toBe(html);
});

test('addBlocking() fails when there is no entry script', () => {
  expect(() => addBlocking('<script src="/analytics.js"></script>')).toThrow(
    'Found no entry script in index.html',
  );
});

test('blockingEntryPlugin() changes the HTML after Vite has written the script tag', () => {
  expect(blockingEntryPlugin()).toMatchObject({
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: addBlocking },
  });
});
