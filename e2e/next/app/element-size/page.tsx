'use client';

import { useElementSize } from '@devmoods/ui';
import { useState } from 'react';

// One box measured three ways: the content box, the border box and screen
// pixels. A second box has vertical text, where the border box sizes go
// along the text. The server HTML must say 0x0 for all of them. A third
// box can switch its writing mode, with the same inline and block size, so
// the browser does not measure again; a key from the mode makes it. Last,
// a rect in a vertical svg, and the svg itself.
export default function Page() {
  const content = useElementSize<HTMLDivElement>();
  const border = useElementSize<HTMLDivElement>({ box: 'border-box' });
  const pixels = useElementSize<HTMLDivElement>({
    box: 'device-pixel-content-box',
  });
  const vertical = useElementSize<HTMLDivElement>({ box: 'border-box' });
  const [mode, setMode] = useState<'horizontal-tb' | 'vertical-rl'>(
    'horizontal-tb',
  );
  const turning = useElementSize<HTMLDivElement>({ box: 'border-box' });
  const shape = useElementSize<SVGRectElement>({ box: 'border-box' });
  const shapePixels = useElementSize<SVGRectElement>({
    box: 'device-pixel-content-box',
  });
  const outerSvg = useElementSize<SVGSVGElement>({ box: 'border-box' });

  return (
    <main>
      <p id="content-size">{`${content.width}x${content.height}`}</p>
      <p id="border-size">{`${border.width}x${border.height}`}</p>
      <p id="pixel-size">{`${pixels.width}x${pixels.height}`}</p>
      <p id="vertical-size">{`${vertical.width}x${vertical.height}`}</p>
      <p id="turning-size">{`${turning.width}x${turning.height}`}</p>
      <p id="shape-size">{`${shape.width}x${shape.height}`}</p>
      <p id="shape-pixel-size">{`${shapePixels.width}x${shapePixels.height}`}</p>
      <p id="svg-size">{`${outerSvg.width}x${outerSvg.height}`}</p>
      <button
        type="button"
        onClick={() =>
          setMode(mode === 'vertical-rl' ? 'horizontal-tb' : 'vertical-rl')
        }
      >
        Turn the text
      </button>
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
      <div
        key={mode}
        ref={turning.ref}
        style={{
          writingMode: mode,
          inlineSize: 100,
          blockSize: 50,
          padding: 10,
          boxSizing: 'content-box',
        }}
      />
      {/* Vertical text: browsers do not agree on the order of the box
          sizes of a shape in an svg. */}
      <svg
        ref={outerSvg.ref}
        width={120}
        height={60}
        style={{ writingMode: 'vertical-rl', display: 'block' }}
      >
        <rect
          ref={(node) => {
            shape.ref(node);
            shapePixels.ref(node);
          }}
          width={80}
          height={40}
        />
      </svg>
    </main>
  );
}
