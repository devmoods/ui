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

// The publish workflow checks the packed files against its own list before
// npm reads them. A file the package gets must be on the list, or the
// publish fails, and a file it must have must be on it, or it is not
// checked.
test('the publish workflow checks the files that package.json exports', () => {
  const workflow = readFileSync(
    join(__dirname, '..', '.github', 'workflows', 'publish.yml'),
    'utf8',
  );
  const block = /^( +)files: \|\n((?:\1 +.*\n)+)/m.exec(workflow);

  expect(block).not.toBeNull();

  const listed = block![2]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const fixed = listed.filter((file) => !file.includes('*'));

  const targets = new Set<string>(['package.json']);
  const collect = (value: unknown) => {
    if (typeof value === 'string') {
      targets.add(value.replace(/^\.\//, ''));
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(collect);
    }
  };
  collect(packageJson.exports);
  collect([packageJson.main, packageJson.module, packageJson.types]);
  for (const file of packageJson.files as string[]) {
    // dist is the folder. Its files are the entry points and the globs.
    if (file !== 'dist') {
      targets.add(file);
    }
  }

  expect([...targets].sort()).toEqual([...fixed].sort());
  expect(listed).toContain('dist/**/*.js');
  expect(listed).toContain('dist/**/*.d.ts');
});
