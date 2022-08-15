import * as React from 'react';

import { Stack } from './Layout';
import { adjustColor, useTokens } from './theme';

export const Intro = () => {
  const tokens = useTokens();

  return (
    <div>
      {Object.keys(tokens.colors).map(color => {
        const token = tokens.colors[color as keyof typeof tokens.colors];
        return (
          <div
            key={color}
            style={{
              backgroundColor: token.valueOf(),
              width: '100%'
            }}
          >
            <Stack horizontal spacing="none" alignItems="center">
              <span
                style={{
                  width: 200,
                  padding: '0 12px',
                  color: 'rgba(0, 0, 0, 0.5)'
                }}
                className="dmk-text-500"
              >
                {' '}
                {color}
              </span>
              {Array.from({ length: 10 })
                .map((_, i) => i * 12)
                .map(n => (
                  <span
                    key={n}
                    style={{
                      backgroundColor: adjustColor(token.raw(), n),
                      padding: 10,
                      color: 'transparent',
                      userSelect: 'none'
                    }}
                  >
                    {'X'}
                  </span>
                ))}
            </Stack>
          </div>
        );
      })}
    </div>
  );
};
