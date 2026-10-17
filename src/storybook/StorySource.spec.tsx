import { render } from '@testing-library/react';

import { StorySource } from './StorySource';

test('<StorySource />', () => {
  const source = `export function Basic() {
  const [count, setCount] = useState<number>(0);
  return <button type="button">{count}</button>;
}`;

  const { container } = render(<StorySource source={source} />);

  expect(container.querySelector('summary')).toHaveTextContent('View source');
  expect(container.querySelector('pre')?.textContent).toBe(source);
  expect(container.querySelector('pre .token.attr-name')).toHaveTextContent(
    'type',
  );
  expect(container.querySelector('pre .token.keyword')).toHaveTextContent(
    'export',
  );
});
