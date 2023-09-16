import * as React from 'react';

import { Stack } from './Layout';
import { useTokens } from './theme';
import { flatten } from './utils';

export const Intro = () => {
  const tokens = useTokens();
  const colors = flatten(tokens.colors);
  const colorKeys = Object.keys(colors).sort();

  return (
    <div>
      <Stack spacing="none">
        {colorKeys.map((color) => {
          return (
            <Stack
              key={color}
              horizontal
              justifyContent="space-between"
              alignItems="center"
              style={{ backgroundColor: `var(--colors-${color})` }}
            >
              <div
                style={{
                  padding: '8px',
                  color: 'rgba(0, 0, 0, 0.5)',
                }}
                className="dmk-text-500"
              >
                {color}
              </div>
              <div
                style={{
                  backgroundColor: 'var(--colors-white)',
                  borderRadius: 4,
                  padding: '2px 4px',
                }}
              >
                <code>{colors[color]}</code>
              </div>
            </Stack>
          );
        })}
      </Stack>
    </div>
  );
};
