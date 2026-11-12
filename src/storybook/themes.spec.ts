import { themeLabel } from './themes';

test('themeLabel turns a theme key into a name', () => {
  expect(themeLabel('tron-legacy')).toBe('Tron Legacy');
  expect(themeLabel('default')).toBe('Default');
  expect(themeLabel('retro-os')).toBe('Retro OS');
  expect(themeLabel('github')).toBe('GitHub');
});
