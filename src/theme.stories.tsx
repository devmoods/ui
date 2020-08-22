import * as React from 'react';

import { Stack } from './Layout';
import { adjustColor, useTokens } from './theme';

export default {
  title: 'Theme'
};

export const Intro = () => {
  const tokens = useTokens();

  return (
    <div>
      {Object.keys(tokens.colors).map(color => {
        const token = tokens.colors[color as keyof typeof tokens.colors];
        return (
          <div
            style={{
              backgroundColor: token.valueOf(),
              width: '100%'
            }}
          >
            <Stack horizontal spacing="none" alignItems="center">
              <span style={{ width: 160 }}> {color}</span>
              {Array.from({ length: 10 })
                .map((_, i) => i * 30)
                .map(n => (
                  <span
                    style={{
                      backgroundColor: adjustColor(token.raw(), n),
                      padding: 10
                    }}
                  >
                    o
                  </span>
                ))}
            </Stack>
          </div>
        );
      })}
    </div>
  );
};
