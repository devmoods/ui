import { Stack } from './Layout';

const variants = [
  'large-title',
  'title1',
  'title2',
  'title3',
  'headline',
  'body',
  'callout',
  'subhead',
  'footnote',
  'caption1',
  'caption2',
];

export const Typography = () => {
  return (
    <Stack>
      {variants.map((variant) => (
        <div key={variant}>
          <div key={variant} className={`dmk-text-${variant} dmk-text-600`}>
            Hello World <code>dmk-text-{variant} dmk-text-600</code>
          </div>
          <div key={variant} className={`dmk-text-${variant}`}>
            Hello World <code>dmk-text-{variant}</code>
          </div>
        </div>
      ))}
    </Stack>
  );
};
