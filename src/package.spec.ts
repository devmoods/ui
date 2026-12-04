import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const packageJson = JSON.parse(
  readFileSync(join(__dirname, '..', 'package.json'), 'utf8'),
);

// Apps install the dependencies. Types from them can clash with the types
// the app has of its own (#175).
test('the package does not install type packages in apps', () => {
  const types = Object.keys(packageJson.dependencies).filter((name) =>
    name.startsWith('@types/'),
  );
  expect(types).toEqual([]);
  for (const name of Object.keys(packageJson.peerDependencies)) {
    if (name.startsWith('@types/')) {
      expect(packageJson.peerDependenciesMeta[name]).toEqual({
        optional: true,
      });
    }
  }
});
