// @vitest-environment node
import { createStackHistory } from './stackHistory';

test('does nothing on a server', async () => {
  const history = createStackHistory();
  history.open('#a');
  await history.back();

  expect(typeof window).toBe('undefined');
  expect(history.getState()).toEqual({ path: '', entries: [], animate: false });
});
