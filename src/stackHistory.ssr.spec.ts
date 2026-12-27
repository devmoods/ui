// @vitest-environment node
import { isIosHomeScreen } from './isIosHomeScreen';
import { createStackHistory } from './stackHistory';

test('is not on the home screen on a server', () => {
  expect(isIosHomeScreen()).toBe(false);
});

test('does nothing on a server', async () => {
  const history = createStackHistory({ singleEntry: true });
  history.open('#a');
  await history.back();

  expect(typeof window).toBe('undefined');
  expect(history.getState()).toEqual({
    path: '',
    entries: [],
    animate: false,
    swipeBack: false,
  });
});
