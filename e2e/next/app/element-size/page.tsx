'use client';

import { useElementSize } from '@devmoods/ui';

// One box measured three ways: the content box, the border box and screen
// pixels. A second box has vertical text, where the border box sizes go
// along the text. The server HTML must say 0x0 for all of them.
export default function Page() {
  const content = useElementSize<HTMLDivElement>();
  const border = useElementSize<HTMLDivElement>({ box: 'border-box' });
  const pixels = useElementSize<HTMLDivElement>({
    box: 'device-pixel-content-box',
  });
  const vertical = useElementSize<HTMLDivElement>({ box: 'border-box' });

  return (
    <main>
      <p id="content-size">{`${content.width}x${content.height}`}</p>
      <p id="border-size">{`${border.width}x${border.height}`}</p>
      <p id="pixel-size">{`${pixels.width}x${pixels.height}`}</p>
      <p id="vertical-size">{`${vertical.width}x${vertical.height}`}</p>
      <div
        id="box"
        ref={(node) => {
          content.ref(node);
          border.ref(node);
          pixels.ref(node);
        }}
        style={{
          width: 200,
          height: 100,
          padding: 10,
          border: '5px solid',
          boxSizing: 'content-box',
        }}
      />
      <div
        ref={vertical.ref}
        style={{
          writingMode: 'vertical-rl',
          width: 40,
          height: 120,
          padding: 10,
          boxSizing: 'content-box',
        }}
      />
    </main>
  );
}
