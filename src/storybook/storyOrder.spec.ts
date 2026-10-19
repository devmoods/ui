import { orderStories } from './storyOrder';

test('orderStories keeps the order of the source, and puts the rest last', () => {
  const stories = { Basic: 1, Other: 2, Playground: 3, Recipe: 4 };
  const sources = { Playground: '', Recipe: '', Basic: '', Removed: '' };

  expect(Object.keys(orderStories(stories, sources))).toEqual([
    'Playground',
    'Recipe',
    'Basic',
    'Other',
  ]);
});
